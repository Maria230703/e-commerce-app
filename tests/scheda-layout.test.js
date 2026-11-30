import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PRODUCTS } from '../catalog-logic.js';
import { renderProductDetailMarkup } from '../public/product-detail.js';

const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const rule = (selector, source = css) => {
  const start = source.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return source.slice(start, source.indexOf('}', start));
};
// le regole dentro @media (min-width: 900px) per la scheda a due colonne
const wide = css.slice(css.indexOf('@media (min-width: 900px) {'));
const visibleText = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const at = (html, needle) => {
  const index = html.indexOf(needle);
  assert.ok(index >= 0, `${needle} assente nella scheda`);
  return index;
};
const details = (product, isFavorite = false, isAdded = false) => renderProductDetailMarkup(product, isFavorite, isAdded, 0);

/** §REQ:SCHD-PRDT-MQI-010 — il nome è l'unico titolo della pagina, in cima alla colonna di destra */
test('SCHD-010: il nome compare una sola volta, come unico h1 della scheda; il titolo della pagina si nasconde', () => {
  for (const product of PRODUCTS) {
    const markup = details(product);
    assert.deepEqual([...markup.matchAll(/<h([1-6])[^>]*>([^<]*)<\/h\1>/g)].map((m) => [m[1], m[2]]), [['1', product.name]], `${product.name}: un solo titolo, h1`);
    assert.equal(visibleText(markup).split(product.name).length - 1, 1, `${product.name}: il nome compare una volta`);
    assert.match(markup, /<section class="product-detail" aria-labelledby="product-detail-title">/);
  }
  const detailRender = appJs.slice(appJs.indexOf('function renderProductDetail(product) {'));
  assert.match(detailRender.slice(0, 120), /pageTitle\.hidden = true;/, 'il titolo della pagina cede il posto al nome nella scheda');
  assert.match(appJs, /function syncPageBack\(\) \{\s*pageTitle\.hidden = false;/, 'tutte le altre pagine tornano a mostrarlo');
  assert.equal((indexHtml.match(/<h1\b/g) ?? []).length, 1);
});

/** §REQ:SCHD-PRDT-9HUQ3S — su schermi larghi due colonne (galleria circa 55%), su schermi stretti una colonna al centro */
test('SCHD-9HUQ3S: da 900 pixel la scheda ha due colonne con la galleria a sinistra al 55%; sotto, una colonna centrata', () => {
  const narrow = rule('.product-detail');
  assert.match(narrow, /grid-template-columns: minmax\(0, 1fr\) minmax\(0, 640px\) minmax\(0, 1fr\)/, 'una colonna centrale larga al massimo 640px');
  assert.match(narrow, /grid-template-areas:\s*"\. gallery \."\s*"\. title \."\s*"\. price \."\s*"\. actions \."\s*"\. information \."/);
  const twoColumns = rule('  .product-detail', wide);
  assert.match(twoColumns, /grid-template-columns: 55% minmax\(0, 1fr\)/, 'galleria al 55%, il resto ai dettagli');
  assert.match(twoColumns, /grid-template-areas:\s*"gallery title"\s*"gallery price"\s*"gallery actions"\s*"gallery information"/);
  assert.match(twoColumns, /grid-template-rows: auto auto auto 1fr/, 'le informazioni seguono Aggiungi senza spazi vuoti');
  // galleria, frecce, miniature e comportamento non cambiano
  assert.match(rule('.product-gallery-image'), /height: clamp\(260px, 42vw, 420px\)/);
  assert.match(rule('.product-gallery-thumbnails'), /justify-content: center/);
  assert.match(rule('.product-gallery-arrow'), /position: absolute/);
});

/** §REQ:SCHD-PRDT-8SKTU5 — le informazioni stanno in fondo, sotto Aggiungi */
test('SCHD-8SKTU5: le informazioni stanno in fondo, sotto Aggiungi, nell\'ordine descrizione, materiali, dimensioni, colore, provenienza', () => {
  for (const product of PRODUCTS) {
    const markup = details(product);
    assert.ok(at(markup, 'product-detail-actions') < at(markup, 'product-detail-information"'), `${product.name}: informazioni dopo Aggiungi`);
    const labels = [...markup.matchAll(/<strong>([^<]+):<\/strong>/g)].map((match) => match[1]);
    const expected = ['Descrizione', 'Materiali', 'Dimensioni', ...(product.name === 'Vaso Duna' ? ['Colore'] : []), 'Provenienza'];
    assert.deepEqual(labels, expected, product.name);
  }
  assert.match(rule('.product-detail-information'), /grid-area: information/);
});

/** §REQ:SCHD-PRDT-5WKGS6 — prezzo in evidenza, poi Aggiungi/Aggiunto e il cuoricino, subito sotto il titolo */
test('SCHD-5WKGS6: dopo il titolo vengono il prezzo in evidenza, poi Aggiungi/Aggiunto e il cuoricino', () => {
  for (const [isFavorite, isAdded] of [[false, false], [true, true]]) {
    const markup = details(PRODUCTS[0], isFavorite, isAdded);
    assert.ok(at(markup, 'product-detail-title') < at(markup, 'product-detail-price-row'), 'titolo, poi prezzo');
    assert.ok(at(markup, 'product-detail-price-row') < at(markup, 'product-detail-actions'), 'prezzo, poi azioni');
    const actions = markup.slice(at(markup, '<div class="product-detail-actions">'));
    assert.match(actions, /class="add-button product-detail-add-button/);
    assert.match(actions, /class="favorite-button/);
    assert.ok(actions.indexOf('product-detail-add-button') < actions.indexOf('favorite-button'), 'Aggiungi, poi il cuoricino');
    assert.match(actions, isAdded ? /<span>Aggiunto<\/span>/ : />Aggiungi</);
    const priceRow = markup.slice(at(markup, 'product-detail-price-row'), at(markup, 'product-detail-actions'));
    assert.doesNotMatch(priceRow, /favorite-button/, 'il cuoricino sta con Aggiungi, non accanto al prezzo');
  }
  assert.match(rule('.product-detail .price'), /font-size: 1\.9rem/, 'prezzo in evidenza');
  assert.match(rule('.product-detail-actions'), /grid-area: actions/);
  assert.match(rule('.product-detail-actions'), /display: flex/);
});

/** §REQ:SCHD-PRDT-8HWQJN — il ritorno è il pulsante unico sopra le due colonne */
test('SCHD-8HWQJN: il ritorno è il pulsante unico sopra la scheda; la scheda non ne ha un secondo', () => {
  assert.match(indexHtml, /<a id="page-back" class="back-button page-back" href="\/scopri" hidden>/);
  assert.ok(indexHtml.indexOf('id="page-back"') < indexHtml.indexOf('id="page-title"'), 'il ritorno sta sopra il titolo');
  for (const product of PRODUCTS) {
    assert.doesNotMatch(details(product), /back-button|Indietro/, `${product.name}: nessun secondo pulsante di ritorno`);
  }
  assert.match(rule('.page-back'), /width: max-content/);
  assert.match(css, /\.add-button,\s*\.checkout-button,\s*\.back-button \{[^}]*background: transparent/, 'stile secondario: sfondo trasparente con bordo');
});

/** §REQ:SCHD-PRDT-47NAJ7 — titolo, prezzo e Aggiungi in alto nella colonna di destra, senza scorrere (verificato anche nel browser a 1440×900) */
test('SCHD-47NAJ7: titolo, prezzo e Aggiungi stanno in cima alla colonna di destra, prima delle informazioni', () => {
  for (const product of PRODUCTS) {
    const markup = details(product);
    const order = ['product-detail-title', 'product-detail-price-row', 'product-detail-actions', 'product-detail-information"'].map((needle) => at(markup, needle));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), `${product.name}: titolo, prezzo, Aggiungi, informazioni`);
  }
  const twoColumns = rule('  .product-detail', wide);
  assert.match(twoColumns, /"gallery title"\s*"gallery price"\s*"gallery actions"/);
  assert.match(rule('.product-gallery-image'), /clamp\(260px, 42vw, 420px\)/, 'la galleria non supera i 420px di altezza');
  assert.doesNotMatch(rule('.product-detail-title'), /margin-top: \d{2,}px/, 'nessun vuoto sopra il titolo');
});
