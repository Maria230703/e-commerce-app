import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { buildCatalogSearchUrl, readSearchQuery } from '../public/search-logic.js';

const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');

/** §REQ:TSTT-5BGBBG — dalle pagine interne, Invio porta al catalogo con i risultati */
test('TSTT-5BGBBG: la ricerca dalle pagine interne costruisce l\'indirizzo del catalogo con i risultati', () => {
  assert.equal(buildCatalogSearchUrl('vaso'), '/scopri?q=vaso');
  assert.equal(buildCatalogSearchUrl('  lampada lume  '), '/scopri?q=lampada%20lume');
  assert.equal(buildCatalogSearchUrl('cornice & vetro?'), '/scopri?q=cornice%20%26%20vetro%3F');
  assert.equal(buildCatalogSearchUrl(''), '/scopri');
  assert.equal(buildCatalogSearchUrl('   '), '/scopri');
});

/** §REQ:TSTT-5BGBBG */
test('TSTT-5BGBBG: il catalogo legge la ricerca dall\'indirizzo e la mostra nel campo', () => {
  assert.equal(readSearchQuery('?q=vaso'), 'vaso');
  assert.equal(readSearchQuery('?q=lampada%20lume'), 'lampada lume');
  assert.equal(readSearchQuery('?q=cornice%20%26%20vetro%3F'), 'cornice & vetro?');
  assert.equal(readSearchQuery(''), '');
  assert.equal(readSearchQuery('?altro=1'), '');
  assert.equal(readSearchQuery(buildCatalogSearchUrl('Specchio Orbita').slice('/scopri'.length)), 'Specchio Orbita');
});

/** §REQ:TSTT-5BGBBG */
test('TSTT-5BGBBG: nelle pagine interne Invio porta al catalogo; nella pagina iniziale i risultati si aggiornano scrivendo', () => {
  assert.match(appJs, /searchInput\.addEventListener\('keydown', \(event\) => \{\s*if \(event\.key !== 'Enter' \|\| isLandingPage\) \{\s*return;\s*\}\s*event\.preventDefault\(\);\s*window\.location\.assign\(buildCatalogSearchUrl\(searchInput\.value\)\);/);
  assert.match(appJs, /searchInput\.addEventListener\('input', \(event\) => \{\s*if \(!isLandingPage\) \{\s*return;\s*\}/);
  assert.match(appJs, /state\.search = readSearchQuery\(window\.location\.search\);\s*searchInput\.value = state\.search;/);
  assert.doesNotMatch(appJs, /headerSearch/, 'la ricerca non si nasconde più in nessuna pagina');
});
