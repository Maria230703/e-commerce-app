import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { CART_NOTICE_DURATION_MS, CART_NOTICE_MESSAGE, createCartNotice } from '../public/cart-notice.js';
import { hasTranslation, translateText } from '../public/language.js';

const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return css.slice(start, css.indexOf('}', start));
};

// orologio finto: nessuna attesa vera nei test
function fakeClock() {
  let now = 0;
  let nextId = 1;
  const timers = new Map();
  return {
    schedule: (callback, delay) => { const id = nextId++; timers.set(id, { callback, at: now + delay }); return id; },
    cancel: (id) => { timers.delete(id); },
    advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) { timers.delete(id); timer.callback(); }
      }
    },
    pending: () => timers.size
  };
}
const setup = () => {
  const clock = fakeClock();
  const element = { hidden: true };
  const liveRegion = { textContent: '' };
  return { clock, element, liveRegion, notice: createCartNotice({ element, liveRegion, schedule: clock.schedule, cancel: clock.cancel }) };
};

/** §REQ:CRRL-RGH-E-QNTT-KWT-100 — per 3 secondi compare vicino al carrello "Aggiunto al carrello" con "Vedi carrello" */
test('CRRL-100: dopo l\'aggiunta il messaggio compare, viene annunciato e sparisce dopo 3 secondi', () => {
  assert.equal(CART_NOTICE_DURATION_MS, 3000);
  assert.equal(CART_NOTICE_MESSAGE, 'Aggiunto al carrello');
  const { clock, element, liveRegion, notice } = setup();
  notice.show();
  assert.equal(element.hidden, false);
  assert.equal(liveRegion.textContent, 'Aggiunto al carrello', 'annunciato dall\'area aria-live');
  clock.advance(2999);
  assert.equal(element.hidden, false, 'ancora visibile poco prima dei 3 secondi');
  clock.advance(1);
  assert.equal(element.hidden, true, 'sparisce dopo 3 secondi');
  assert.equal(liveRegion.textContent, '', 'l\'area annunci si svuota, pronta per il prossimo annuncio');
  assert.equal(clock.pending(), 0);
});

/** §REQ:CRRL-RGH-E-QNTT-KWT-100 */
test('CRRL-100: un\'altra aggiunta prolunga il messaggio di altri 3 secondi, senza timer doppi', () => {
  const { clock, element, notice } = setup();
  notice.show();
  clock.advance(2000);
  notice.show();
  assert.equal(clock.pending(), 1, 'un solo timer');
  clock.advance(2999);
  assert.equal(element.hidden, false);
  clock.advance(1);
  assert.equal(element.hidden, true);
  notice.show();
  notice.hide();
  assert.equal(element.hidden, true);
  assert.equal(clock.pending(), 0);
});

/** §REQ:CRRL-RGH-E-QNTT-KWT-100 — la pagina: messaggio con collegamento vicino al carrello, area aria-live, nessuna sovrapposizione */
test('CRRL-100: il messaggio sta nella testata vicino al carrello, con il collegamento e l\'area aria-live; non copre altri controlli', () => {
  const header = indexHtml.slice(indexHtml.indexOf('<header class="site-header"'), indexHtml.indexOf('</header>'));
  assert.match(header, /<div id="cart-notice" class="cart-notice" hidden>\s*<span class="cart-notice-text">Aggiunto al carrello<\/span>\s*<a class="cart-notice-link" href="\/carrello" aria-label="Vedi carrello">Vedi carrello<\/a>/);
  assert.ok(header.indexOf('id="cart-notice"') < header.indexOf('class="cart-pill'), 'subito prima del carrello');
  assert.match(indexHtml, /<p id="cart-notice-live" class="visually-hidden" role="status" aria-live="polite"><\/p>/);
  // in linea nella riga della testata: prende lo spazio dalla ricerca invece di sovrapporsi a qualcosa
  assert.doesNotMatch(rule('.cart-notice'), /position: (absolute|fixed)/);
  assert.match(rule('.cart-notice-link'), /min-height: 44px/);
  assert.match(rule('.cart-notice'), /background: var\(--cream\)/);
});

/** §REQ:CRRL-RGH-E-QNTT-KWT-100 — la conferma parte solo quando un articolo viene aggiunto, da ogni punto di aggiunta */
test('CRRL-100: la conferma compare solo aggiungendo (non togliendo), da catalogo, scheda e personalizzazione', () => {
  assert.match(appJs, /function toggleProductInCart\(product\) \{\s*const wasInCart = isItemInCart\(state\.cart, product\.id\);\s*state\.cart = toggleCartProduct\(state\.cart, product\);\s*persistCart\(\);\s*renderCart\(\);\s*if \(!wasInCart\) \{\s*cartNotice\.show\(\);\s*\}/);
  assert.match(appJs, /state\.cart\.push\(createFrameCartItem\(selection, state\.framePhoto\)\);\s*cartNotice\.show\(\);/);
  assert.match(appJs, /const cartNotice = createCartNotice\(\{\s*element: document\.querySelector\('#cart-notice'\),\s*textElement: document\.querySelector\('#cart-notice \.cart-notice-text'\),\s*liveRegion: document\.querySelector\('#cart-notice-live'\)\s*\}\);/);
});

/** §REQ:CRRL-RGH-E-QNTT-KWT-100 */
test('CRRL-100: "Vedi carrello" è tradotto in inglese e spagnolo', () => {
  assert.ok(hasTranslation('Vedi carrello'));
  assert.equal(translateText('Vedi carrello', 'eng'), 'View cart');
  assert.equal(translateText('Vedi carrello', 'esp'), 'Ver carrito');
  assert.equal(translateText('Aggiunto al carrello', 'eng'), 'Added to cart');
});
