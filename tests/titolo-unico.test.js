import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PRODUCTS } from '../catalog-logic.js';
import { renderProductDetailMarkup } from '../public/product-detail.js';
import { renderFavoritesMarkup } from '../public/favorites.js';
import { renderFrameConfiguratorMarkup } from '../public/frame-configurator.js';
import { renderCartPageMarkup, renderPaymentPageMarkup } from '../public/payment-ui.js';
import { INITIAL_FRAME_SELECTION } from '../public/frame-logic.js';

const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');

const cart = [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 1 }];
const headings = (html) => [...html.matchAll(/<h([1-6])[^>]*>([^<]*)<\/h\1>/g)].map((match) => ({ level: Number(match[1]), text: match[2].trim() }));

/** §REQ:TSTT-5KTDDD — un solo titolo principale per pagina, senza duplicati */
test('TSTT-5KTDDD: la pagina ha un solo h1 e le pagine non ripetono il titolo in un altro titolo', () => {
  assert.equal((indexHtml.match(/<h1\b/g) ?? []).length, 1, 'un solo h1 nella pagina');
  assert.match(indexHtml, /<h1 id="page-title"/);
  const pages = {
    'Il tuo carrello': renderCartPageMarkup(cart),
    'Pagamento': renderPaymentPageMarkup({ items: cart }),
    'Crea la tua cornice': renderFrameConfiguratorMarkup(INITIAL_FRAME_SELECTION),
    'Preferiti': renderFavoritesMarkup(PRODUCTS.slice(0, 2), {}),
    [PRODUCTS[3].name]: renderProductDetailMarkup(PRODUCTS[3])
  };
  for (const [title, markup] of Object.entries(pages)) {
    if (title !== PRODUCTS[3].name) {
      assert.ok(!headings(markup).some(({ level }) => level === 1), `${title}: nessun secondo h1 nella pagina`);
    }
    assert.equal(headings(markup).filter(({ text }) => text === title).length, title === PRODUCTS[3].name ? 1 : 0, `${title}: titolo ripetuto`);
    if (title === PRODUCTS[3].name) {
      assert.deepEqual(headings(markup), [{ level: 1, text: title }], 'la scheda porta il proprio unico h1, con il nome');
    } else {
      assert.ok(appJs.includes(`pageTitle.textContent = '${title}'`), `${title}: il titolo della pagina viene impostato una volta`);
    }
  }
  assert.match(renderPaymentPageMarkup({ items: [], stage: 'form' }), /aria-labelledby="page-title"/, 'la sezione prende il nome dal titolo della pagina');
});
