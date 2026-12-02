import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import {
  STYLES, FALLBACK_GENRE, VIBES, canonGenre, djStyle, djKey, normVibes,
  buildArtistsIndex, eventGenre, eventTags,
} from '../lib/genres.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const artistsAll = JSON.parse(readFileSync(resolve(__dirname, '../data/artists_all.json'), 'utf8'));

test('taxonomy is exactly the 16 canonical styles plus the fallback', () => {
  assert.equal(STYLES.length, 16);
  assert.deepEqual(new Set(STYLES), new Set([
    'House', 'Tech House', 'Deep House', 'Afro House', 'Melodic Techno', 'Techno',
    'Hard Techno', 'Trance', 'Psytrance', 'Progressive', 'Big Room', 'Bass',
    'Drum & Bass', 'Hardstyle', 'Indie Dance', 'Electro',
  ]));
  assert.equal(FALLBACK_GENRE, 'Multi-genre');
});

test('canonGenre: legacy labels map to canonical styles', () => {
  assert.equal(canonGenre('Big Room / Festival EDM'), 'Big Room');
  assert.equal(canonGenre('Bass Music'), 'Bass');
  assert.equal(canonGenre('Indie Dance / Leftfield'), 'Indie Dance');
  assert.equal(canonGenre('Drum & Bass / Breaks'), 'Drum & Bass');
  assert.equal(canonGenre('Progressive House'), 'Progressive');
  assert.equal(canonGenre('Hard Dance'), 'Hardstyle');
  assert.equal(canonGenre('Hardcore'), 'Hardstyle');
  assert.equal(canonGenre('Acid House'), 'House');
  assert.equal(canonGenre('Melodic House'), 'Melodic Techno');
  assert.equal(canonGenre('Melodic House & Techno'), 'Melodic Techno');
});

test('canonGenre: generic labels fall back to Multi-genre, unknown to null', () => {
  assert.equal(canonGenre('Electronic'), FALLBACK_GENRE);
  assert.equal(canonGenre('Pop'), FALLBACK_GENRE);
  assert.equal(canonGenre('Pop Electronic / Crossover'), FALLBACK_GENRE);
  assert.equal(canonGenre('UNKNOWN'), null);
  assert.equal(canonGenre(''), null);
  assert.equal(canonGenre(undefined), null);
  assert.equal(canonGenre('Polka'), null);
});

test('canonGenre: canonical input is idempotent and case-insensitive', () => {
  for (const s of STYLES) assert.equal(canonGenre(s), s);
  assert.equal(canonGenre('tech house'), 'Tech House');
  assert.equal(canonGenre('DRUM & BASS'), 'Drum & Bass');
});

test('canonGenre: subgenre refines a coarse genre', () => {
  assert.equal(canonGenre('House', 'Tech House'), 'Tech House');
  assert.equal(canonGenre('Techno', 'Hard Techno'), 'Hard Techno');
  assert.equal(canonGenre('Bass Music', 'Drum & Bass'), 'Drum & Bass');
  assert.equal(canonGenre('House', 'Melodic House'), 'Melodic Techno');
});

test('djStyle never returns the fallback', () => {
  assert.equal(djStyle('Electronic'), null);
  assert.equal(djStyle('Pop Electronic / Crossover', 'Dance Pop'), null);
  assert.equal(djStyle('Techno'), 'Techno');
});

test('djKey matches the contract key function', () => {
  assert.equal(djKey('Above & Beyond'), 'aboveandbeyond');
  assert.equal(djKey('Beyoncé'), 'beyonce');
  assert.equal(djKey("Don't F**k with Disco"), 'dontfkwithdisco');
  assert.equal(djKey(' DJ  Snake! '), 'djsnake');
  assert.equal(djKey(''), '');
});

test('normVibes keeps whitelist only, maps commercial->mainstream, drops junk tags', () => {
  assert.deepEqual(normVibes('melodic, commercial, festival, discovered, UNKNOWN, dj, club'), ['melodic', 'mainstream']);
  assert.deepEqual(normVibes(['songkick', 'ra', 'bandsintown', 'website', 'direct', 'Techno']), []);
  assert.deepEqual(normVibes('hard, hard, dark'), ['hard', 'dark']);
  for (const v of normVibes(VIBES.join(','))) assert.ok(VIBES.includes(v));
});

test('normVibes: underground and mainstream together are both dropped', () => {
  assert.deepEqual(normVibes('underground, mainstream, melodic'), ['melodic']);
  assert.deepEqual(normVibes('underground, commercial'), []);
  assert.deepEqual(normVibes('underground, hard'), ['underground', 'hard']);
});

const idx = buildArtistsIndex([
  { ranking: 1, name: 'Alpha', genre: 'Techno', tags: 'dark, underground' },
  { ranking: 2, name: 'Beta', genre: 'House', tags: 'melodic' },
  { ranking: 3, name: 'Gamma', genre: 'Techno', tags: 'hard, mainstream' },
  { ranking: 4, name: 'Delta', genre: 'Trance', tags: 'emotional' },
  { ranking: 5, name: 'Epsilon', genre: 'Electronic', tags: 'discovered' },
  { ranking: 6, name: 'Zeta', genre: 'Trance', tags: 'emotional, vocal, afro, classic' },
]);

test('eventGenre: most frequent known genre wins', () => {
  assert.equal(eventGenre(['Alpha', 'Gamma', 'Beta'], idx), 'Techno');
});

test('eventGenre: tie goes to the genre of the highest-ranked DJ', () => {
  // Techno (Alpha, rank 1) vs House (Beta, rank 2): 1 each -> Techno
  assert.equal(eventGenre(['Beta', 'Alpha'], idx), 'Techno');
  // House (Beta, rank 2) vs Trance (Delta, rank 4), lineup order irrelevant
  assert.equal(eventGenre(['Delta', 'Beta'], idx), 'House');
});

test('eventGenre: ties on rank fall back to lineup order', () => {
  const tie = buildArtistsIndex([
    { ranking: 10, name: 'X', genre: 'House' },
    { ranking: 10, name: 'Y', genre: 'Trance' },
  ]);
  assert.equal(eventGenre(['Y', 'X'], tie), 'Trance');
  assert.equal(eventGenre(['X', 'Y'], tie), 'House');
});

test('eventGenre: DJs not in the list rank last in ties', () => {
  assert.equal(eventGenre(['Unknown Person', 'Delta', 'Beta'], idx), 'House');
});

test('eventGenre: unknown or generic DJs are ignored; no known DJ -> festival style -> Multi-genre', () => {
  assert.equal(eventGenre(['Epsilon', 'Nobody'], idx), FALLBACK_GENRE);
  assert.equal(eventGenre(['Epsilon'], idx, 'Hardstyle'), 'Hardstyle');
  assert.equal(eventGenre([], idx), FALLBACK_GENRE);
  assert.equal(eventGenre([], idx, 'Electronic'), FALLBACK_GENRE);
  assert.equal(eventGenre(['Nobody'], idx, 'Big Room'), 'Big Room');
});

test('eventGenre: festival style is ignored when a known DJ is present', () => {
  assert.equal(eventGenre(['Beta'], idx, 'Techno'), 'House');
});

test('eventTags: type first, then at most 3 most frequent vibes', () => {
  const tags = eventTags(['Alpha', 'Gamma', 'Zeta', 'Beta'], idx, 'festival');
  assert.equal(tags[0], 'festival');
  assert.ok(tags.length <= 4);
  assert.ok(tags.slice(1).every(v => VIBES.includes(v)));
});

test('eventTags: never both underground and mainstream', () => {
  // Alpha: underground; Gamma: mainstream (+hard). Counts 1 vs 1 -> both dropped
  const tie = eventTags(['Alpha', 'Gamma'], idx);
  assert.equal(tie.includes('underground') && tie.includes('mainstream'), false);
  assert.ok(!tie.includes('underground'));
  assert.ok(!tie.includes('mainstream'));
  assert.ok(tie.includes('hard'));
  // underground x2 vs mainstream x1 -> keep underground
  const more = buildArtistsIndex([
    { ranking: 1, name: 'U1', genre: 'Techno', tags: 'underground' },
    { ranking: 2, name: 'U2', genre: 'Techno', tags: 'underground' },
    { ranking: 3, name: 'M1', genre: 'Techno', tags: 'mainstream' },
  ]);
  const t = eventTags(['U1', 'U2', 'M1'], more);
  assert.deepEqual(t, ['underground']);
});

test('eventTags: junk and source tags never leak; type only festival/club', () => {
  assert.deepEqual(eventTags(['Nobody'], idx, 'festival'), ['festival']);
  assert.deepEqual(eventTags(['Nobody'], idx, 'songkick'), []);
  assert.deepEqual(eventTags([], idx, 'club'), ['club']);
  assert.deepEqual(eventTags(['Nobody'], idx), []);
});

test('artists_all.json: every DJ genre is canonical (no generic / legacy labels left)', () => {
  const bad = artistsAll.filter(a => {
    const g = djStyle(a.genre, null);
    return !g || !STYLES.includes(g) || a.genre !== g;
  }).map(a => `${a.name} = ${a.genre}`);
  assert.deepEqual(bad, []);
});

test('artists_all.json: every DJ tags value is within the vibe whitelist', () => {
  for (const a of artistsAll) {
    const raw = String(a.tags || '').split(',').map(s => s.trim()).filter(Boolean);
    for (const t of raw) assert.ok(VIBES.includes(t), `${a.name}: tag "${t}" not in whitelist`);
  }
});

// ── festival detection (classify) ────────────────────────────────────────────────
import { makeFestivalNameTest } from '../lib/genres.js';
const isFest = makeFestivalNameTest(['EDC Thailand', 'SXM Festival', 'Oasis', 'Junction', 'Exit', 'Tomorrowland Belgium', 'Electric Daisy Carnival - EDC Orlando']);
const ev = (name, venue = '') => ({ name, venue });

test('festival detection: true positives (word, or multi-word curated name)', () => {
  assert.equal(isFest(ev('Max Styler @ SXM Festival', 'SXM Festival')), true);       // FEST_WORD
  assert.equal(isFest(ev('DJ Snake @ EDC Thailand', 'EDC Thailand')), true);         // 2-word name
  assert.equal(isFest(ev('Tomorrowland Belgium 2026', 'Boom')), true);
  assert.equal(isFest(ev('Anyma @ Electric Daisy Carnival - EDC Orlando (18+) 2026', 'Tinker Field')), true);
  assert.equal(isFest(ev('Weekender Brighton', 'Ocean')), true);                      // FEST_WORD
  assert.equal(isFest(ev('Open Air Sessions', 'Park')), true);
});

test('festival detection: one-word curated names inside a longer title are not festivals', () => {
  assert.equal(isFest(ev('A.M.C @ Cambridge Junction', 'Cambridge Junction')), false);
  assert.equal(isFest(ev('Paul van Dyk @ Oasis Punta Carrasco', 'Oasis Punta Carrasco')), false);
});

test('festival detection: a one-word curated name counts when it is the whole name or venue', () => {
  assert.equal(isFest(ev('Oasis', 'Somewhere')), true);   // whole name
  assert.equal(isFest(ev('Some DJ @ Oasis', 'Oasis')), true);   // venue field is exactly "Oasis"
});

test('festival detection: short names and no curated names', () => {
  const none = makeFestivalNameTest([]);
  assert.equal(none(ev('Anyma @ Marquee Singapore', 'Marquee Singapore')), false);
  assert.equal(makeFestivalNameTest(['Exit'])(ev('Exit', 'Exit')), false);   // 4-char name ignored
});

// ── Festival vs club night: brand and structural signals ───────────────────────
import { makeBrandTest, festivalSignal } from '../lib/genres.js';
const brandTest = makeBrandTest([
  { brand: 'Tomorrowland', aliases: ['Tomorrowland', 'Tomorrowland Winter'], exclude: 'after ?party|sunrise|presents|warm ?up' },
  { brand: 'EDC', aliases: ['EDC', 'Electric Daisy Carnival'] },
  { brand: 'Ultra', aliases: ['Ultra'] },
]);
const evt = (name, extra = {}) => ({ name, venue: name, djs: [], source: 'songkick', ...extra });

test('brand test: any Tomorrowland edition is a festival, even if only some are in festivals_all', () => {
  assert.equal(brandTest(evt('Tomorrowland Thailand')), true);
  assert.equal(brandTest(evt('Marsh @ Tomorrowland Thailand 2026', { venue: 'Pattaya' })), true);
});
test('brand test: the brand exclude regex and ambiguous short aliases do not match', () => {
  assert.equal(brandTest(evt('Tomorrowland Winter After Party')), false);
  assert.equal(brandTest(evt('Ultra Violet Club Night')), false);
  assert.equal(brandTest(evt('EDC Afterparty at Some Club')), false);   // 'EDC' alone is too short to be evidence
});
test('festivalSignal: Songkick festival page needs 2+ acts (a single act is a stadium tour date)', () => {
  const url = 'https://www.songkick.com/festivals/123-foo/id/456-foo-2026';
  assert.equal(festivalSignal(evt('X', { ticket_url: url, djs: ['A', 'B'] })), true);
  assert.equal(festivalSignal(evt('Swedish House Mafia @ Ullevi', { ticket_url: url, djs: ['Swedish House Mafia'] })), false);
});
test('festivalSignal: festival-scraper source_id, and long line-ups except on Resident Advisor', () => {
  assert.equal(festivalSignal(evt('Y', { source_id: 'sk_fest_ultra_2027_03_27', djs: ['A'] })), true);
  assert.equal(festivalSignal(evt('Z', { djs: ['A', 'B', 'C', 'D'] })), true);
  assert.equal(festivalSignal(evt('Ministry of Rave Prague', { source: 'ra', djs: ['A', 'B', 'C', 'D', 'E'] })), false);
});

// ── Photo freshness (steps/14-enrich-images.js) ────────────────────────────────
import { isStalePhoto, photoAgeMonths, deezerQualifies } from '../steps/14-enrich-images.js';
const NOW = Date.UTC(2026, 10, 15);
test('photo freshness: RA dateUpdated older than 24 months is stale, newer is not, unknown is not', () => {
  const ra = ms => `https://static.ra.co/images/profiles/square/x.jpg?dateUpdated=${ms}`;
  assert.equal(isStalePhoto(ra(Date.UTC(2021, 9, 1)), NOW), true);
  assert.equal(isStalePhoto(ra(Date.UTC(2025, 5, 1)), NOW), false);
  assert.equal(photoAgeMonths('https://example.com/a.jpg', NOW), null);
  assert.equal(isStalePhoto('', NOW), false);
});
test('photo freshness: Deezer replaces a stale photo only with a real audience, higher with namesakes', () => {
  assert.equal(deezerQualifies({ img: 'u', fans: 11620, candidates: 1 }), true);
  assert.equal(deezerQualifies({ img: 'u', fans: 900, candidates: 1 }), false);
  assert.equal(deezerQualifies({ img: 'u', fans: 12000, candidates: 3 }), false);
  assert.equal(deezerQualifies({ img: 'u', fans: 86038, candidates: 3 }), true);
  assert.equal(deezerQualifies({ img: null, fans: 99999, candidates: 1 }), false);
});

// ── Official-website photo source ──────────────────────────────────────────────
import { pageMentionsArtist, ogImageOf } from '../steps/14-enrich-images.js';
test('official site: the page must name the artist before its image is used', () => {
  const html = '<html><head><title>Flava D | Official Website</title><meta property="og:image" content="/img/flava.jpg"></head></html>';
  assert.equal(pageMentionsArtist(html, 'Flava D'), true);
  assert.equal(pageMentionsArtist(html, 'Rødhåd'), false);
  assert.equal(pageMentionsArtist('<title>Some Booking Agency</title>', 'Flava D'), false);
});
test('official site: og:image is resolved against the page, and logos/pixels are rejected', () => {
  const page = h => `<meta property="og:image" content="${h}">`;
  assert.equal(ogImageOf(page('/img/a.jpg'), 'https://flavad.com/'), 'https://flavad.com/img/a.jpg');
  assert.equal(ogImageOf(page('https://x.com/logo.svg'), 'https://x.com/'), null);
  assert.equal(ogImageOf(page('https://x.com/1x1.gif'), 'https://x.com/'), null);
  assert.equal(ogImageOf('<html></html>', 'https://x.com/'), null);
});

import { sameName } from '../steps/14-enrich-images.js';
test('name match: letters that do not decompose (ø, đ, ł, ß) still match their plain spelling', () => {
  assert.equal(sameName('Rodhad', 'Rødhåd'), true);
  assert.equal(sameName('Strasse', 'Straße'), true);
  assert.equal(sameName('Fisher', 'Mike Fisher'), false);
});

import { isAlbumCover } from '../steps/14-enrich-images.js';
test('Deezer: an artist picture that is one of their album covers is not a photo', () => {
  const h = '1bd75088f4a96a538d12aee8cec4d529';
  const pic = `https://cdn-images.dzcdn.net/images/artist/${h}/1000x1000-000000-80-0-0.jpg`;
  assert.equal(isAlbumCover(pic, [{ cover_xl: `https://cdn-images.dzcdn.net/images/cover/${h}/1000x1000-000000-80-0-0.jpg` }]), true);
  assert.equal(isAlbumCover(pic, [{ cover_xl: 'https://cdn-images.dzcdn.net/images/cover/ffffffffffffffffffffffffffffffff/1000x1000.jpg' }]), false);
  assert.equal(isAlbumCover('', []), false);
});

import { makeBrandMatcher } from '../lib/genres.js';
test('brand matcher returns the brand so one edition can be grouped across city spellings', () => {
  const m = makeBrandMatcher([{ brand: 'Tomorrowland', aliases: ['Tomorrowland', 'Tomorrowland Winter'], exclude: 'after ?party|presents' }]);
  assert.equal(m({ name: 'Tomorrowland Thailand 2026', venue: 'Pattaya Area' }), 'Tomorrowland');
  assert.equal(m({ name: 'Marsh @ Tomorrowland Thailand 2026', venue: 'Tomorrowland Thailand 2026' }), 'Tomorrowland');
  assert.equal(m({ name: 'Tomorrowland Winter After Party', venue: 'Club' }), '');
  assert.equal(m({ name: 'Some Club Night', venue: 'Club' }), '');
});
