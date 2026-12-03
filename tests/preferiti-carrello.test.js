import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PRODUCTS } from '../catalog-logic.js';
import {
  addAllFavoritesToCart,
  formatAddedCountMessage,
  getFavoritesMissingFromCart,
  moveCartItemToFavorites,
  undoMoveToFavorites
} from '../public/cart-favorites-logic.js';
import { createCartNotice } from '../public/cart-notice.js';
import { renderAddToCartButton } from '../public/cart-ui.js';
import { renderFavoritesMarkup, renderFavoritesToolbarMarkup } from '../public/favorites.js';
import { renderCartPageMarkup } from '../public/payment-ui.js';
import { createFrameCartItem } from '../public/cart-logic.js';
import { INITIAL_FRAME_SELECTION } from '../public/frame-logic.js';
import { hasTranslation, translateText } from '../public/language.js';

const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const byName = (name) => PRODUCTS.find((product) => product.name === name);
const VASO = byName('Vaso Duna');
const LAMPADA = byName('Lampada Lume');
const CORNICE = byName('Cornice Atelier');
const line = (product, quantity = 1) => ({ ...product, quantity });
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return css.slice(start, css.indexOf('}', start));
};

/** §REQ:PRFR-E-CRRL-5VKDD4 — "Salva nei preferiti" toglie la riga dal carrello e aggiunge l'articolo ai preferiti */
test('PRFR-5VKDD4: salvare una riga la toglie dal carrello e aggiunge l\'articolo ai preferiti, ricordando quantità e posizione', () => {
  const cart = [line(LAMPADA), line(VASO, 2), line(CORNICE)];
  const result = moveCartItemToFavorites({ cart, favoriteIds: [CORNICE.id], productId: VASO.id });
  assert.deepEqual(result.cart.map(({ id }) => id), [LAMPADA.id, CORNICE.id]);
  assert.deepEqual(result.favoriteIds, [CORNICE.id, VASO.id]);
  assert.deepEqual(result.undo, { item: line(VASO, 2), index: 1 });
  assert.equal(cart.length, 3, 'il carrello di partenza non viene toccato');
});

/** §REQ:PRFR-E-CRRL-9CN2TP — Annulla ripristina la riga con la quantità precedente */
test('PRFR-9CN2TP: annullare riporta la riga con la quantità e la posizione di prima e toglie il preferito aggiunto', () => {
  const cart = [line(LAMPADA), line(VASO, 2), line(CORNICE)];
  const favoriteIds = [CORNICE.id];
  const moved = moveCartItemToFavorites({ cart, favoriteIds, productId: VASO.id });
  const undone = undoMoveToFavorites({ cart: moved.cart, favoriteIds: moved.favoriteIds, undo: moved.undo });
  assert.deepEqual(undone.cart, cart);
  assert.deepEqual(undone.favoriteIds, favoriteIds);
  // se nel frattempo l'articolo è tornato nel carrello, la riga non si duplica
  const readded = undoMoveToFavorites({ cart: [line(VASO, 1)], favoriteIds: [VASO.id], undo: moved.undo });
  assert.deepEqual(readded.cart.map(({ id, quantity }) => [id, quantity]), [[VASO.id, 1]]);
  // un articolo che era già tra i preferiti non viene mai spostato, quindi Annulla non può toglierlo
  assert.equal(moveCartItemToFavorites({ cart, favoriteIds: [VASO.id], productId: VASO.id }), null);
});

/** §REQ:PRFR-E-CRRL-2WMCS3, §REQ:PRFR-E-CRRL-4JQ6CN — niente spostamento se è già nei preferiti, né per le cornici personalizzate */
test('PRFR-2WMCS3/4JQ6CN: già nei preferiti, non nel carrello o cornice personalizzata: nessuno spostamento', () => {
  const frame = createFrameCartItem(INITIAL_FRAME_SELECTION);
  assert.equal(moveCartItemToFavorites({ cart: [frame], favoriteIds: [], productId: frame.id }), null);
  assert.equal(moveCartItemToFavorites({ cart: [], favoriteIds: [], productId: VASO.id }), null);
});

/** §REQ:PRFR-E-CRRL-2YUAWD — "Aggiungi tutti al carrello" aggiunge solo gli articoli mancanti */
test('PRFR-2YUAWD: "Aggiungi tutti" aggiunge gli articoli mancanti, lascia in pace quelli già nel carrello e conta quanti', () => {
  const favoriteProducts = [VASO, LAMPADA, CORNICE];
  const cart = [line(VASO, 3)];
  assert.deepEqual(getFavoritesMissingFromCart({ cart, favoriteProducts }).map(({ id }) => id), [LAMPADA.id, CORNICE.id]);
  const result = addAllFavoritesToCart({ cart, favoriteProducts });
  assert.equal(result.addedCount, 2);
  assert.deepEqual(result.cart.map(({ id, quantity }) => [id, quantity]), [[VASO.id, 3], [LAMPADA.id, 1], [CORNICE.id, 1]]);
  const none = addAllFavoritesToCart({ cart: result.cart, favoriteProducts });
  assert.equal(none.addedCount, 0);
  assert.deepEqual(none.cart, result.cart);
  assert.equal(formatAddedCountMessage(1), '1 articolo aggiunto al carrello');
  assert.equal(formatAddedCountMessage(2), '2 articoli aggiunti al carrello');
});

/** §REQ:PRFR-E-CRRL-78PN9H — il pulsante compare solo se manca qualcosa */
test('PRFR-78PN9H: "Aggiungi tutti al carrello" compare solo se almeno un preferito manca dal carrello', () => {
  assert.equal(renderFavoritesToolbarMarkup(0), '');
  const markup = renderFavoritesToolbarMarkup(2);
  assert.match(markup, /<button id="add-all-button" class="add-all-button" type="button">Aggiungi tutti al carrello<\/button>/);
  assert.match(appJs, /renderFavoritesToolbarMarkup\(getFavoritesMissingFromCart\(\{ cart: state\.cart, favoriteProducts \}\)\.length\)/);
});

/** §REQ:PRFR-E-CRRL-365ZZ2 — in ogni articolo dei preferiti il pulsante è quello del catalogo, con lo stesso stato */
test('PRFR-365ZZ2: ogni preferito ha lo stesso pulsante Aggiungi/Aggiunto del catalogo, senza pulsanti dentro pulsanti', () => {
  const html = renderFavoritesMarkup([VASO, LAMPADA], {}, (id) => id === VASO.id);
  assert.ok(html.includes(renderAddToCartButton(VASO, true)), 'Vaso Duna è nel carrello: Aggiunto, markup identico al catalogo');
  assert.ok(html.includes(renderAddToCartButton(LAMPADA, false)), 'Lampada Lume no: Aggiungi');
  assert.match(html, /aria-label="Aggiungi Lampada Lume al carrello"/);
  assert.equal((html.match(/class="favorite-row"/g) ?? []).length, 2);
  for (const [, inner] of html.matchAll(/<button\s+class="favorite-item"[\s\S]*?>([\s\S]*?)<\/button>/g)) {
    assert.doesNotMatch(inner, /<button/, 'il pulsante dell\'articolo non contiene un altro pulsante');
  }
  assert.match(rule('.favorite-row'), /display: flex/);
  assert.match(appJs, /productList\.querySelectorAll\('\.favorite-row \.add-button'\)[\s\S]{0,400}toggleProductInCart\(product\);\s*renderFavoritesPage\(\);/);
});

/** §REQ:PRFR-E-CRRL-5VKDD4, §REQ:PRFR-E-CRRL-2WMCS3, §REQ:PRFR-E-CRRL-4JQ6CN — le righe del carrello */
test('PRFR-5VKDD4/2WMCS3/4JQ6CN: Salva nei preferiti sulle righe del catalogo; Già nei preferiti disattivato; nessun pulsante sulle cornici', () => {
  const frame = createFrameCartItem(INITIAL_FRAME_SELECTION);
  const cart = [line(VASO, 2), line(LAMPADA), frame];
  const html = renderCartPageMarkup(cart, '', [LAMPADA.id]);
  assert.match(html, /<button class="cart-save-button" type="button" data-cart-action="save" data-product-id="4" aria-label="Salva Vaso Duna nei preferiti">Salva nei preferiti<\/button>/);
  assert.match(html, /<button class="cart-save-button" type="button" disabled aria-label="Lampada Lume è già nei preferiti">Già nei preferiti<\/button>/);
  assert.equal((html.match(/cart-save-button/g) ?? []).length, 2, 'nessun pulsante sulla cornice personalizzata');
  assert.match(html, /data-cart-action="remove"[^>]*>Rimuovi<\/button>/, '"Rimuovi" resta com\'è');
  assert.doesNotMatch(renderCartPageMarkup([frame], ''), /cart-save-button/);
});

/** §REQ:PRFR-E-CRRL-62BSED — stato condiviso, messaggi annunciati */
test('PRFR-62BSED: cuore e Salva usano la stessa funzione dei preferiti; i messaggi hanno area aria-live', () => {
  assert.match(appJs, /function applyFavoriteIds\(nextIds\) \{\s*state\.favoriteIds = nextIds;\s*window\.localStorage\.setItem\(FAVORITES_STORAGE_KEY, JSON\.stringify\(state\.favoriteIds\)\);\s*renderFavoriteCount\(\);\s*\}/);
  assert.match(appJs, /function toggleFavorite\(productId\) \{\s*applyFavoriteIds\(toggleFavoriteId\(state\.favoriteIds, productId\)\);/);
  assert.match(appJs, /applyFavoriteIds\(result\.favoriteIds\);\s*moveNotice\.show\(\);/);
  assert.match(appJs, /applyFavoriteIds\(restored\.favoriteIds\);/);
  const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(indexHtml, /<div id="move-notice" class="cart-notice move-notice" hidden>\s*<span class="cart-notice-text">Spostato nei preferiti<\/span>\s*<button id="move-undo" class="cart-notice-link" type="button">Annulla<\/button>/);
  assert.match(indexHtml, /<p id="move-notice-live" class="visually-hidden" role="status" aria-live="polite"><\/p>/);
  assert.ok(indexHtml.indexOf('id="move-notice"') > indexHtml.indexOf('</header>'), 'il messaggio sta nel contenuto della pagina, non nella testata');
});

/** §REQ:PRFR-E-CRRL-5VKDD4, §REQ:PRFR-E-CRRL-9CN2TP, §REQ:PRFR-E-CRRL-2YUAWD — durate e testi dei messaggi */
test('PRFR-5VKDD4/9CN2TP/2YUAWD: il messaggio dello spostamento dura 5 secondi e Annulla vale solo finché è visibile; quello di "Aggiungi tutti" 3', () => {
  const timers = [];
  const element = { hidden: true };
  const liveRegion = { textContent: '' };
  const textElement = { textContent: '' };
  let hidden = 0;
  const notice = createCartNotice({
    element, liveRegion, textElement, message: 'Spostato nei preferiti', durationMs: 5000, onHide: () => { hidden += 1; },
    schedule: (callback, delay) => { timers.push({ callback, delay }); return timers.length; }, cancel: () => {}
  });
  notice.show();
  assert.equal(timers[0].delay, 5000);
  assert.equal(liveRegion.textContent, 'Spostato nei preferiti');
  assert.equal(textElement.textContent, 'Spostato nei preferiti');
  timers[0].callback();
  assert.equal(element.hidden, true);
  assert.equal(hidden, 1, 'allo scadere Annulla non è più possibile');
  notice.show('2 articoli aggiunti al carrello');
  assert.equal(textElement.textContent, '2 articoli aggiunti al carrello');
  assert.equal(liveRegion.textContent, '2 articoli aggiunti al carrello');
  assert.match(appJs, /pendingMove = null;/);
  assert.match(appJs, /durationMs: 5000/);
  assert.match(appJs, /cartNotice\.show\(formatAddedCountMessage\(addedCount\)\)/);
});

/** §REQ:PRFR-E-CRRL-62BSED — traduzioni */
test('PRFR-62BSED: i nuovi testi sono tradotti in inglese e spagnolo', () => {
  for (const text of ['Aggiungi tutti al carrello', 'Salva nei preferiti', 'Già nei preferiti', 'Spostato nei preferiti', 'Annulla',
    'Salva Vaso Duna nei preferiti', 'Vaso Duna è già nei preferiti', '2 articoli aggiunti al carrello', '1 articolo aggiunto al carrello']) {
    assert.ok(hasTranslation(text), `${text} senza traduzione`);
    assert.notEqual(translateText(text, 'eng'), text);
    assert.notEqual(translateText(text, 'esp'), text);
  }
  assert.equal(translateText('2 articoli aggiunti al carrello', 'eng'), '2 items added to cart');
  assert.equal(translateText('Salva Vaso Duna nei preferiti', 'esp'), 'Guardar Vaso Duna en favoritos');
  assert.equal(translateText('Annulla', 'eng'), 'Undo');
});

/** §REQ:PRFR-E-CRRL-5R2BYC — nell'elenco dei preferiti il cuore nero toglie l'articolo: prima diventa trasparente, poi sparisce */
test('PRFR-5R2BYC: ogni preferito ha il cuore nero e un solo Aggiungi; toccare il cuore lo rende trasparente e poi toglie l\'articolo', () => {
  const html = renderFavoritesMarkup([VASO, LAMPADA], {}, () => false);
  assert.equal((html.match(/class="favorite-button is-favorite"/g) ?? []).length, 2, 'un cuore nero per articolo');
  assert.equal((html.match(/class="add-button/g) ?? []).length, 2, 'un solo Aggiungi per articolo');
  assert.doesNotMatch(html, /Rimuovi<\/button>|favorite-remove-button/, 'nessun pulsante Rimuovi');
  assert.match(html, /<span class="favorite-item-name">Vaso Duna<\/span>[\s\S]*?<\/button>\s*<button\s+class="favorite-button is-favorite"[^>]*aria-label="Rimuovi Vaso Duna dai preferiti"/, 'il cuore sta accanto al nome');
  assert.match(appJs, /querySelectorAll\('\.favorite-row \.favorite-button'\)[\s\S]{0,900}renderFavoriteButtonMarkup\(product, false\)[\s\S]{0,900}setTimeout\([\s\S]{0,300}toggleFavorite\(product\.id\);\s*renderFavoritesPage\(\);/);
  assert.match(rule('.favorite-row.is-removing'), /opacity: 0/, 'poi la riga sparisce');
});
