// Frontend: one festival edition = one event (consolidateFestivalEditions in public/index.html).
// The frontend has no build, so the functions are cut out of the page and run here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(resolve(__dirname, '../../public/index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/g).map(s => s.slice(8, -9)).sort((a, b) => b.length - a.length)[0];

function fn(name) {
  const i = script.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `function ${name} not found in index.html`);
  let depth = 0;
  for (let k = script.indexOf('{', i); k < script.length; k++) {
    if (script[k] === '{') depth++;
    if (script[k] === '}' && --depth === 0) return script.slice(i, k + 1);
  }
}

const djKey = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '');
const FEST_WORD = /\b(festival|fest|open ?air|weekender)\b/i, SK_FEST_URL = /songkick\.com\/festivals\//i;
const isFest = e => !!(e.tags && e.tags.includes('festival')) || FEST_WORD.test(e.name || '') || FEST_WORD.test(e.venue || '')
  || ((e.djs || []).length >= 2 && SK_FEST_URL.test(e.ticket || ''));
const consolidate = new Function('djKey', 'isFest',
  ['mergeInto', 'festivalTitle', 'normFestKey', 'consolidateFestivalEditions'].map(fn).join('\n') + '\nreturn consolidateFestivalEditions;')(djKey, isFest);

const mk = (name, city, date, djs, extra = {}) => ({ id: name + date, name, venue: '', city, country: 'Thailand', date, djs, tags: ['festival'], ticket: '#', ...extra });

test('Tomorrowland Thailand: festival row, per-artist rows and city spellings become one edition with the whole line-up', () => {
  const out = consolidate([
    mk('Tomorrowland Thailand', 'Khao Mai Kaeo', '2026-12-11', ['John Newman']),
    mk('Tomorrowland Thailand 2026', 'Chon Buri', '2026-12-11', ['Amy Wiles', 'X', 'Y']),
    mk('Marsh @ Tomorrowland Thailand 2026', 'Pattaya', '2026-12-11', ['Marsh']),
    mk('Andromedik @ Tomorrowland Thailand', 'Pattaya City', '2026-12-13', ['Andromedik']),
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].name, 'Tomorrowland Thailand 2026');
  assert.equal(out[0].date, '2026-12-11');
  assert.deepEqual([...out[0].djs].sort(), ['Amy Wiles', 'Andromedik', 'John Newman', 'Marsh', 'X', 'Y']);
});

test('different editions of a brand stay apart (other country, other season) and "X @ X" is cleaned', () => {
  const out = consolidate([
    mk('Tomorrowland Winter 2027 @ Tomorrowland Winter 2027', "Alpe D'huez", '2027-03-20', ['Oliver Heldens'], { country: 'France' }),
    mk('Tomorrowland Brazil 2027', 'Itu', '2027-04-30', ['A'], { country: 'Brazil' }),
    mk('Tomorrowland Thailand 2026', 'Chon Buri', '2026-12-11', ['B']),
  ]);
  assert.deepEqual(out.map(e => e.name).sort(), ['Tomorrowland Brazil 2027', 'Tomorrowland Thailand 2026', 'Tomorrowland Winter 2027']);
});

test('club nights are never touched, and a festival weekend later in the year is a separate edition', () => {
  const club = { id: 'c', name: 'Sara Landry @ Fabric', venue: 'Fabric', city: 'London', country: 'UK', date: '2026-12-12', djs: ['Sara Landry'], tags: ['club'], ticket: '#' };
  const out = consolidate([
    club,
    mk('Ultra Music Festival', 'Miami', '2027-03-26', ['A', 'B'], { country: 'USA' }),
    mk('Ultra Music Festival', 'Miami', '2027-09-10', ['C', 'D'], { country: 'USA' }),
  ]);
  assert.equal(out.length, 3);
  assert.ok(out.includes(club));
});

// Frontend twin of lib/normalize.js sameEventOtherCity (dedupeEvents step 4)
test('frontend sameEventOtherCity: Countdown NYE in two cities is one event; two different shows are not', () => {
  const normEventName = new Function(fn('normEventName') + '\nreturn normEventName;')();
  const same = new Function('djKey', 'normEventName', fn('sameEventOtherCity') + '\nreturn sameEventOtherCity;')(djKey, normEventName);
  const ra = { name: 'Countdown NYE', venue: 'NOS Event Center', djs: ['Alesso', 'Marshmello', 'Seven Lions', 'DJ Snake'] };
  const sk = { name: 'Countdown Nye 2026', venue: 'National Orange Show (NOS) Event Center', djs: ['Alesso', 'Marshmello', 'Seven Lions'] };
  assert.equal(same(ra, sk), true);
  assert.equal(same({ name: "New Year's Eve Festival", venue: 'Delta Center', djs: ['Post Malone', 'Alesso'] }, ra), false);
});
