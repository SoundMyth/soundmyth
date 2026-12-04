import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonCity, canonCountry, cleanVenue, looksLikeBareArtist, djNorm, pickCanon, buildDjCanon } from '../lib/normalize.js';

test('canonCity: explicit aliases & exonyms win', () => {
  assert.equal(canonCity('Eivissa'), 'Ibiza');
  assert.equal(canonCity('Sant Jordi De Ses Salines'), 'Ibiza');
  assert.equal(canonCity('София'), 'Sofia');
  assert.equal(canonCity('İstanbul'), 'Istanbul');
  assert.equal(canonCity('福岡市'), 'Fukuoka');
  assert.equal(canonCity('München'), 'Munich');
  assert.equal(canonCity('Köln'), 'Cologne');
  assert.equal(canonCity('Lisboa'), 'Lisbon');
  assert.equal(canonCity('Milano'), 'Milan');
});

test('canonCity: folds accents/scripts to ASCII so variants merge', () => {
  assert.equal(canonCity('Málaga'), 'Malaga');
  assert.equal(canonCity('Malaga'), 'Malaga');
  assert.equal(canonCity('Montréal'), 'Montreal');
  assert.equal(canonCity('Zürich'), 'Zurich');
  assert.equal(canonCity('São Paulo'), 'Sao Paulo');
  assert.equal(canonCity('Bogotá'), 'Bogota');
  assert.equal(canonCity('Αθήνα'), 'Athina');   // Greek, unmapped → romanized
  assert.equal(canonCity('Madrid'), 'Madrid');
});

test('canonCity: Title-cases so caps/hyphen-case variants merge', () => {
  assert.equal(canonCity('BOCHUM'), 'Bochum');
  assert.equal(canonCity('Bochum'), 'Bochum');
  assert.equal(canonCity('rio de janeiro'), 'Rio De Janeiro');
  assert.equal(canonCity('Rio De Janeiro'), 'Rio De Janeiro');
  assert.equal(canonCity('Cluj-napoca'), 'Cluj-Napoca');
  assert.equal(canonCity('Cluj-Napoca'), 'Cluj-Napoca');
});

test('canonCity: drops uppercase nickname acronyms, keeps lowercase disambiguators', () => {
  assert.equal(canonCity('New York (NYC)'), 'New York');
  assert.equal(canonCity('Los Angeles (LA)'), 'Los Angeles');
  assert.equal(canonCity('Frankfurt (oder)'), 'Frankfurt (oder)');   // real, distinct city — kept
});

test('canonCity: strips region suffix / "City, Region" / Praha districts', () => {
  assert.equal(canonCity('Copenhagen Municipality'), 'Copenhagen');
  assert.equal(canonCity('Theale, Berkshire'), 'Theale');
  assert.equal(canonCity('Guernsey, Channel Islands'), 'Guernsey');
  assert.equal(canonCity('Praha 9'), 'Prague');
  assert.equal(canonCity('Praha'), 'Prague');
});

test('canonCity: provinces / downtown / centre labels and area roll-ups', () => {
  assert.equal(canonCity('Provincia Di Brescia'), 'Brescia');
  assert.equal(canonCity('Downtown Brooklyn'), 'New York');   // contract §6: boroughs fold into the city
  assert.equal(canonCity('Los Angeles Downtown'), 'Los Angeles');
  assert.equal(canonCity('Santiago Centro'), 'Santiago');
  assert.equal(canonCity('Innsbruck City Center'), 'Innsbruck');
  assert.equal(canonCity('Greenwich Peninsula'), 'London');   // curated roll-up
  assert.equal(canonCity('Cullera Beach'), 'Cullera');
  assert.equal(canonCity('Sydney Olympic Park'), 'Sydney');
  assert.equal(canonCity('Salt Lake City'), 'Salt Lake City'); // real city — untouched
});

test('canonCity: trims & handles empty', () => {
  assert.equal(canonCity('  Madrid  '), 'Madrid');
  assert.equal(canonCity('New   York'), 'New York');
  assert.equal(canonCity(''), '');
  assert.equal(canonCity(null), '');
});

test('canonCountry: folds long-form variants to one canonical name', () => {
  assert.equal(canonCountry('United States of America'), 'United States');
  assert.equal(canonCountry('USA'), 'United States');
  assert.equal(canonCountry('US'), 'United States');
  assert.equal(canonCountry('UK'), 'United Kingdom');
  assert.equal(canonCountry('Czech Republic'), 'Czechia');
  assert.equal(canonCountry('Korea, Republic Of'), 'South Korea');
  assert.equal(canonCountry('United States'), 'United States');   // already canonical
  assert.equal(canonCountry('Spain'), 'Spain');                   // untouched
  assert.equal(canonCountry(''), '');
  assert.equal(canonCountry(null), '');
});

test('cleanVenue: drops a venue that just repeats the title', () => {
  assert.equal(cleanVenue('Tomorrowland and DVLM', 'Tomorrowland and DVLM'), '');
  assert.equal(cleanVenue('Hï Ibiza', 'Anyma'), 'Hï Ibiza');
  assert.equal(cleanVenue('', 'Anyma'), '');
  assert.equal(cleanVenue('  Pacha  ', 'Pacha'), '');
});

test('looksLikeBareArtist: single act + no real venue', () => {
  assert.equal(looksLikeBareArtist({ name: 'X and DJ', venue: 'X and DJ', djs: ['DJ'] }), true);
  assert.equal(looksLikeBareArtist({ name: 'X', venue: '', djs: [] }), true);
  assert.equal(looksLikeBareArtist({ name: 'Fest', venue: 'Real Venue', djs: ['A'] }), false);
  assert.equal(looksLikeBareArtist({ name: 'Fest', venue: '', djs: ['A', 'B', 'C'] }), false);
});

test('djNorm: case + diacritic insensitive', () => {
  assert.equal(djNorm('ALOK'), djNorm('alok'));
  assert.equal(djNorm('Âme'), djNorm('AME'));
  assert.equal(djNorm('Rüfüs Du Sol'), djNorm('RÜFÜS DU SOL'));
});

test('pickCanon: prefers Title-case + diacritics over ALL CAPS', () => {
  assert.equal(pickCanon({ 'alok': 3, 'Alok': 1 }), 'Alok');
  assert.equal(pickCanon({ 'MEDUZA': 5, 'Meduza': 1 }), 'Meduza');
  assert.equal(pickCanon({ 'AME': 2, 'Âme': 1 }), 'Âme');
});

test('buildDjCanon: one canonical spelling per artist', () => {
  const rows = [
    { djs: ['alok', 'CHARLOTTE DE WITTE'] },
    { djs: ['Alok', 'Charlotte de Witte'] },
    { djs: ['Alok'] },
  ];
  const map = buildDjCanon(rows);
  assert.equal(map[djNorm('alok')], 'Alok');
  assert.equal(map[djNorm('charlotte de witte')], 'Charlotte de Witte');
});

// RA regional areas and the city from a venue address
import { cityFromAddress } from '../lib/normalize.js';
test('RA regions ("East", "South", "North East") are never cities', () => {
  for (const r of ['East', 'South', 'North', 'Central', 'South East', 'north west']) assert.equal(canonCity(r), '', r);
  assert.equal(canonCity('Eastbourne'), 'Eastbourne');
});
test('cityFromAddress reads the city after a postcode, else the last plain part', () => {
  assert.equal(cityFromAddress('Carrer Poima, 24, 07011 Palma, Illes Balears', 'Spain'), 'Palma');
  assert.equal(cityFromAddress('Calle Carlos de Cepeda, 2 41005 Sevilla, Spain', 'Spain'), 'Seville');
  assert.equal(cityFromAddress('Viale Jonio 150, Taranto', 'Italy'), 'Taranto');
  assert.equal(cityFromAddress('Route de Tournai, 59500, Douai', 'France'), 'Douai');
  assert.equal(cityFromAddress('rue Théodore Monod  31520 RAMONVILLE SAINT AGNE', 'France'), 'Ramonville Saint Agne');
  assert.equal(cityFromAddress('Gremi Fusters 44', 'Spain'), '');
  assert.equal(cityFromAddress('', 'Spain'), '');
});

// Consecutive-day club events: one source's two nights stay apart; a cross-source date drift merges
import { sameClubEventAcrossDays } from '../lib/normalize.js';
test('two nights at Mondo that share a resident are two events (same source)', () => {
  const sat = { name: 'EXTENDED - DJ Heartstring / Gerardo Niva / SAIDAH', source: 'ra', djs: ['DJ Heartstring', 'Gerardo Niva', 'SAIDAH'] };
  const sun = { name: 'EXTENDED - HI-LO / Gerardo Niva / S3PPA', source: 'ra', djs: ['HI-LO', 'Gerardo Niva', 'S3PPA'] };
  assert.equal(sameClubEventAcrossDays(sat, sun), false);
});
test('different sources: low line-up overlap and different titles stay apart', () => {
  const a = { name: 'EXTENDED - HI-LO / Gerardo Niva / S3PPA', source: 'ra', djs: ['HI-LO', 'Gerardo Niva', 'S3PPA'] };
  const b = { name: 'DJ Heartstring @ Mondo', source: 'songkick', djs: ['DJ Heartstring'] };
  assert.equal(sameClubEventAcrossDays(a, b), false);
});
test('different sources with the same night (date drift) merge: shared line-up or same title', () => {
  const ra = { name: 'Adam Beyer at ROXY', source: 'ra', djs: ['Adam Beyer', 'Joyhauser'] };
  const sk = { name: 'Adam Beyer @ ROXY Prague', source: 'songkick', djs: ['Adam Beyer'] };
  assert.equal(sameClubEventAcrossDays(ra, sk), true);
  assert.equal(sameClubEventAcrossDays({ name: 'Circoloco 2026', source: 'ra', djs: [] }, { name: 'Circoloco', source: 'songkick', djs: [] }), true);
});
