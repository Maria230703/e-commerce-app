import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';

import { FRAME_OPTIONS, INITIAL_FRAME_SELECTION } from '../public/frame-logic.js';
import { FRAME_ASSETS, FRAME_PREVIEW_DISCLAIMER, MAX_FRAME_ASSET_BYTES } from '../public/frame-assets.js';
import { getFramePreviewLayout, MAT_MARGIN, renderFramePreviewMarkup } from '../public/frame-preview.js';
import { renderFrameConfiguratorMarkup } from '../public/frame-configurator.js';
import { hasTranslation, translateText } from '../public/language.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const css = read('public/styles.css');
const selection = (overrides = {}) => ({ ...INITIAL_FRAME_SELECTION, ...overrides });
const photo = { url: 'blob:mare', name: 'mare.jpg' };
const allAssets = () => Object.entries(FRAME_ASSETS).flatMap(([group, items]) => Object.entries(items).map(([value, asset]) => ({ group, value, asset })));

function webpInfo(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
  const kind = buffer.toString('ascii', 12, 16);
  if (kind === 'VP8X') {
    return { alpha: (buffer[20] & 0x10) !== 0, width: 1 + buffer.readUIntLE(24, 3), height: 1 + buffer.readUIntLE(27, 3) };
  }
  if (kind === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return { alpha: ((bits >>> 28) & 1) === 1, width: 1 + (bits & 0x3fff), height: 1 + ((bits >>> 14) & 0x3fff) };
  }
  return { alpha: false, width: 0, height: 0 };
}

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — ogni opzione ha la sua immagine */
test('PRSN-CRNC-TMM-050/060: ogni profilo e ogni passe-partout (tranne Nessuno) ha un\'immagine associata, e nessuna in più', () => {
  assert.deepEqual(Object.keys(FRAME_ASSETS.profile).sort(), FRAME_OPTIONS.profile.map(({ value }) => value).sort());
  assert.deepEqual(
    Object.keys(FRAME_ASSETS.mat).sort(),
    FRAME_OPTIONS.mat.filter(({ value }) => value !== 'nessuno').map(({ value }) => value).sort()
  );
  assert.equal(FRAME_ASSETS.mat.nessuno, undefined, 'Nessuno non ha livello');
  const expected = {
    'profile/classico': 'profilo-classico.webp',
    'profile/contemporaneo': 'profilo-contemporaneo.webp',
    'mat/bianco': 'passepartout-bianco.webp',
    'mat/rosso-carminio': 'passepartout-rosso-carminio.webp',
    'mat/verde-smeraldo': 'passepartout-verde-smeraldo.webp'
  };
  for (const { group, value, asset } of allAssets()) {
    assert.equal(asset.src, `/images/configuratore/${expected[`${group}/${value}`]}`);
  }
});

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — i file esistono, sono WebP con trasparenza e pesano al massimo 200 KB */
test('PRSN-CRNC-TMM-050/060: i file esistono, sono WebP con trasparenza, al massimo 1000 px e 200 KB', () => {
  assert.equal(MAX_FRAME_ASSET_BYTES, 200 * 1024);
  for (const { group, value, asset } of allAssets()) {
    const path = `public${asset.src}`;
    assert.ok(existsSync(new URL(path, root)), `${group}/${value}: ${path} esiste`);
    const buffer = readFileSync(new URL(path, root));
    assert.ok(statSync(new URL(path, root)).size <= MAX_FRAME_ASSET_BYTES, `${path} pesa ${buffer.length} byte`);
    const info = webpInfo(buffer);
    assert.equal(info.alpha, true, `${path}: trasparenza`);
    assert.equal(info.width, asset.width, `${path}: larghezza dichiarata`);
    assert.equal(info.height, asset.height, `${path}: altezza dichiarata`);
    assert.ok(Math.max(info.width, info.height) <= 1000, `${path}: lato lungo`);
  }
});

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — valori di slice validi */
test('PRSN-CRNC-TMM-050/060: gli spessori (slice) e le aperture sono quattro numeri interi positivi che stanno nell\'immagine', () => {
  for (const { group, value, asset } of allAssets()) {
    for (const field of ['slice', 'opening']) {
      const [top, right, bottom, left] = asset[field];
      assert.equal(asset[field].length, 4, `${group}/${value}.${field}`);
      assert.ok(asset[field].every((n) => Number.isInteger(n) && n > 0), `${group}/${value}.${field}: interi positivi`);
      assert.ok(left + right < asset.width && top + bottom < asset.height, `${group}/${value}.${field}: lascia un'apertura`);
    }
    assert.ok(Number.isFinite(asset.share) && asset.share > 0 && asset.share < 0.4, `${group}/${value}.share`);
    assert.equal(asset.fit, 'nine-slice', `${group}/${value}.fit`);
  }
  assert.equal(FRAME_ASSETS.profile.contemporaneo.fit, 'nine-slice', 'il Contemporaneo è rettangolare: si adatta con i nove settori');
  assert.equal(FRAME_ASSETS.profile.classico.fit, 'nine-slice');
  assert.ok(FRAME_ASSETS.profile.contemporaneo.share < FRAME_ASSETS.profile.classico.share, 'il Contemporaneo è più sottile del Classico');
});

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — impilatura, border-image a nove settori, spessore sul lato corto */
test('PRSN-CRNC-TMM-060: dal basso la foto, poi il passe-partout, poi la cornice; con Nessuno il livello del passe-partout manca', () => {
  const markup = renderFramePreviewMarkup(selection(), photo);
  const order = ['class="frame-photo"', 'frame-layer-mat', 'frame-layer-frame'].map((token) => markup.indexOf(token));
  assert.ok(order.every((index) => index >= 0), 'tre livelli presenti');
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'ordine nel markup foto → passe-partout → cornice');
  assert.match(css, /\.frame-photo \{[^}]*z-index: 1/);
  assert.match(css, /\.frame-layer-mat \{[^}]*z-index: 2/);
  assert.match(css, /\.frame-layer-frame \{[^}]*z-index: 3/);
  const none = renderFramePreviewMarkup(selection({ mat: 'nessuno' }), photo);
  assert.doesNotMatch(none, /frame-layer-mat/);
  assert.doesNotMatch(none, /class="frame-mat"/);
  assert.match(none, /frame-layer-frame/);
  assert.match(none, /class="frame-photo"/);
  for (const mat of ['bianco', 'rosso-carminio', 'verde-smeraldo']) {
    assert.match(renderFramePreviewMarkup(selection({ mat }), photo), new RegExp(`passepartout-${mat}\\.webp`));
  }
});

test('PRSN-CRNC-TMM-050: il Classico usa border-image a nove settori con gli spessori misurati; lo spessore segue il lato corto (cqmin)', () => {
  const markup = renderFramePreviewMarkup(selection(), null);
  const { slice, share } = FRAME_ASSETS.profile.classico;
  assert.match(markup, new RegExp(`--layer-slice: ${slice.join(' ')}`));
  assert.match(css, /\.frame-layer-frame\[data-fit="nine-slice"\] \{[^}]*border-image-source: var\(--layer-src\)/);
  assert.match(css, /border-image-slice: var\(--layer-slice\)/);
  assert.match(css, /border-image-width: var\(--layer-width\)/);
  assert.match(css, /container-type: size/, 'l\'anteprima è un contenitore: cqmin è il lato corto');
  const layout = getFramePreviewLayout(selection());
  const mean = slice.reduce((a, b) => a + b, 0) / 4;
  assert.deepEqual(layout.frame.widths, slice.map((n) => `${Math.round((n / mean) * share * 100 * 1000) / 1000}cqmin`));
  assert.ok(layout.frame.widths.every((width) => width.endsWith('cqmin')));
  assert.match(markup, /data-fit="nine-slice"/);
});

test('PRSN-CRNC-TMM-050: anche il Contemporaneo usa border-image a nove settori con i suoi spessori misurati', () => {
  const markup = renderFramePreviewMarkup(selection({ profile: 'contemporaneo' }), null);
  const { slice, src, width, height } = FRAME_ASSETS.profile.contemporaneo;
  assert.equal(src, '/images/configuratore/profilo-contemporaneo.webp');
  assert.match(markup, new RegExp(`--layer-slice: ${slice.join(' ')}`));
  assert.match(markup, /data-fit="nine-slice"/);
  assert.match(markup, new RegExp(`<img class="frame-probe" src="${src.replace(/\./g, '\\.')}" width="${width}" height="${height}" alt="" loading="lazy" decoding="async"`));
  assert.doesNotMatch(markup, /data-fit="whole"/);
});

/** §REQ:STMP-DLL-PRPR-FOTO-JUL-020 — la foto riempie l'apertura e va sotto il bordo interno */
test('STMP-DLL-PRPR-FOTO-JUL-020: la foto riempie l\'apertura (cover) ed è più grande dell\'apertura del passe-partout, per non lasciare fessure', () => {
  const markup = renderFramePreviewMarkup(selection(), photo);
  assert.match(markup, /<div class="frame-photo"><img src="blob:mare" alt="La tua foto nella cornice"><\/div>/);
  assert.match(css, /\.frame-photo img \{[^}]*object-fit: cover/);
  assert.match(renderFramePreviewMarkup(selection(), null), /<div class="frame-photo"><span>La tua foto<\/span><\/div>/, 'senza foto resta il segnaposto');
  for (const profile of ['classico', 'contemporaneo']) {
    for (const mat of ['nessuno', 'bianco']) {
      const layout = getFramePreviewLayout(selection({ profile, mat }));
      assert.equal(layout.photoInset.length, 4);
      layout.photoInset.forEach((inset) => assert.match(inset, /^calc\(.+ - \d+(\.\d+)?cqmin\)$/, 'sottrae una sovrapposizione'));
      if (mat !== 'nessuno') {
        layout.photoInset.forEach((inset, index) => assert.ok(inset.startsWith(`calc(${layout.frame.inset[index]} + ${layout.mat.widths[index]} - `), 'la foto parte dal bordo interno del passe-partout, non dal bordo della cornice'));
        layout.mat.inset.forEach((inset) => assert.match(inset, /^calc\(.+ - \d+(\.\d+)?cqmin\)$/, 'il passe-partout va sotto la cornice'));
      }
    }
  }
});

/** §REQ:PRSN-CRNC-TMM-050 — ripiego sul disegno */
test('PRSN-CRNC-TMM-050: se un\'immagine non si carica l\'anteprima torna al disegno, senza immagini rotte', () => {
  const markup = renderFramePreviewMarkup(selection(), null);
  assert.match(markup, /data-preview="images"/);
  assert.match(markup, /onerror="this\.closest\('\.frame-preview'\)\.dataset\.preview = 'drawing'"/);
  assert.match(markup, /class="frame-mat" style="--mat-color: #FBFAF7"/, 'il disegno resta nel markup');
  assert.match(markup, /--frame-color: #6B4A32/);
  assert.match(css, /\.frame-preview\[data-preview="drawing"\] \.frame-layers \{[^}]*display: none/);
  assert.match(css, /\.frame-probe \{[^}]*opacity: 0/);
  const contemporary = renderFramePreviewMarkup(selection({ profile: 'contemporaneo' }), null);
  assert.match(contemporary, /<img class="frame-probe" src="\/images\/configuratore\/profilo-contemporaneo\.webp"[^>]*onerror=/);
});

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — accessibilità */
test('PRSN-CRNC-TMM-050/060: l\'anteprima è role="img" con etichetta della scelta attuale; i livelli sono decorativi', () => {
  const label = (markup) => markup.match(/aria-label="(Anteprima cornice[^"]*)"/)[1];
  assert.equal(label(renderFramePreviewMarkup(selection(), null)), 'Anteprima cornice, profilo Classico, misura 13x18 cm, passe-partout Bianco, senza foto');
  assert.equal(label(renderFramePreviewMarkup(selection({ profile: 'contemporaneo', mat: 'nessuno', measure: '30x30' }), photo)), 'Anteprima cornice, profilo Contemporaneo, misura 30x30 cm, senza passe-partout, con la tua foto');
  assert.match(renderFramePreviewMarkup(selection(), null), /<div\s+class="frame-preview"\s+role="img"/);
  const markup = renderFramePreviewMarkup(selection(), photo);
  assert.match(markup, /<div class="frame-layers" aria-hidden="true">/);
  assert.match(markup, /<img class="frame-probe"[^>]*alt=""[^>]*loading="lazy"/);
  assert.equal((markup.match(/<img /g) ?? []).length, 1 + 2, 'foto + due sonde, nessun altro testo alternativo');
  assert.doesNotMatch(markup.replace(/alt="La tua foto nella cornice"/, ''), /alt="[^"]/);
  assert.match(markup, /--frame-ratio: 13 \/ 18/);
});

/** §REQ:PRSN-CRNC-TMM-050 — avviso, didascalia e pulsanti invariati */
test('PRSN-CRNC-TMM-050: sotto l\'anteprima c\'è l\'avviso illustrativo; didascalia e scelte restano com\'erano', () => {
  assert.equal(FRAME_PREVIEW_DISCLAIMER, 'Anteprima illustrativa: colori e materiali reali possono variare.');
  const markup = renderFrameConfiguratorMarkup(selection(), null);
  assert.match(markup, /<p class="frame-preview-note">Anteprima illustrativa: colori e materiali reali possono variare\.<\/p>/);
  assert.ok(markup.indexOf('frame-preview-note') > markup.indexOf('class="frame-preview"'));
  assert.ok(markup.indexOf('frame-preview-note') < markup.indexOf('class="frame-summary"'));
  assert.match(markup, /<p class="frame-summary" aria-live="polite">13x18 cm, Classico, passe-partout Bianco<\/p>/);
  for (const label of ['10x15', '13x18', '15x20', '30x30', '50x70', 'Classico', 'Contemporaneo', 'Nessuno', 'Bianco', 'Verde smeraldo', 'Rosso carminio']) {
    assert.match(markup, new RegExp(`>${label}</button>`));
  }
  assert.match(css, /\.frame-preview-note \{[^}]*font-size: 0\.8/);
});

/** §REQ:PRSN-CRNC-TMM-050 — traduzioni */
test('PRSN-CRNC-TMM-050: l\'avviso e le etichette dell\'anteprima sono tradotti in inglese e spagnolo', () => {
  assert.ok(hasTranslation(FRAME_PREVIEW_DISCLAIMER));
  assert.equal(translateText(FRAME_PREVIEW_DISCLAIMER, 'eng'), 'Illustrative preview: actual colors and materials may vary.');
  assert.equal(translateText(FRAME_PREVIEW_DISCLAIMER, 'esp'), 'Vista previa ilustrativa: los colores y materiales reales pueden variar.');
  for (const text of [
    'Anteprima cornice, profilo Classico, misura 13x18 cm, passe-partout Bianco, senza foto',
    'Anteprima cornice, profilo Contemporaneo, misura 30x30 cm, senza passe-partout, con la tua foto'
  ]) {
    assert.ok(hasTranslation(text), text);
    assert.notEqual(translateText(text, 'eng'), text);
    assert.notEqual(translateText(text, 'esp'), text);
  }
  assert.equal(translateText('Anteprima cornice, profilo Classico, misura 13x18 cm, senza passe-partout, con la tua foto', 'eng'), 'Frame preview, Classic profile, size 13x18 cm, without mat, with your photo');
});

/** Le cartelle dei file sorgente non vanno nel repository */
test('PRSN-CRNC-TMM-050: le cartelle dei file sorgente delle immagini sono ignorate da git', () => {
  const ignore = read('.gitignore');
  assert.match(ignore, /^assets-sorgente\/$/m);
  assert.match(ignore, /^codegen\/model\/asset-sorgente\/$/m);
});

/** §REQ:PRSN-CRNC-TMM-060 — nessun pixel di sfondo tra cornice e passe-partout: il passe-partout eccede l'apertura di almeno il 4% */
test('PRSN-CRNC-TMM-060: il passe-partout è più grande dell\'apertura di almeno il 4% del lato corto, per ogni profilo, passe-partout e misura', () => {
  assert.ok(MAT_MARGIN >= 4, 'margine di almeno il 4%');
  for (const profile of ['classico', 'contemporaneo']) {
    for (const mat of ['bianco', 'rosso-carminio', 'verde-smeraldo']) {
      for (const { value: measure } of FRAME_OPTIONS.measure) {
        const layout = getFramePreviewLayout(selection({ profile, mat, measure }));
        // la finestra del passe-partout resta dov'era: quanto si vede è `widths`, il livello ne disegna MAT_MARGIN in più verso fuori
        layout.mat.layerWidths.forEach((width, i) => assert.equal(width, `calc(${layout.mat.widths[i]} + ${MAT_MARGIN}cqmin)`));
        layout.mat.inset.forEach((inset, i) => assert.equal(inset, `calc(${layout.frame.inset[i]} - ${MAT_MARGIN}cqmin)`, 'il livello parte 4% più fuori dell\'apertura'));
        const markup = renderFramePreviewMarkup(selection({ profile, mat, measure }), photo);
        assert.ok(markup.includes(`--layer-width: ${layout.mat.layerWidths.join(' ')}`), 'il livello disegna la larghezza maggiorata');
      }
    }
  }
  // con "Nessuno" la foto riempie l'apertura e passa sotto la cornice dello stesso margine
  for (const profile of ['classico', 'contemporaneo']) {
    const layout = getFramePreviewLayout(selection({ profile, mat: 'nessuno' }));
    layout.photoInset.forEach((inset, i) => assert.equal(inset, `calc(${layout.frame.inset[i]} - ${MAT_MARGIN}cqmin)`));
  }
  // il margine non esce dalla cornice: è meno dello spessore più sottile del bordo, in cqmin
  for (const profile of ['classico', 'contemporaneo']) {
    const thinnest = Math.min(...getFramePreviewLayout(selection({ profile })).frame.widths.map((w) => parseFloat(w)));
    assert.ok(MAT_MARGIN < thinnest, `${profile}: il margine resta nascosto sotto la cornice`);
  }
});

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — il riquadro dell'apertura è il punto più esterno di ogni lato */
test('PRSN-CRNC-TMM-060: il riquadro dell\'apertura (opening) non supera mai lo spessore mediano (slice): è il punto più esterno di ogni lato', () => {
  for (const { group, value, asset } of allAssets()) {
    asset.opening.forEach((outermost, i) => assert.ok(outermost <= asset.slice[i], `${group}/${value} lato ${i}: ${outermost} <= ${asset.slice[i]}`));
  }
});
