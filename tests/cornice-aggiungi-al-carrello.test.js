import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { renderFrameConfiguratorMarkup } from '../public/frame-configurator.js';
import { INITIAL_FRAME_SELECTION } from '../public/frame-logic.js';
import { hasTranslation, translateText } from '../public/language.js';

const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return css.slice(start, css.indexOf('}', start));
};

/** §REQ:CRRL-7NPEW3 — il pulsante del configuratore dice "Aggiungi al carrello" e poi "Aggiunto al carrello", anche tradotto */
test('CRRL-7NPEW3: il pulsante della cornice dice "Aggiungi al carrello" e dopo "Aggiunto al carrello"', () => {
  const markup = renderFrameConfiguratorMarkup(INITIAL_FRAME_SELECTION);
  assert.match(markup, /<button class="add-button frame-add-button"[^>]*>\s*Aggiungi al carrello\s*<\/button>/);
  assert.doesNotMatch(markup, />\s*Aggiungi\s*</, 'niente più "Aggiungi" da solo');
  const state = appJs.slice(appJs.indexOf("const addFrameButton = productList.querySelector('.frame-add-button');"));
  assert.match(state.slice(0, 700), /<span>Aggiunto al carrello<\/span>/);
  assert.match(state.slice(0, 700), /: 'Aggiungi al carrello';/);
  // il testo lungo sta dentro il pulsante: niente larghezza fissa di 112px
  const button = rule('.frame-add-button');
  assert.match(button, /width: auto/);
  assert.match(button, /flex: 0 0 auto/);
  assert.match(button, /white-space: nowrap/);
});

/** §REQ:CRRL-7NPEW3 */
test('CRRL-7NPEW3: i due testi del pulsante sono tradotti in inglese e in spagnolo', () => {
  assert.equal(translateText('Aggiungi al carrello', 'eng'), 'Add to cart');
  assert.equal(translateText('Aggiunto al carrello', 'eng'), 'Added to cart');
  assert.equal(translateText('Aggiungi al carrello', 'esp'), 'Añadir al carrito');
  assert.equal(translateText('Aggiunto al carrello', 'esp'), 'Añadido al carrito');
  for (const text of ['Aggiungi al carrello', 'Aggiunto al carrello']) {
    assert.ok(hasTranslation(text));
    assert.equal(translateText(text, 'ita'), text, 'in italiano resta com\'è');
  }
});
