import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PRODUCTS } from '../catalog-logic.js';
import { renderProductDetailMarkup } from '../public/product-detail.js';

const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const rule = (selector, source = css) => {
  const start = source.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return source.slice(start, source.indexOf('}', start));
};
const visibleText = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const at = (html, needle) => {
  const index = html.indexOf(needle);
  assert.ok(index >= 0, `${needle} assente nella scheda`);
  return index;
};
const details = (product, isFavorite = false, isAdded = false) => renderProductDetailMarkup(product, isFavorite, isAdded, 0);

/** §REQ:SCHD-PRDT-MQI-010 — il nome compare una sola volta, in alto a sinistra nel titolo della pagina */
test('SCHD-010: il nome dell\'articolo non è ripetuto dentro la scheda: resta solo il titolo della pagina in alto a sinistra', () => {
  const detailRender = appJs.slice(appJs.indexOf('function renderProductDetail(product) {'));
  assert.match(detailRender.slice(0, 120), /pageTitle\.textContent = product\.name;/);
  for (const product of PRODUCTS) {
    const markup = details(product);
    assert.doesNotMatch(markup, /<h[1-6]/, `${product.name}: nessun titolo nella scheda`);
    assert.ok(!visibleText(markup).includes(product.name), `${product.name} non deve comparire come testo visibile nella scheda`);
    assert.match(markup, /<section class="product-detail" aria-labelledby="page-title">/, 'la scheda prende il nome dal titolo della pagina');
  }
});

/** §REQ:SCHD-PRDT-9HUQ3S — immagine grande e miniature al centro */
test('SCHD-9HUQ3S: l\'immagine grande e le miniature stanno al centro, in una sola colonna', () => {
  const detail = rule('.product-detail');
  assert.match(detail, /grid-template-columns: minmax\(0, 1fr\) minmax\(0, 640px\) minmax\(0, 1fr\)/, 'colonna centrale larga al massimo 640px, con ai lati spazio uguale');
  assert.match(detail, /grid-template-areas:\s*"back back back"\s*"\. gallery \."\s*"\. price \."\s*"\. information \."\s*"\. actions \."/);
  assert.match(rule('.product-gallery'), /justify-self: center/);
  assert.match(rule('.product-gallery-main'), /position: relative/);
  assert.match(rule('.product-gallery-image'), /margin: 0 auto/);
  assert.match(rule('.product-gallery-thumbnails'), /justify-content: center/);
  const markup = details(PRODUCTS[0]);
  assert.ok(at(markup, 'product-gallery-main') < at(markup, 'product-gallery-thumbnails'), 'miniature sotto l\'immagine grande');
});

/** §REQ:SCHD-PRDT-8SKTU5 — informazioni sotto le miniature */
test('SCHD-8SKTU5: le informazioni stanno sotto le miniature, nell\'ordine descrizione, materiali, dimensioni, colore, provenienza', () => {
  for (const product of PRODUCTS) {
    const markup = details(product);
    assert.ok(at(markup, 'product-gallery-thumbnails') < at(markup, 'product-detail-information"'), `${product.name}: informazioni dopo le miniature`);
    const labels = [...markup.matchAll(/<strong>([^<]+):<\/strong>/g)].map((match) => match[1]);
    const expected = ['Descrizione', 'Materiali', 'Dimensioni', ...(product.name === 'Vaso Duna' ? ['Colore'] : []), 'Provenienza'];
    assert.deepEqual(labels, expected, product.name);
  }
  assert.match(rule('.product-detail-information'), /grid-area: information/);
  assert.match(rule('.product-detail'), /"\. gallery \."\s*"\. price \."\s*"\. information \."/, 'una sola colonna: le informazioni nella riga sotto la galleria');
});

/** §REQ:SCHD-PRDT-5WKGS6 — Aggiungi/Aggiunto e cuoricino sotto le informazioni */
test('SCHD-5WKGS6: il pulsante Aggiungi/Aggiunto e il cuoricino stanno insieme, sotto le informazioni', () => {
  for (const [isFavorite, isAdded] of [[false, false], [true, true]]) {
    const markup = details(PRODUCTS[0], isFavorite, isAdded);
    const actions = markup.slice(at(markup, '<div class="product-detail-actions">'));
    assert.ok(at(markup, 'product-detail-information"') < at(markup, 'product-detail-actions'), 'azioni dopo le informazioni');
    assert.match(actions, /class="add-button product-detail-add-button/);
    assert.match(actions, /class="favorite-button/);
    assert.ok(actions.indexOf('product-detail-add-button') < actions.indexOf('favorite-button'), 'Aggiungi, poi il cuoricino');
    assert.match(actions, isAdded ? /<span>Aggiunto<\/span>/ : />Aggiungi</);
    const priceRow = markup.slice(at(markup, 'product-detail-price-row'), at(markup, 'product-detail-information"'));
    assert.doesNotMatch(priceRow, /favorite-button/, 'il cuoricino non sta più accanto al prezzo');
  }
  assert.match(rule('.product-detail-actions'), /grid-area: actions/);
  assert.match(rule('.product-detail-actions'), /display: flex/);
});

/** §REQ:SCHD-PRDT-8HWQJN — Indietro subito sotto il nome dell'articolo, allineato a sinistra con il nome */
test('SCHD-8HWQJN: il pulsante Indietro sta subito sotto il nome dell\'articolo e a sinistra con il nome', () => {
  const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(indexHtml.indexOf('id="page-title"') < indexHtml.indexOf('id="product-list"'), 'il nome (titolo della pagina) viene prima della scheda');
  for (const product of PRODUCTS) {
    const markup = details(product);
    assert.match(markup, /<section class="product-detail" aria-labelledby="page-title">\s*<button class="back-button" type="button">Indietro<\/button>\s*<section class="product-gallery"/, `${product.name}: Indietro è il primo elemento, prima delle immagini`);
  }
  assert.match(rule('.product-detail > .back-button'), /grid-area: back/);
  assert.match(rule('.product-detail > .back-button'), /justify-self: start/);
  assert.doesNotMatch(rule('.product-detail'), /max-width: 640px/, 'la scheda occupa tutta la larghezza: solo la colonna centrale è stretta');
  assert.match(rule('.product-detail'), /padding: 8px 0/, 'nessun rientro a sinistra: il pulsante sta sul bordo del nome');
});
