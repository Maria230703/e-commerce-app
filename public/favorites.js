import { formatCurrency } from '../catalog-logic.js';
import { renderAddToCartButton } from './cart-ui.js';

export const FAVORITES_STORAGE_KEY = 'e-commerce-favorites';
export const EMPTY_FAVORITES_MESSAGE =
  'Tocca il cuore sugli oggetti che ti piacciono: li ritrovi tutti qui.';

/** Rilegge i preferiti salvati dopo un ricaricamento. §REQ:PRFR-BSO-080 */
export function readFavoriteIds(storage, products) {
  const storedValue = storage.getItem(FAVORITES_STORAGE_KEY);

  if (storedValue === null) {
    return [];
  }

  const favoriteIds = JSON.parse(storedValue);

  if (!Array.isArray(favoriteIds)) {
    throw new TypeError('I preferiti salvati devono essere un elenco di ID.');
  }

  const productIds = new Set(products.map(({ id }) => id));
  return [...new Set(favoriteIds.filter((id) => productIds.has(id)))];
}

/** Aggiunge o toglie un articolo dai preferiti. §REQ:PRFR-BSO-010, §REQ:PRFR-BSO-020, §REQ:PRFR-BSO-030 */
export function toggleFavoriteId(favoriteIds, productId) {
  return favoriteIds.includes(productId)
    ? favoriteIds.filter((id) => id !== productId)
    : [...favoriteIds, productId];
}

/** Cuore attivo nero pece senza spunta. §REQ:PRFR-BSO-010, §REQ:PRFR-BSO-020, §REQ:PRFR-BSO-030 */
export function renderFavoriteButtonMarkup(product, isFavorite) {
  const action = isFavorite ? 'Rimuovi' : 'Aggiungi';
  const status = isFavorite ? 'dai' : 'ai';

  return `
    <button
      class="favorite-button ${isFavorite ? 'is-favorite' : ''}"
      type="button"
      data-favorite-product-id="${product.id}"
      aria-label="${action} ${product.name} ${status} preferiti"
      aria-pressed="${isFavorite}"
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        focusable="false"
        ${isFavorite ? 'style="fill: #000000 !important; stroke: #000000 !important;"' : ''}
      >
        <path
          d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"
          ${isFavorite ? 'style="fill: #000000 !important; stroke: #000000 !important;"' : ''}
        ></path>
      </svg>
    </button>
  `;
}

/** Elenco dei preferiti con immagine, nome e prezzo; messaggio se vuoto. §REQ:PRFR-BSO-040, §REQ:PRFR-BSO-050, §REQ:PRFR-BSO-070 */
/**
 * Elenco dei preferiti. §REQ:PRFR-BSO-040, §REQ:PRFR-E-CRRL-365ZZ2 — ogni articolo ha il pulsante Aggiungi/Aggiunto
 * delle card del catalogo, accanto (non dentro) al pulsante che apre la scheda.
 * §REQ:PRFR-E-CRRL-9ME85P — sotto "Aggiungi" c'è "Rimuovi", che toglie l'articolo dai preferiti.
 */
export function renderFavoritesMarkup(products, productImages = {}, isInCart = () => false) {
  if (!products.length) {
    return `<p class="empty-favorites">${EMPTY_FAVORITES_MESSAGE}</p>`;
  }

  return products.map((product) => `
    <div class="favorite-row">
      <button
        class="favorite-item"
        type="button"
        data-product-id="${product.id}"
        aria-label="Apri la scheda di ${product.name}"
      >
        ${productImages[product.id]?.[0]
          ? `<img class="favorite-item-image" src="${encodeURI(productImages[product.id][0])}" alt="">`
          : ''}
        <span class="favorite-item-details">
          <span class="favorite-item-name">${product.name}</span>
          <span class="price">${formatCurrency(product.price)}</span>
        </span>
      </button>
      <div class="favorite-actions">
        ${renderAddToCartButton(product, isInCart(product.id))}
        <button
          class="favorite-remove-button"
          type="button"
          data-remove-favorite-id="${product.id}"
          aria-label="Rimuovi ${product.name} dai preferiti"
        >Rimuovi</button>
      </div>
    </div>
  `).join('');
}

/** §REQ:PRFR-E-CRRL-2YUAWD, §REQ:PRFR-E-CRRL-78PN9H — "Aggiungi tutti al carrello" compare solo se manca qualcosa */
export function renderFavoritesToolbarMarkup(missingCount) {
  return missingCount > 0
    ? '<button id="add-all-button" class="add-all-button" type="button">Aggiungi tutti al carrello</button>'
    : '';
}
