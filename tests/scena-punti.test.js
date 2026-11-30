import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { PRODUCTS } from '../catalog-logic.js';
import { LOOK_SCENE_PRODUCTS, renderLookScene } from '../public/look-scene.js';
import { choosePillPlacement, createSceneState, sceneReducer } from '../public/look-scene-logic.js';
import { hasTranslation, translateText } from '../public/language.js';

const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const sceneJs = readFileSync(new URL('../public/look-scene.js', import.meta.url), 'utf8');
const rule = (selector, source = css) => {
  const start = source.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return source.slice(start, source.indexOf('}', start));
};
const open = (state, id) => sceneReducer(state, { type: 'toggle', id });

/** §REQ:CMPR-IL-LOOK-JMT-030 — selezionare un punto mostra il nome; il nome porta alla scheda */
test('CMPR-030: selezionare un punto apre il suo nome senza aprire la scheda; aprire la scheda chiude il nome', () => {
  const closed = createSceneState();
  assert.deepEqual(closed, { openId: null, focusId: null });
  const selected = open(closed, 4);
  assert.equal(selected.openId, 4);
  assert.deepEqual(sceneReducer(selected, { type: 'open-product' }), { openId: null, focusId: null });
  assert.match(sceneJs, /pill\.addEventListener\('click', \(\) => \{\s*dispatch\(\{ type: 'open-product' \}\);\s*onOpenProduct\(Number\(pill\.dataset\.productId\)\);/);
  assert.match(appJs, /initLookScene\(\{ container: lookSceneContainer, onOpenProduct: openProduct \}\);/);
  // il solo passaggio del mouse non apre nulla: nessun gestore di mouseover/mouseenter/pointerenter
  assert.doesNotMatch(sceneJs, /mouseover|mouseenter|pointerenter|:hover/);
  assert.doesNotMatch(css.slice(css.indexOf('.look-pill {'), css.indexOf('.look-scene-hint {')), /:hover \{[^}]*display/);
});

/** §REQ:CMPR-IL-LOOK-7TS5TT — secondo tocco sullo stesso punto */
test('CMPR-7TS5TT: un secondo tocco sullo stesso punto chiude il nome', () => {
  const state = open(createSceneState(), 1);
  assert.deepEqual(open(state, 1), { openId: null, focusId: null });
});

/** §REQ:CMPR-IL-LOOK-39SA6H — un solo nome aperto alla volta */
test('CMPR-39SA6H: aprire un altro punto chiude il precedente: un solo nome aperto alla volta', () => {
  let state = createSceneState();
  const seen = [];
  for (const id of [6, 4, 1, 3, 3, 1]) {
    state = open(state, id);
    seen.push(state.openId);
  }
  assert.deepEqual(seen, [6, 4, 1, 3, null, 1]);
  assert.ok(seen.every((openId) => openId === null || LOOK_SCENE_PRODUCTS.some(({ id }) => id === openId)));
});

/** §REQ:CMPR-IL-LOOK-3HDWAJ — tocco fuori */
test('CMPR-3HDWAJ: toccare fuori dai punti chiude il nome, senza spostare il focus', () => {
  assert.deepEqual(sceneReducer(open(createSceneState(), 6), { type: 'outside' }), { openId: null, focusId: null });
  assert.match(sceneJs, /doc\.addEventListener\('click', \(event\) => \{\s*if \(event\.target\.closest\('\.look-hotspot, \.look-pill'\)\) \{\s*return;\s*\}\s*dispatch\(\{ type: 'outside' \}\);/);
});

/** §REQ:CMPR-IL-LOOK-43CDAP — Esc chiude e riporta il focus sul punto */
test('CMPR-43CDAP: Esc chiude il nome e il focus torna sul punto che era aperto', () => {
  const state = open(createSceneState(), 3);
  assert.deepEqual(sceneReducer(state, { type: 'escape' }), { openId: null, focusId: 3 });
  const idle = createSceneState();
  assert.equal(sceneReducer(idle, { type: 'escape' }), idle, 'senza nomi aperti Esc non fa nulla');
  assert.match(sceneJs, /event\.key === 'Escape'/);
  assert.match(sceneJs, /next\.focusId !== null[\s\S]{0,200}\.focus\(\)/);
});

const room = { left: 0, top: 0, width: 1000, height: 667 };
const dotAt = (x, y) => ({ left: x, top: y, width: 44, height: 44 });
const pill = { width: 150, height: 44 };
const overlaps = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
const placed = (result) => ({ left: result.left, top: result.top, width: pill.width, height: pill.height });
const inside = (rect) => rect.left >= 0 && rect.top >= 0 && rect.left + rect.width <= room.width && rect.top + rect.height <= room.height;

/** §REQ:CMPR-IL-LOOK-88BU4W — il nome compare dal lato con più spazio, senza uscire dall'immagine né coprire altri punti */
test('CMPR-88BU4W: il nome va dal lato con più spazio, senza uscire dall\'immagine e senza coprire altri punti', () => {
  const left = choosePillPlacement({ dot: dotAt(100, 300), pill, bounds: room, others: [] });
  assert.equal(left.side, 'right', 'punto a sinistra: più spazio a destra');
  const right = choosePillPlacement({ dot: dotAt(880, 300), pill, bounds: room, others: [] });
  assert.equal(right.side, 'left', 'punto a destra: più spazio a sinistra');
  assert.ok(inside(placed(left)) && inside(placed(right)));

  // quando i due lati sono entrambi liberi, vince quello con più spazio
  const wideLeft = choosePillPlacement({ dot: dotAt(500, 300), pill, bounds: room, others: [] });
  assert.equal(wideLeft.side, 'left', 'a 500px dal bordo sinistro e 456px dal destro: più spazio a sinistra');
  const wideRight = choosePillPlacement({ dot: dotAt(400, 300), pill, bounds: room, others: [] });
  assert.equal(wideRight.side, 'right', 'a 400px dal bordo sinistro e 556px dal destro: più spazio a destra');

  // un punto vicino sul lato con più spazio: si usa l'altro lato
  const neighbour = dotAt(640, 280);
  const blocked = choosePillPlacement({ dot: dotAt(500, 280), pill, bounds: room, others: [neighbour] });
  assert.equal(blocked.side, 'left');
  assert.ok(!overlaps(placed(blocked), neighbour));

  // con punti da entrambi i lati si scende sotto il punto
  const both = choosePillPlacement({ dot: dotAt(500, 280), pill, bounds: room, others: [dotAt(640, 280), dotAt(340, 280)] });
  assert.equal(both.side, 'below');
  assert.ok(inside(placed(both)) && !overlaps(placed(both), dotAt(640, 280)) && !overlaps(placed(both), dotAt(340, 280)));

  // nessuno spazio: il risultato resta comunque dentro l'immagine
  const cramped = choosePillPlacement({ dot: dotAt(10, 10), pill: { width: 990, height: 44 }, bounds: room, others: [] });
  assert.ok(inside({ left: cramped.left, top: cramped.top, width: 990, height: 44 }));
});

/** §REQ:CMPR-IL-LOOK-88BU4W — stile della pillola: colori della palette, ombra, 150 ms, riduci movimento */
test('CMPR-88BU4W: la pillola è panna con bordo e testo della palette, ombra leggera, 150 ms e niente animazione con riduci movimento', () => {
  const pillRule = rule('.look-pill');
  assert.match(pillRule, /position: absolute/);
  assert.match(pillRule, /min-height: 44px/);
  assert.match(pillRule, /border: 1px solid var\(--cream-border\)/);
  assert.match(pillRule, /background: var\(--cream\)/);
  assert.match(pillRule, /color: var\(--ink\)/);
  assert.match(pillRule, /font-weight: 700/);
  assert.match(pillRule, /border-radius: 999px/);
  assert.match(pillRule, /box-shadow: 0 2px 8px rgba\(0, 0, 0, 0\.3\)/, 'ombra per leggersi su parti chiare e scure');
  assert.match(pillRule, /animation: look-pill-in 150ms ease-out/);
  assert.match(css, /@keyframes look-pill-in \{\s*from \{ opacity: 0; \}\s*to \{ opacity: 1; \}\s*\}/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^@]*\.look-pill \{\s*animation: none;/);
});

/** §REQ:CMPR-IL-LOOK-9PKF8V — punti accessibili, nomi dai dati, Tab dopo il punto aperto */
test('CMPR-9PKF8V: ogni punto è un pulsante "Mostra …" con aria-expanded e aria-controls; la pillola segue il punto nel DOM', () => {
  const markup = renderLookScene();
  assert.equal(LOOK_SCENE_PRODUCTS.length, 4);
  for (const spot of LOOK_SCENE_PRODUCTS) {
    const product = PRODUCTS.find((item) => item.id === spot.id);
    assert.equal(spot.name, product.name, 'il nome viene dai dati degli articoli');
    const dot = markup.match(new RegExp(`<button[^>]*class="look-hotspot [^"]*"[^>]*data-product-id="${spot.id}"[^>]*>\\+</button>`));
    assert.ok(dot, `punto di ${spot.name}`);
    assert.match(dot[0], new RegExp(`aria-label="Mostra ${spot.name}"`));
    assert.match(dot[0], /aria-expanded="false"/);
    assert.match(dot[0], new RegExp(`aria-controls="look-pill-${spot.id}"`));
    const pillMarkup = markup.match(new RegExp(`<button id="look-pill-${spot.id}" class="look-pill"[^>]*hidden>[\\s\\S]*?</button>`));
    assert.ok(pillMarkup, `pillola di ${spot.name}`);
    assert.match(pillMarkup[0], new RegExp(`aria-label="Apri la scheda di ${spot.name}"`));
    assert.match(pillMarkup[0], new RegExp(`<span class="look-pill-name">${spot.name}</span>\\s*<span class="look-pill-arrow" aria-hidden="true">›</span>`));
    assert.ok(markup.indexOf(dot[0]) < markup.indexOf(pillMarkup[0]) && markup.indexOf(pillMarkup[0]) - (markup.indexOf(dot[0]) + dot[0].length) < 20, 'con Tab, dopo il punto viene subito la pillola');
  }
  // i nomi non sono scritti a mano nella scena
  for (const product of PRODUCTS) {
    assert.ok(!sceneJs.includes(`'${product.name}'`), `${product.name} non va scritto a mano in look-scene.js`);
  }
  assert.match(sceneJs, /dot\.setAttribute\('aria-expanded', String\(isOpen\)\);\s*dot\.textContent = isOpen \? '×' : '\+';/, 'lo stato aperto si legge dal simbolo ×');
  assert.match(markup, /<p class="look-scene-hint">Tocca i punti per scoprire gli oggetti della scena\.<\/p>/);
});

/** §REQ:CMPR-IL-LOOK-9PKF8V — traduzioni */
test('CMPR-9PKF8V: le etichette dei punti sono tradotte; i nomi degli articoli restano uguali', () => {
  assert.ok(hasTranslation('Mostra Lampada Lume'));
  assert.equal(translateText('Mostra Lampada Lume', 'eng'), 'Show Lampada Lume');
  assert.equal(translateText('Mostra Vaso Duna', 'esp'), 'Mostrar Vaso Duna');
  assert.equal(translateText('Apri la scheda di Vaso Duna', 'eng'), 'Open the product page of Vaso Duna');
  assert.equal(translateText('Cornice Atelier', 'eng'), 'Cornice Atelier');
});

/** §REQ:CMPR-IL-LOOK-JMT-010 — la scena resta una sola, con la stessa immagine */
test('CMPR-010: la scena resta una sola, con l\'immagine e le quattro posizioni di prima', () => {
  const markup = renderLookScene();
  assert.equal((markup.match(/class="look-scene"/g) ?? []).length, 1);
  assert.equal((markup.match(/<img/g) ?? []).length, 1);
  assert.match(markup, /src="\/images\/Gemini_Generated_Image_agbiq5agbiq5agbi\.jpg"/);
  assert.deepEqual(LOOK_SCENE_PRODUCTS.map(({ id, position }) => [id, position]), [[6, 'frame'], [4, 'vase'], [1, 'lamp'], [3, 'plant']]);
  for (const [position, left, top] of [['frame', 48, 24], ['vase', 63, 42], ['lamp', 75, 42], ['plant', 27, 68]]) {
    assert.match(rule(`.look-hotspot-${position}`), new RegExp(`left: ${left}%;\\s*top: ${top}%;`));
  }
});
