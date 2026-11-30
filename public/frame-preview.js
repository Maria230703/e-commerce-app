// §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060, §REQ:STMP-DLL-PRPR-FOTO-JUL-020, §REQ:STMP-DLL-PRPR-FOTO-JUL-010 —
// l'anteprima con le immagini reali: foto in basso, passe-partout, cornice in alto; il disegno resta come ripiego.
import { FRAME_OPTIONS } from './frame-logic.js';
import { FRAME_ASSETS } from './frame-assets.js';

// Di quanto il passe-partout entra sotto la cornice e la foto sotto il passe-partout (in cqmin: 1% del lato corto)
const FRAME_OVERLAP = 0.8;
const PHOTO_OVERLAP = 0.8;

const round = (value) => Math.round(value * 1000) / 1000;
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

/** Spessori dei quattro lati in cqmin: proporzionali agli spessori misurati, calcolati sul lato corto dell'anteprima. */
function widthsOnShortSide(asset) {
  const average = mean(asset.slice);
  return asset.slice.map((pixels) => `${round((pixels / average) * asset.share * 100)}cqmin`);
}

/** Distanza dell'apertura dal bordo dell'anteprima, per lato (alto, destra, basso, sinistra). */
function frameInset(asset) {
  if (asset.fit === 'whole') {
    const [top, right, bottom, left] = asset.opening;
    return [`${round((top / asset.height) * 100)}cqh`, `${round((right / asset.width) * 100)}cqw`,
      `${round((bottom / asset.height) * 100)}cqh`, `${round((left / asset.width) * 100)}cqw`];
  }
  return widthsOnShortSide(asset);
}

/** Dove va ogni livello, in lunghezze CSS: tutto deriva dai dati in frame-assets.js. */
export function getFramePreviewLayout(selection) {
  const frameAsset = FRAME_ASSETS.profile[selection.profile];
  const matAsset = FRAME_ASSETS.mat[selection.mat] ?? null;
  const frame = { asset: frameAsset, inset: frameInset(frameAsset) };
  if (frameAsset.fit === 'nine-slice') {
    frame.widths = widthsOnShortSide(frameAsset);
  }

  if (!matAsset) {
    return {
      frame,
      mat: null,
      photoInset: frame.inset.map((inset) => `calc(${inset} - ${PHOTO_OVERLAP}cqmin)`)
    };
  }

  const widths = widthsOnShortSide(matAsset);
  return {
    frame,
    mat: { asset: matAsset, widths, inset: frame.inset.map((inset) => `calc(${inset} - ${FRAME_OVERLAP}cqmin)`) },
    photoInset: frame.inset.map((inset, index) => `calc(${inset} + ${widths[index]} - ${round(FRAME_OVERLAP + PHOTO_OVERLAP)}cqmin)`)
  };
}

const FALLBACK = `onerror="this.closest('.frame-preview').dataset.preview = 'drawing'"`;

function renderNineSliceLayer(kind, asset, widths, inset) {
  const style = [`--layer-src: url('${asset.src}')`, `--layer-slice: ${asset.slice.join(' ')}`, `--layer-width: ${widths.join(' ')}`,
    ...(inset ? [`--layer-inset: ${inset.join(' ')}`] : [])].join('; ');
  return `<div class="frame-layer frame-layer-${kind}" data-fit="nine-slice" style="${style}"></div>
        <img class="frame-probe" src="${asset.src}" width="${asset.width}" height="${asset.height}" alt="" loading="lazy" decoding="async" ${FALLBACK}>`;
}

function renderFrameLayer(layout) {
  const { asset, widths } = layout.frame;
  if (asset.fit === 'whole') {
    return `<img class="frame-layer frame-layer-frame" data-fit="whole" src="${asset.src}" width="${asset.width}" height="${asset.height}" alt="" loading="lazy" decoding="async" ${FALLBACK}>`;
  }
  return renderNineSliceLayer('frame', asset, widths);
}

/** §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — etichetta dell'anteprima: profilo, passe-partout, misura, con o senza foto */
export function describeFramePreview(selection, photo) {
  const measure = FRAME_OPTIONS.measure.find(({ value }) => value === selection.measure);
  const profile = FRAME_OPTIONS.profile.find(({ value }) => value === selection.profile);
  const mat = FRAME_OPTIONS.mat.find(({ value }) => value === selection.mat);
  return `Anteprima cornice, profilo ${profile.label}, misura ${measure.label} cm${mat.color ? `, passe-partout ${mat.label}` : ', senza passe-partout'}, ${photo ? 'con la tua foto' : 'senza foto'}`;
}

export function renderFramePreviewMarkup(selection, photo = null) {
  const measure = FRAME_OPTIONS.measure.find(({ value }) => value === selection.measure);
  const profile = FRAME_OPTIONS.profile.find(({ value }) => value === selection.profile);
  const mat = FRAME_OPTIONS.mat.find(({ value }) => value === selection.mat);
  const layout = getFramePreviewLayout(selection);

  const photoMarkup = photo
    ? `<div class="frame-photo"><img src="${escapeHtml(photo.url)}" alt="La tua foto nella cornice"></div>`
    : '<div class="frame-photo"><span>La tua foto</span></div>';
  // il disegno di prima: ripiego se un'immagine non si carica
  const drawing = mat.color
    ? `<div class="frame-mat" style="--mat-color: ${mat.color}">${photoMarkup}</div>`
    : photoMarkup;
  const matLayer = layout.mat
    ? `${renderNineSliceLayer('mat', layout.mat.asset, layout.mat.widths, layout.mat.inset)}\n        `
    : '';
  const variables = [
    '--frame-color: #6B4A32',
    `--frame-border-width: ${profile.borderWidth}px`,
    `--frame-ratio: ${measure.width} / ${measure.height}`,
    `--photo-inset: ${layout.photoInset.join(' ')}`
  ].join('; ');

  return `<div
            class="frame-preview"
            role="img"
            aria-label="${describeFramePreview(selection, photo)}"
            data-preview="images"
            style="${variables}"
          >${drawing}<div class="frame-layers" aria-hidden="true">
        ${matLayer}${renderFrameLayer(layout)}
      </div></div>`;
}
