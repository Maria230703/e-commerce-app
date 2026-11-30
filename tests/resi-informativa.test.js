import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PRODUCTS } from '../catalog-logic.js';
import { CUSTOM_FRAME_MESSAGE, RETURN_WINDOW_DAYS } from '../public/returns-logic.js';
import { renderReturnsInfoMarkup, RETURN_FREE_NOTE, FRAME_NOT_RETURNABLE_NOTE } from '../public/returns-ui.js';
import { renderProductDetailMarkup } from '../public/product-detail.js';
import { renderFrameConfiguratorMarkup } from '../public/frame-configurator.js';
import { renderCartPageMarkup, renderPaymentPageMarkup } from '../public/payment-ui.js';
import { createFrameCartItem } from '../public/cart-logic.js';
import { INITIAL_FRAME_SELECTION } from '../public/frame-logic.js';
import { getPageBack } from '../public/page-back.js';
import { hasTranslation, translateText } from '../public/language.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const indexHtml = read('../public/index.html');
const css = read('../public/styles.css');
const appJs = read('../public/app.js');
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return css.slice(start, css.indexOf('}', start));
};
const visible = (html) => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

/** §REQ:RESI-E-RCSS-4AZRKU — la pagina "Resi e recesso" */
test('RESI-4AZRKU: l\'informativa spiega termine, come richiedere, cornici escluse, spese, rimborso e avviso del prototipo', () => {
  assert.equal(RETURN_WINDOW_DAYS, 14);
  assert.equal(CUSTOM_FRAME_MESSAGE, 'Le cornici personalizzate non possono essere rese perché realizzate su misura (art. 59 del Codice del consumo).');
  const markup = renderReturnsInfoMarkup();
  const text = visible(markup);
  assert.match(text, /14 giorni dalla data dell'ordine confermato/);
  assert.match(text, /nel prototipo la consegna è simulata, mentre per legge il termine conta dalla consegna/i);
  assert.match(markup, /<a class="returns-cta" href="\/reso">Richiedi un reso<\/a>/);
  assert.ok(text.includes(CUSTOM_FRAME_MESSAGE));
  assert.match(text, /spese di restituzione sono a carico del negozio/);
  assert.match(text, /etichetta di reso gratuita \(simulata\)/);
  assert.match(text, /rimborso avviene entro 14 giorni dalla comunicazione del reso \(simulato\)/);
  assert.match(markup, /<p class="returns-notice" role="note">Prototipo di tirocinio: nessun reso reale<\/p>/);
  assert.doesNotMatch(markup, /<h1/, 'il titolo (h1) è quello della pagina, non ripetuto');
  assert.match(markup, /<article class="returns-info" aria-labelledby="page-title">/);
  assert.ok(appJs.includes("pageTitle.textContent = 'Resi e recesso';"));
  assert.match(appJs, /const isReturnsInfoPage = window\.location\.pathname === '\/resi';/);
  assert.deepEqual(getPageBack({ page: 'returns' }), { label: 'Torna al catalogo', href: '/scopri' });
});

/** §REQ:RESI-E-RCSS-4N49KU — collegamento nel piè di pagina di tutte le pagine; la frase solo nella pagina iniziale */
test('RESI-4N49KU: il piè di pagina ha il collegamento "Resi e recesso" in ogni pagina; la frase sullo scopo resta solo nella pagina iniziale', () => {
  const footer = indexHtml.match(/<footer class="site-footer" id="site-footer">([\s\S]*?)<\/footer>/)[1];
  assert.match(footer, /<nav class="site-footer-links" aria-label="Informazioni">\s*<a class="site-footer-link" href="\/resi">Resi e recesso<\/a>\s*<a class="site-footer-link" href="\/reso">Richiedi un reso<\/a>\s*<\/nav>/);
  assert.match(rule('.site-footer'), /display: block/);
  assert.match(rule('.site-footer-text'), /display: none/);
  assert.match(rule('body.landing-page .site-footer-text'), /display: block/);
  assert.match(rule('.site-footer-link'), /min-height: 44px/);
  assert.match(rule('.site-footer-link'), /color: var\(--text\)/);
});

/** §REQ:RESI-E-RCSS-98NW3A — pagamento (sopra Conferma ordine) e conferma d'ordine */
test('RESI-98NW3A: il collegamento sta nel pagamento sopra "Conferma ordine" e nella conferma, con "Richiedi un reso"', () => {
  const cart = [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 1 }];
  const payment = renderPaymentPageMarkup({ items: cart });
  assert.match(payment, /<p class="returns-link-row"><a class="returns-link" href="\/resi">Resi e recesso<\/a><\/p>/);
  assert.ok(payment.indexOf('class="returns-link"') < payment.indexOf('>Conferma ordine<'), 'sopra il pulsante di conferma');
  const confirmation = renderPaymentPageMarkup({ items: cart, stage: 'confirmation', errors: { orderNumber: 'ORD-20261130-AB12CD34', orderStatus: 'Confermato', totalCents: 3890 } });
  assert.match(confirmation, /<a class="returns-link" href="\/resi">Resi e recesso<\/a>/);
  assert.match(confirmation, /<a class="returns-link" href="\/reso" data-return-order="ORD-20261130-AB12CD34">Richiedi un reso<\/a>/);
  assert.doesNotMatch(confirmation, /\/reso\?/, 'il numero d\'ordine non viaggia nell\'indirizzo');
  assert.match(appJs, /sessionStorage\.setItem\(RETURN_PREFILL_KEY, link\.dataset\.returnOrder\)/);
});

/** §REQ:RESI-E-RCSS-8BKJZ7 — scheda: sotto il prezzo */
test('RESI-8BKJZ7: ogni scheda ha "Reso gratuito entro 14 giorni" sotto il prezzo, con il collegamento all\'informativa', () => {
  assert.equal(RETURN_FREE_NOTE, 'Reso gratuito entro 14 giorni');
  for (const product of PRODUCTS) {
    const markup = renderProductDetailMarkup(product);
    assert.match(markup, /<div class="product-detail-price-row">\s*<p class="price">[^<]*<\/p>\s*<a class="product-detail-return" href="\/resi">Reso gratuito entro 14 giorni<\/a>\s*<\/div>/, product.name);
  }
  assert.match(rule('.product-detail-return'), /min-height: 44px/);
});

/** §REQ:RESI-E-RCSS-8WN4V9 — cornici personalizzate */
test('RESI-8WN4V9: nel configuratore e nel carrello le cornici personalizzate sono segnalate come non rendibili', () => {
  assert.equal(FRAME_NOT_RETURNABLE_NOTE, 'Le cornici personalizzate non sono rendibili');
  assert.match(renderFrameConfiguratorMarkup(INITIAL_FRAME_SELECTION), /<p class="frame-return-note">Le cornici personalizzate non sono rendibili<\/p>/);
  const frame = createFrameCartItem(INITIAL_FRAME_SELECTION);
  const vaso = { id: 4, name: 'Vaso Duna', price: 34, quantity: 1 };
  const cart = renderCartPageMarkup([vaso, frame]);
  assert.equal((cart.match(/Le cornici personalizzate non sono rendibili/g) ?? []).length, 1, 'solo sulla riga della cornice');
  assert.doesNotMatch(renderCartPageMarkup([vaso]), /non sono rendibili/);
});

/** §REQ:RESI-E-RCSS-4AZRKU, §REQ:RESI-E-RCSS-98NW3A, §REQ:RESI-E-RCSS-8BKJZ7, §REQ:RESI-E-RCSS-8WN4V9 — traduzioni */
test('RESI-4AZRKU: tutti i testi nuovi dell\'informativa e dei collegamenti sono tradotti in inglese e spagnolo', () => {
  const texts = [
    'Resi e recesso', 'Richiedi un reso', 'Reso gratuito entro 14 giorni', 'Le cornici personalizzate non sono rendibili', CUSTOM_FRAME_MESSAGE,
    'Prototipo di tirocinio: nessun reso reale', 'Informazioni',
    ...[...renderReturnsInfoMarkup().matchAll(/>([^<]{3,})</g)].map((match) => match[1].trim())
  ];
  for (const text of new Set(texts)) {
    assert.ok(hasTranslation(text), `senza traduzione: ${text}`);
    if (/[a-z]{4}/i.test(text)) {
      assert.notEqual(translateText(text, 'eng'), text, `${text}: non tradotto in inglese`);
      assert.notEqual(translateText(text, 'esp'), text, `${text}: non tradotto in spagnolo`);
    }
  }
  assert.equal(translateText('Resi e recesso', 'eng'), 'Returns and withdrawal');
  assert.equal(translateText('Reso gratuito entro 14 giorni', 'esp'), 'Devolución gratuita en 14 días');
});
