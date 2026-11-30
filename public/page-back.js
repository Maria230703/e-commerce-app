// §REQ:TSTT-9WNNH7 — un solo pulsante di ritorno per pagina, sopra il titolo, con la destinazione nel testo.

export const BACK_TO_CATALOG = { label: 'Torna al catalogo', href: '/scopri' };
export const BACK_TO_FAVORITES = { label: 'Torna ai preferiti', href: '/preferiti' };
export const BACK_TO_CART = { label: 'Torna al carrello', href: '/carrello' };

/**
 * Dove porta il pulsante di ritorno della pagina. `action: 'close-product'` chiude la scheda restando nella
 * stessa pagina (così il catalogo mantiene filtro e ricerca); senza azione è un normale collegamento.
 * @returns {{label: string, href: string, action?: string} | null} null: la pagina non ha pulsante di ritorno
 */
export function getPageBack({ page, hasSelectedProduct = false, productSource = 'catalog', paymentStage = 'form', returnStep = 'lookup' }) {
  if (hasSelectedProduct && (page === 'catalog' || page === 'favorites')) {
    const destination = productSource === 'favorites' ? BACK_TO_FAVORITES : BACK_TO_CATALOG;
    return { ...destination, action: 'close-product' };
  }

  switch (page) {
    case 'favorites':
    case 'frame':
    case 'returns':
    case 'cart':
      return BACK_TO_CATALOG;
    case 'return-form':
      return returnStep === 'confirmation' ? null : BACK_TO_CATALOG;
    case 'payment':
      return paymentStage === 'confirmation' ? BACK_TO_CATALOG : BACK_TO_CART;
    default:
      return null;
  }
}
