// Resident Advisor events by DJ (steps/08b-scrape-ra-by-dj.js): the pure helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nameKey, raSlug, isSameArtist, toEventRow } from '../steps/08b-scrape-ra-by-dj.js';

test('nameKey folds accents and letters that do not decompose', () => {
  assert.equal(nameKey('Rødhåd'), nameKey('Rodhad'));
  assert.equal(nameKey('Ben Böhmer'), 'benbohmer');
  assert.equal(nameKey('Dimitri Vegas & Like Mike'), 'dimitrivegasandlikemike');
});

test('raSlug prefers the curated RA URL and falls back to the folded name', () => {
  assert.equal(raSlug({ name: 'Adam Beyer', ra_url: 'https://ra.co/dj/adambeyer' }), 'adambeyer');
  assert.equal(raSlug({ name: 'Marco Faraone', ra_url: '' }), 'marcofaraone');
});

test('isSameArtist: exact name or alias only, so namesakes never pass', () => {
  assert.equal(isSameArtist('Rodhad', { name: 'Rødhåd', aliases: [] }), true);
  assert.equal(isSameArtist('FISHER', { name: 'Mike Fisher', aliases: [] }), false);
  assert.equal(isSameArtist('Ana', { name: 'Someone', aliases: ['ANA'] }), true);
  assert.equal(isSameArtist('', { name: 'X' }), false);
});

const ev = (over = {}) => ({
  id: '2554309', title: 'Adam Beyer presents Drumcode', startTime: '2026-12-18T23:00:00.000',
  artists: [{ name: 'Adam Beyer' }, { name: 'Marco Faraone' }],
  venue: { name: 'Hivernacle', area: { name: 'Barcelona', country: { name: 'Spain' } } },
  flyerFront: 'https://static.ra.co/images/events/flyer/x.jpg', contentUrl: '/events/2554309', ...over,
});

test('toEventRow maps an RA event to the events schema with the same source_id step 08 uses', () => {
  const r = toEventRow(ev(), '2026-12-02');
  assert.equal(r.source_id, 'ra_2554309');
  assert.equal(r.source, 'ra');
  assert.equal(r.date, '2026-12-18');
  assert.equal(r.venue, 'Hivernacle');
  assert.equal(r.city, 'Barcelona');
  assert.deepEqual(r.djs, ['Adam Beyer', 'Marco Faraone']);
  assert.equal(r.ticket_url, 'https://ra.co/events/2554309');
});

test('toEventRow drops past events, events without id, and events without a venue', () => {
  assert.equal(toEventRow(ev({ startTime: '2026-11-01T23:00:00.000' }), '2026-12-02'), null);
  assert.equal(toEventRow(ev({ id: '' }), '2026-12-02'), null);
  assert.equal(toEventRow(ev({ venue: null }), '2026-12-02'), null);
});

import { slugFromSearch } from '../steps/08b-scrape-ra-by-dj.js';
test('slugFromSearch takes the exact-name artist hit ("HI-LO" → hi-lo), never a lookalike', () => {
  const hits = [{ value: 'HI-LO', contentUrl: '/dj/hi-lo' }, { value: 'Loki-Hi', contentUrl: '/dj/loki-hi' }];
  assert.equal(slugFromSearch('HI-LO', hits), 'hi-lo');
  assert.equal(slugFromSearch('Hilo Kid', hits), '');
  assert.equal(slugFromSearch('HI-LO', [{ value: 'HI-LO', contentUrl: '/promoters/1' }]), '');
  assert.equal(slugFromSearch('X', null), '');
});
