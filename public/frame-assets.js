// §REQ:PRSN-CRNC-TMM-050, §REQ:PRSN-CRNC-TMM-060 — le immagini reali dell'anteprima, con i loro dati, in un solo punto.
// Le immagini sono WebP con trasparenza (sfondo esterno e apertura centrale trasparenti), ricavate dai file sorgente.
//
// width, height : dimensioni in pixel del file
// slice         : spessori (alto, destra, basso, sinistra) in pixel, misurati sul file: i quattro valori di border-image-slice
// opening       : riquadro che contiene tutta l'apertura, ricavato una volta dal canale alpha del file: distanza (alto, destra,
//                 basso, sinistra) in pixel del punto più esterno di ogni lato, anche se l'apertura è obliqua. Il passe-partout lo
//                 copre più un margine (MAT_MARGIN in frame-preview.js) e la foto arriva fin qui: l'eccedenza resta sotto la cornice
// share         : spessore medio del bordo come frazione del lato corto dell'anteprima (per fit "nine-slice")
// fit           : "nine-slice" = border-image a nove settori (angoli intatti, lati allungati)
export const FRAME_ASSETS_PATH = '/images/configuratore/';

export const MAX_FRAME_ASSET_BYTES = 200 * 1024;

export const FRAME_ASSETS = {
  profile: {
    classico: {
      src: `${FRAME_ASSETS_PATH}profilo-classico.webp`,
      width: 676, height: 1000,
      slice: [65, 67, 68, 69],
      opening: [65, 66, 68, 66],
      share: 0.075,
      fit: 'nine-slice'
    },
    contemporaneo: {
      src: `${FRAME_ASSETS_PATH}profilo-contemporaneo.webp`,
      width: 642, height: 1000,
      slice: [44, 45, 44, 45],
      opening: [44, 45, 44, 44],
      share: 0.05,
      fit: 'nine-slice'
    }
  },
  mat: {
    bianco: {
      src: `${FRAME_ASSETS_PATH}passepartout-bianco.webp`,
      width: 667, height: 1000,
      slice: [132, 123, 160, 123],
      opening: [132, 123, 160, 123],
      share: 0.12,
      fit: 'nine-slice'
    },
    'rosso-carminio': {
      src: `${FRAME_ASSETS_PATH}passepartout-rosso-carminio.webp`,
      width: 646, height: 1000,
      slice: [120, 119, 121, 121],
      opening: [120, 119, 121, 121],
      share: 0.12,
      fit: 'nine-slice'
    },
    'verde-smeraldo': {
      src: `${FRAME_ASSETS_PATH}passepartout-verde-smeraldo.webp`,
      width: 727, height: 1000,
      slice: [150, 142, 149, 142],
      opening: [150, 142, 149, 142],
      share: 0.12,
      fit: 'nine-slice'
    }
  }
};

export const FRAME_PREVIEW_DISCLAIMER = 'Anteprima illustrativa: colori e materiali reali possono variare.';
