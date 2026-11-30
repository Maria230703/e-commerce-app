import { addProductToCart } from './cart-logic.js';

// §REQ:PRFR-E-CRRL-5VKDD4, §REQ:PRFR-E-CRRL-9CN2TP, §REQ:PRFR-E-CRRL-2WMCS3, §REQ:PRFR-E-CRRL-4JQ6CN, §REQ:PRFR-E-CRRL-2YUAWD
// Passaggi tra carrello e preferiti. Funzioni pure: restituiscono il nuovo stato, senza toccare quello di partenza.

/**
 * "Salva nei preferiti": toglie la riga dal carrello e aggiunge l'articolo ai preferiti.
 * Niente da fare (null) per le cornici personalizzate, per un articolo non nel carrello o già nei preferiti.
 * `undo` ricorda la riga com'era (quantità inclusa) e dove stava, per "Annulla".
 */
export function moveCartItemToFavorites({ cart, favoriteIds, productId }) {
  if (typeof productId !== 'number') {
    return null;
  }
  const index = cart.findIndex((item) => item.id === productId);
  if (index < 0 || favoriteIds.includes(productId)) {
    return null;
  }

  return {
    cart: cart.filter((_, position) => position !== index),
    favoriteIds: [...favoriteIds, productId],
    undo: { item: { ...cart[index] }, index }
  };
}

/** "Annulla": la riga torna dov'era con la quantità di prima e l'articolo esce dai preferiti aggiunti dall'azione. */
export function undoMoveToFavorites({ cart, favoriteIds, undo }) {
  const restored = [...cart];
  if (!restored.some((item) => item.id === undo.item.id)) {
    restored.splice(Math.min(undo.index, restored.length), 0, { ...undo.item });
  }
  return { cart: restored, favoriteIds: favoriteIds.filter((id) => id !== undo.item.id) };
}

/** I preferiti che non sono ancora nel carrello. */
export function getFavoritesMissingFromCart({ cart, favoriteProducts }) {
  return favoriteProducts.filter((product) => !cart.some((item) => item.id === product.id));
}

/** "Aggiungi tutti al carrello": aggiunge solo gli articoli mancanti, uno ciascuno. */
export function addAllFavoritesToCart({ cart, favoriteProducts }) {
  const missing = getFavoritesMissingFromCart({ cart, favoriteProducts });
  return {
    cart: missing.reduce((current, product) => addProductToCart(current, product), cart),
    addedCount: missing.length
  };
}

export function formatAddedCountMessage(count) {
  return count === 1 ? '1 articolo aggiunto al carrello' : `${count} articoli aggiunti al carrello`;
}
