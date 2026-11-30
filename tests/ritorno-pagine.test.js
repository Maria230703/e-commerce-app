import test from 'node:test';
import assert from 'node:assert/strict';

import { getPageBack } from '../public/page-back.js';
import { hasTranslation, translateText } from '../public/language.js';

/** §REQ:TSTT-9WNNH7 — un solo pulsante di ritorno, con la destinazione nel testo */
test('TSTT-9WNNH7: ogni pagina ha un solo ritorno, con la destinazione nel testo', () => {
  assert.equal(getPageBack({ page: 'catalog' }), null, 'la pagina iniziale non ha ritorno');
  assert.deepEqual(getPageBack({ page: 'catalog', hasSelectedProduct: true }), { label: 'Torna al catalogo', href: '/scopri', action: 'close-product' });
  assert.deepEqual(getPageBack({ page: 'favorites', hasSelectedProduct: true, productSource: 'favorites' }), { label: 'Torna ai preferiti', href: '/preferiti', action: 'close-product' });
  assert.deepEqual(getPageBack({ page: 'favorites' }), { label: 'Torna al catalogo', href: '/scopri' });
  assert.deepEqual(getPageBack({ page: 'frame' }), { label: 'Torna al catalogo', href: '/scopri' });
  assert.deepEqual(getPageBack({ page: 'cart' }), { label: 'Torna al catalogo', href: '/scopri' });
  for (const paymentStage of ['form', 'paypal-approval']) {
    assert.deepEqual(getPageBack({ page: 'payment', paymentStage }), { label: 'Torna al carrello', href: '/carrello' });
  }
  assert.deepEqual(getPageBack({ page: 'payment', paymentStage: 'confirmation' }), { label: 'Torna al catalogo', href: '/scopri' });
});

/** §REQ:TSTT-9WNNH7 */
test('TSTT-9WNNH7: i testi del ritorno sono tradotti in inglese e spagnolo', () => {
  for (const text of ['Torna al catalogo', 'Torna ai preferiti', 'Torna al carrello']) {
    assert.ok(hasTranslation(text));
    assert.notEqual(translateText(text, 'eng'), text);
    assert.notEqual(translateText(text, 'esp'), text);
  }
  assert.equal(translateText('Torna al catalogo', 'eng'), 'Back to catalog');
  assert.equal(translateText('Torna al carrello', 'esp'), 'Volver al carrito');
});

/** §REQ:TSTT-9WNNH7 */
test('TSTT-9WNNH7: il pulsante è unico, sopra il titolo, nascosto dove non serve e chiude la scheda restando nella pagina', async () => {
  const { readFileSync } = await import('node:fs');
  const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.equal((indexHtml.match(/id="page-back"/g) ?? []).length, 1);
  assert.ok(indexHtml.indexOf('id="page-back"') < indexHtml.indexOf('id="page-title"'), 'sopra il titolo');
  assert.match(indexHtml, /<span aria-hidden="true">←<\/span>/, 'la freccia non viene letta dagli screen reader');
  assert.match(appJs, /pageBackEl\.hidden = !currentPageBack;/);
  assert.match(appJs, /if \(currentPageBack\?\.action !== 'close-product'\) \{\s*return;\s*\}\s*event\.preventDefault\(\);/);
  assert.match(appJs, /Object\.assign\(state, transitionCatalogView\(state, \{ type: 'back-to-catalog' \}\)\)/, 'il filtro del catalogo resta');
  assert.match(appJs, /function renderPaymentPage\(\) \{\s*syncPageBack\(\);/, 'anche i passi del pagamento aggiornano il ritorno');
  assert.match(appJs, /function renderProducts\(\) \{\s*syncPageBack\(\);/);
});
