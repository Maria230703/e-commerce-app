// §REQ:CMPR-IL-LOOK-JMT-030, §REQ:CMPR-IL-LOOK-7TS5TT, §REQ:CMPR-IL-LOOK-39SA6H, §REQ:CMPR-IL-LOOK-3HDWAJ,
// §REQ:CMPR-IL-LOOK-43CDAP, §REQ:CMPR-IL-LOOK-88BU4W — punti della scena "Angolo soggiorno": stato e posizione del nome.

/** Nessun nome aperto; `focusId` è il punto a cui rimettere il focus dopo una chiusura con Esc. */
export function createSceneState() {
  return { openId: null, focusId: null };
}

/**
 * Un solo nome aperto alla volta.
 * - toggle: tocca un punto (apre il suo nome e chiude l'altro; un secondo tocco sullo stesso punto lo chiude)
 * - outside: tocco fuori dai punti → chiude
 * - escape: chiude e riporta il focus sul punto che era aperto
 * - open-product: si è passati alla scheda → chiude
 */
export function sceneReducer(state, action) {
  switch (action.type) {
    case 'toggle':
      return { openId: state.openId === action.id ? null : action.id, focusId: null };
    case 'outside':
    case 'open-product':
      return { openId: null, focusId: null };
    case 'escape':
      return state.openId === null ? state : { openId: null, focusId: state.openId };
    default:
      return state;
  }
}

const overlaps = (a, b) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
const isInside = (rect, bounds) => rect.left >= bounds.left && rect.top >= bounds.top
  && rect.left + rect.width <= bounds.left + bounds.width && rect.top + rect.height <= bounds.top + bounds.height;

/**
 * Dove mostrare il nome (misure in pixel, tutte nello stesso sistema): dal lato del punto con più spazio; se lì
 * esce dall'immagine o copre un altro punto, dall'altro lato, poi sotto, poi sopra. Se non c'è posto, il più vicino
 * possibile restando nell'immagine.
 */
export function choosePillPlacement({ dot, pill, bounds, others = [], gap = 8 }) {
  const centeredTop = dot.top + (dot.height - pill.height) / 2;
  const centeredLeft = dot.left + (dot.width - pill.width) / 2;
  const positions = {
    right: { left: dot.left + dot.width + gap, top: centeredTop },
    left: { left: dot.left - gap - pill.width, top: centeredTop },
    below: { left: centeredLeft, top: dot.top + dot.height + gap },
    above: { left: centeredLeft, top: dot.top - gap - pill.height }
  };
  const rightSpace = bounds.left + bounds.width - (dot.left + dot.width);
  const leftSpace = dot.left - bounds.left;
  const order = rightSpace >= leftSpace ? ['right', 'left', 'below', 'above'] : ['left', 'right', 'below', 'above'];

  for (const side of order) {
    const rect = { ...positions[side], width: pill.width, height: pill.height };
    if (isInside(rect, bounds) && !others.some((other) => overlaps(rect, other))) {
      return { side, left: rect.left, top: rect.top };
    }
  }

  const first = positions[order[0]];
  return {
    side: order[0],
    left: Math.max(bounds.left, Math.min(first.left, bounds.left + bounds.width - pill.width)),
    top: Math.max(bounds.top, Math.min(first.top, bounds.top + bounds.height - pill.height))
  };
}
