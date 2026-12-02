/**
 * BPM Radar – Resident Advisor events by DJ
 *
 * For every DJ in data/artists_all.json (our curated list), asks RA for that artist's upcoming
 * events and upserts them as source 'ra' (source_id `ra_<eventId>`, the same key step 08 uses, so
 * an event found by both is one row). This is how a known DJ playing a club we do not track still
 * reaches the app. We deliberately do NOT list whole cities: only events with one of our DJs.
 *
 * One request per DJ (RA returns upcomingEventsCount and the events together). Polite and
 * identified: one request about every 900 ms, our own User-Agent, a time budget, and an abort
 * after repeated errors (RA throttles with HTTP 200 and empty data).
 *
 * Modes: with SUPABASE_URL + SUPABASE_SERVICE_KEY it upserts; without them it is a dry run.
 *   --dry            never write, even with keys
 *   --limit=N        first N DJs only (by ranking)
 *   --djs="A,B"      only these DJ names
 * Env: RA_DJ_TIME_BUDGET_MIN (default 25).
 *
 * Usage: node steps/08b-scrape-ra-by-dj.js [--dry] [--limit=50] [--djs="Adam Beyer,Dasha Rush"]
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import { cleanEvent, canonCity, canonCountry, localDate, todayISO } from '../lib/normalize.js';
import { loadEnv, makeClient } from '../lib/db.js';
import { raPost } from '../lib/ra.js';
import { djKey } from '../lib/genres.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
loadEnv();

const DELAY = 900;
const BATCH = 100;
const MAX_EVENTS_PER_DJ = 60;
const MAX_CONSECUTIVE_ERRORS = 8;

const RA_BY_DJ_HEADERS = {
  'Content-Type': 'application/json',
  'User-Agent': 'BPMRadar/1.0 (DJ event aggregator; +https://bpmradar.com)',
  'Referer': 'https://ra.co/',
  'Origin': 'https://ra.co',
  'Accept': 'application/json',
};

const ARTIST_QUERY = `
query ArtistEvents($s: String!, $n: Int!) {
  artist(slug: $s) {
    id name aliases upcomingEventsCount
    events(limit: $n, type: LATEST) {
      id title startTime
      artists { name }
      venue { name area { name country { name } } }
      flyerFront contentUrl
    }
  }
}`;

// ── Pure helpers (tested) ─────────────────────────────────────────────────────

/** Letters that do not decompose under NFD, so "Rødhåd" and "Rodhad" compare equal. */
const FOLD = { 'ø': 'o', 'đ': 'd', 'ł': 'l', 'æ': 'ae', 'œ': 'oe', 'ß': 'ss', 'ð': 'd', 'þ': 'th' };
export const nameKey = s => djKey((s || '').toLowerCase().replace(/[øđłæœßðþ]/g, c => FOLD[c]));

/** RA slug: from the curated ra_url when there is one, else the name without spaces or punctuation. */
export function raSlug(artist) {
  const fromUrl = ((artist.ra_url || '').match(/ra\.co\/dj\/([^/?#\s]+)/i) || [])[1];
  return fromUrl || nameKey(artist.name);
}

/** The RA artist is ours only when its name or an alias matches ("fisher" must not become "Mike Fisher"). */
export function isSameArtist(ourName, raArtist) {
  const k = nameKey(ourName);
  if (!k) return false;
  return [raArtist?.name, ...(raArtist?.aliases || [])].some(n => nameKey(n) === k);
}

/** One RA event as an `events` row, or null when it is past, has no id, or no venue. */
export function toEventRow(e, today = todayISO()) {
  if (!e || !e.id) return null;
  const date = localDate(e.startTime);
  if (!date || date < today) return null;
  const venue = e.venue?.name || '';
  if (!venue) return null;
  const area = e.venue?.area?.name || '';
  return {
    name: e.title || venue,
    venue,
    city: canonCity(area) || '',
    country: canonCountry(e.venue?.area?.country?.name || '') || e.venue?.area?.country?.name || '',
    date,
    djs: (e.artists || []).map(a => a.name).filter(Boolean),
    genre: 'Multi-genre',
    tags: ['club'],
    price: '',
    ticket_url: e.contentUrl ? `https://ra.co${e.contentUrl}` : '',
    img_url: e.flyerFront || '',
    source: 'ra',
    source_id: `ra_${e.id}`,
  };
}

// ── Main ────────────────────────────────────────────────────────────────────────

const sleep = ms => new Promise(r => setTimeout(r, ms));
const arg = name => (process.argv.find(a => a.startsWith(`--${name}=`)) || '').split('=').slice(1).join('=');

async function fetchArtist(slug, limit) {
  const res = await raPost(ARTIST_QUERY, { s: slug, n: limit }, { timeoutMs: 15000, headers: RA_BY_DJ_HEADERS });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = await res.json();
  if (j.errors && !j.data) throw new Error(j.errors[0]?.message || 'RA error');
  return j.data?.artist || null;
}

async function main() {
  const readJ = p => JSON.parse(readFileSync(resolve(__dirname, p), 'utf8'));
  let artists = readJ('../data/artists_all.json').sort((a, b) => (a.ranking || 1e9) - (b.ranking || 1e9));
  const only = arg('djs');
  if (only) { const set = new Set(only.split(',').map(nameKey)); artists = artists.filter(a => set.has(nameKey(a.name))); }
  const lim = Number(arg('limit')) || 0;
  if (lim) artists = artists.slice(0, lim);

  const SB_URL = process.env.SUPABASE_URL, SB_KEY = process.env.SUPABASE_SERVICE_KEY;
  const dry = process.argv.includes('--dry') || !SB_URL || !SB_KEY;
  const sb = dry ? null : makeClient(SB_URL, SB_KEY);
  const budgetMs = Number(process.env.RA_DJ_TIME_BUDGET_MIN || 25) * 60000;
  const t0 = Date.now();
  const today = todayISO();

  console.log(`BPM Radar – RA events by DJ · ${artists.length} DJs · ${dry ? 'DRY RUN (no writes)' : 'writing to Supabase'}`);

  const seen = new Map();      // source_id -> row (one RA event can list several of our DJs)
  const stats = { looked: 0, noRA: 0, wrongArtist: 0, noEvents: 0, withEvents: 0, errors: 0 };
  let consecutiveErrors = 0;

  for (const a of artists) {
    if (Date.now() - t0 > budgetMs) { console.log('Time budget reached; remaining DJs wait for the next run.'); break; }
    stats.looked++;
    try {
      const ra = await fetchArtist(raSlug(a), MAX_EVENTS_PER_DJ);
      consecutiveErrors = 0;
      if (!ra) { stats.noRA++; if (process.argv.includes('--verbose')) console.log(`  not on RA: ${a.name} (slug ${raSlug(a)})`); }
      else if (!isSameArtist(a.name, ra)) { stats.wrongArtist++; if (process.argv.includes('--verbose')) console.log(`  other artist: ${a.name} -> ${ra.name}`); }
      else {
        const rows = (ra.events || []).map(e => toEventRow(e, today)).filter(Boolean);
        if (!rows.length) stats.noEvents++;
        else { stats.withEvents++; for (const r of rows) if (!seen.has(r.source_id)) seen.set(r.source_id, r); }
      }
    } catch (e) {
      stats.errors++; consecutiveErrors++;
      if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) { console.error(`Aborting: ${consecutiveErrors} errors in a row (${e.message}). RA may be throttling.`); break; }
    }
    if (stats.looked % 50 === 0) console.log(`  ${stats.looked}/${artists.length} DJs · ${seen.size} events so far`);
    await sleep(DELAY);
  }

  const rows = [...seen.values()];
  rows.forEach(cleanEvent);   // canonical city, drop garbage venue
  console.log(`\nDJs looked up ${stats.looked} · with upcoming events ${stats.withEvents} · none ${stats.noEvents} · not on RA ${stats.noRA} · other artist ${stats.wrongArtist} · errors ${stats.errors}`);
  console.log(`Distinct upcoming RA events: ${rows.length}`);

  if (dry) {
    for (const r of rows.slice(0, 12)) console.log(`  ${r.date} ${r.city.padEnd(14)} ${r.name.slice(0, 50)} | ${r.djs.slice(0, 3).join(', ')}`);
    return;
  }
  let written = 0, failed = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH);
    const { error } = await sb.from('events').upsert(batch, { onConflict: 'source_id', ignoreDuplicates: false });
    if (error) { console.error(`  upsert error: ${error.message}`); failed += batch.length; } else written += batch.length;
  }
  console.log(`Upserted ${written} events${failed ? ` · ${failed} failed` : ''}.`);
  if (failed && !written) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(e); process.exitCode = 1; });
}
