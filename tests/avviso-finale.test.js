import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { hasTranslation, translateText } from '../public/language.js';

const indexHtml = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');

const NOTICE = 'Il sito è stato realizzato a scopo formativo e di creazione di un portfolio personale. Ogni articolo è stato creato tramite generazione di immagini con Gemini. Nessun acquisto reale può essere effettuato.';
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return css.slice(start, css.indexOf('}', start));
};
const block = (selector) => css.slice(css.indexOf(`${selector} {`), css.indexOf('}', css.indexOf(`${selector} {`)));
const variables = (selector) => Object.fromEntries([...block(selector).matchAll(/(--[\w-]+): ([^;]+);/g)].map((match) => [match[1], match[2].trim()]));
const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** §REQ:TSTT-4AK6BP — la frase, esatta, in fondo alla pagina iniziale */
test('TSTT-4AK6BP: in fondo alla pagina c\'è la frase sullo scopo formativo, esattamente com\'è stata scritta', () => {
  const footer = indexHtml.match(/<footer class="site-footer" id="site-footer">[\s\S]*?<p class="site-footer-text">([^<]*)<\/p>\s*<\/footer>/);
  assert.ok(footer, 'avviso assente');
  assert.equal(footer[1], NOTICE);
  assert.ok(indexHtml.indexOf('</main>') < indexHtml.indexOf('id="site-footer"'), 'in fondo, dopo tutto il contenuto');
  assert.ok(indexHtml.indexOf('id="site-footer"') < indexHtml.indexOf('<script type="module"'), 'ultimo elemento visibile della pagina');
  assert.equal((indexHtml.match(/<footer\b/g) ?? []).length, 1);
});

/** §REQ:TSTT-4AK6BP — solo nella pagina iniziale */
test('TSTT-4AK6BP: la frase compare solo nella pagina iniziale (il piè di pagina, con il collegamento ai resi, c\'è ovunque)', () => {
  assert.match(rule('.site-footer-text'), /display: none/);
  assert.match(rule('body.landing-page .site-footer-text'), /display: block/);
  assert.match(rule('.site-footer'), /display: block/);
});

/** §REQ:TSTT-4AK6BP — stesso font del sito, leggibile in chiaro e in scuro */
test('TSTT-4AK6BP: l\'avviso usa lo stesso font del sito e si legge in modalità giorno e notte', () => {
  const footerCss = css.slice(css.indexOf('.site-footer {'), css.indexOf('}', css.indexOf('.site-footer-text {')) + 1);
  assert.doesNotMatch(footerCss, /font-family/, 'nessun font proprio: eredita --font-base dal sito');
  assert.match(rule('.site-footer-text'), /font-weight: 400/);
  assert.match(rule('.site-footer-text'), /color: var\(--muted\)/);
  assert.match(css, /--font-base: Cambria, Caladea, Georgia, serif;/);
  const light = variables(':root');
  const dark = { ...light, ...variables('html[data-theme="dark"]') };
  for (const [name, scope] of [['giorno', light], ['notte', dark]]) {
    assert.ok(contrast(scope['--muted'], scope['--bg']) >= 4.5, `${name}: testo troppo poco contrastato sullo sfondo`);
  }
});

/** §REQ:TSTT-4AK6BP — tradotta in tutte le lingue */
test('TSTT-4AK6BP: la frase è tradotta per intero in inglese e in spagnolo', () => {
  assert.ok(hasTranslation(NOTICE));
  assert.equal(translateText(NOTICE, 'ita'), NOTICE);
  const eng = translateText(NOTICE, 'eng');
  const esp = translateText(NOTICE, 'esp');
  assert.equal(eng, 'This site was created for educational purposes and to build a personal portfolio. Every item was created through image generation with Gemini. No real purchases can be made.');
  assert.equal(esp, 'Este sitio se ha creado con fines formativos y para construir un portafolio personal. Cada artículo se ha creado mediante generación de imágenes con Gemini. No se puede realizar ninguna compra real.');
  for (const text of [eng, esp]) {
    assert.ok(text.includes('Gemini'));
    assert.ok(!/formativo e di creazione|acquisto reale|Ogni articolo/.test(text), 'nessun pezzo rimasto in italiano');
  }
});
