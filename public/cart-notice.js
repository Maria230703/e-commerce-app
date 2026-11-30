// §REQ:CRRL-RGH-E-QNTT-KWT-100 — dopo ogni aggiunta, per 3 secondi compare vicino al carrello "Aggiunto al carrello"
// con il collegamento "Vedi carrello"; l'area aria-live lo annuncia a chi usa uno screen reader.

export const CART_NOTICE_DURATION_MS = 3000;
export const CART_NOTICE_MESSAGE = 'Aggiunto al carrello';

/**
 * @param {{element: {hidden: boolean}, liveRegion: {textContent: string}, textElement?: {textContent: string}|null,
 *   message?: string, durationMs?: number, onHide?: Function|null, schedule?: Function, cancel?: Function}} parts
 * Con `textElement` il testo mostrato segue il messaggio; `show(testo)` mostra un testo diverso da quello di partenza.
 * §REQ:PRFR-E-CRRL-5VKDD4 (5 secondi con "Annulla"), §REQ:PRFR-E-CRRL-2YUAWD ("N articoli aggiunti al carrello")
 */
export function createCartNotice({
  element, liveRegion, textElement = null, message = CART_NOTICE_MESSAGE, durationMs = CART_NOTICE_DURATION_MS,
  onHide = null, schedule = setTimeout, cancel = clearTimeout
}) {
  let timer = null;

  function hide() {
    if (timer !== null) {
      cancel(timer);
      timer = null;
    }
    element.hidden = true;
    liveRegion.textContent = '';
    onHide?.();
  }

  function show(text = message) {
    if (timer !== null) {
      cancel(timer);
    }
    element.hidden = false;
    if (textElement) {
      textElement.textContent = text;
    }
    liveRegion.textContent = text;
    timer = schedule(hide, durationMs);
  }

  return { show, hide };
}
