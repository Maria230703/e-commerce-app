import { PRODUCTS } from '../catalog-logic.js';
import { choosePillPlacement, createSceneState, sceneReducer } from './look-scene-logic.js';

// §REQ:CMPR-IL-LOOK-JMT-010, §REQ:CMPR-IL-LOOK-JMT-030, §REQ:CMPR-IL-LOOK-JMT-050 — scena "Angolo soggiorno" (una sola):
// 4 punti; toccando un punto compare il nome dell'articolo, e il nome porta alla scheda. I nomi vengono dai dati degli articoli.
const SCENE_SPOTS = [
  { id: 6, position: 'frame' },
  { id: 4, position: 'vase' },
  { id: 1, position: 'lamp' },
  { id: 3, position: 'plant' }
];

export const LOOK_SCENE_PRODUCTS = SCENE_SPOTS.map((spot) => ({
  ...spot,
  name: PRODUCTS.find((product) => product.id === spot.id).name
}));

export function renderLookScene() {
  const hotspots = LOOK_SCENE_PRODUCTS.map(
    ({ id, name, position }) => `
      <button
        class="look-hotspot look-hotspot-${position}"
        type="button"
        data-product-id="${id}"
        aria-label="Mostra ${name}"
        aria-expanded="false"
        aria-controls="look-pill-${id}"
      >+</button>
      <button id="look-pill-${id}" class="look-pill" type="button" data-product-id="${id}" aria-label="Apri la scheda di ${name}" hidden><span class="look-pill-name">${name}</span><span class="look-pill-arrow" aria-hidden="true">›</span></button>
    `
  ).join('');

  return `
    <section class="look-scene" aria-labelledby="look-scene-title">
      <header class="look-scene-header">
        <h2 id="look-scene-title">Compra il look</h2>
        <span>Angolo soggiorno</span>
      </header>
      <div class="look-room">
        <img
          class="look-room-image"
          src="/images/Gemini_Generated_Image_agbiq5agbiq5agbi.jpg"
          alt="Soggiorno con cornice, vaso e lampada sopra un tavolo e portavaso in rattan"
        >
        ${hotspots}
      </div>
      <p class="look-scene-hint">Tocca i punti per scoprire gli oggetti della scena.</p>
    </section>
  `;
}

/**
 * Rende la scena interattiva in due passaggi: il punto mostra il nome, il nome apre la scheda.
 * Si chiude con un secondo tocco, con un altro punto, toccando fuori o con Esc (il focus torna sul punto).
 */
export function initLookScene({ container, onOpenProduct, doc = document }) {
  const room = container.querySelector('.look-room');
  const dots = [...container.querySelectorAll('.look-hotspot')];
  const pills = new Map([...container.querySelectorAll('.look-pill')].map((pill) => [Number(pill.dataset.productId), pill]));
  const dotsById = new Map(dots.map((dot) => [Number(dot.dataset.productId), dot]));
  let state = createSceneState();

  const rectOf = (element) => {
    const base = room.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    return { left: rect.left - base.left, top: rect.top - base.top, width: rect.width, height: rect.height };
  };

  function place() {
    const dot = dotsById.get(state.openId);
    const pill = pills.get(state.openId);
    const base = room.getBoundingClientRect();
    const placement = choosePillPlacement({
      dot: rectOf(dot),
      pill: { width: pill.offsetWidth, height: pill.offsetHeight },
      bounds: { left: 0, top: 0, width: base.width, height: base.height },
      others: dots.filter((other) => other !== dot).map(rectOf)
    });
    pill.style.left = `${placement.left}px`;
    pill.style.top = `${placement.top}px`;
  }

  function render() {
    for (const dot of dots) {
      const id = Number(dot.dataset.productId);
      const isOpen = state.openId === id;
      dot.setAttribute('aria-expanded', String(isOpen));
      dot.textContent = isOpen ? '×' : '+';
      pills.get(id).hidden = !isOpen;
    }
    if (state.openId !== null) {
      place();
    }
  }

  function dispatch(action) {
    const next = sceneReducer(state, action);
    state = next;
    render();
    if (next.focusId !== null) {
      dotsById.get(next.focusId).focus();
    }
  }

  dots.forEach((dot) => {
    dot.addEventListener('click', () => dispatch({ type: 'toggle', id: Number(dot.dataset.productId) }));
  });
  pills.forEach((pill) => {
    pill.addEventListener('click', () => {
      dispatch({ type: 'open-product' });
      onOpenProduct(Number(pill.dataset.productId));
    });
  });
  doc.addEventListener('click', (event) => {
    if (event.target.closest('.look-hotspot, .look-pill')) {
      return;
    }
    dispatch({ type: 'outside' });
  });
  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      dispatch({ type: 'escape' });
    }
  });
  window.addEventListener('resize', () => {
    if (state.openId !== null) {
      place();
    }
  });
}
