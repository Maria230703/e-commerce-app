// §REQ:TSTT-5BGBBG — la ricerca della testata funziona anche dalle pagine interne: Invio porta al catalogo con i risultati.

/** Indirizzo del catalogo con la ricerca; senza testo porta al catalogo intero. */
export function buildCatalogSearchUrl(query) {
  const text = String(query ?? '').trim();
  return text ? `/scopri?q=${encodeURIComponent(text)}` : '/scopri';
}

/** La ricerca scritta nell'indirizzo (la parte che segue il "?"), o niente. */
export function readSearchQuery(queryString) {
  return new URLSearchParams(queryString).get('q') ?? '';
}
