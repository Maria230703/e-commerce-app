// §REQ:RESI-E-RCSS-4AZRKU — regole dei resi (simulati), condivise da browser e server.

export const RETURN_WINDOW_DAYS = 14;
export const RETURN_PREFILL_KEY = 'e-commerce-return-prefill';

export const CUSTOM_FRAME_MESSAGE = 'Le cornici personalizzate non possono essere rese perché realizzate su misura (art. 59 del Codice del consumo).';

export const RETURN_REASONS = ['Non corrisponde a ciò che mi aspettavo', 'Difettoso o danneggiato', 'Ho cambiato idea', 'Altro'];
export const RETURN_NOTE_MAX = 300;

export const RETURN_ERRORS = {
  notFound: 'Non troviamo un ordine con questi dati.',
  noItems: 'Seleziona almeno un articolo.',
  noReason: 'Scegli un motivo.',
  expired: 'Il termine di 14 giorni per il reso è scaduto.',
  unpaid: 'Questo ordine non risulta ancora pagato: non è possibile richiedere un reso.',
  noteTooLong: 'La nota può avere al massimo 300 caratteri.',
  invalid: 'Richiesta di reso non valida.'
};

export const NOT_RETURNABLE_FRAME_REASON = 'Cornice personalizzata: non rendibile';
export const ALREADY_RETURNED_REASON = 'Già reso';

const UNPAID_STATUS = 'In attesa di pagamento';
const DAY_MS = 24 * 60 * 60 * 1000;

// ---- Ordine, email e termine ------------------------------------------------------------------

/** §REQ:SRVR-NGZ-ORDN-E-RESI-7XTUR7 — l'email si confronta senza maiuscole né spazi */
export function normalizeEmail(value) {
  return String(value ?? '').replace(/\s+/g, '').toLowerCase();
}

export function emailsMatch(candidate, stored) {
  const wanted = normalizeEmail(candidate);
  return wanted !== '' && wanted === normalizeEmail(stored);
}

/** §REQ:SRVR-NGZ-ORDN-E-RESI-6QV4E2 — 14 giorni dalla data dell'ordine, estremi compresi; `now` è un parametro */
export function isWithinReturnWindow(order, now) {
  const created = new Date(order.createdAt).getTime();
  if (Number.isNaN(created)) {
    return false;
  }
  return now.getTime() <= created + RETURN_WINDOW_DAYS * DAY_MS;
}

/** §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW — un ordine in attesa di pagamento non si rende (anche oltre il termine) */
export function checkReturnEligibility({ order, now }) {
  if (order.status === UNPAID_STATUS) {
    return { ok: false, error: RETURN_ERRORS.unpaid };
  }
  if (!isWithinReturnWindow(order, now)) {
    return { ok: false, error: RETURN_ERRORS.expired };
  }
  return { ok: true };
}

// ---- Righe ------------------------------------------------------------------------------------

const toCents = (euros) => Math.round(euros * 100);

function returnedQuantities(order) {
  const totals = new Map();
  for (const request of order.returns ?? []) {
    for (const line of request.lines ?? []) {
      totals.set(line.id, (totals.get(line.id) ?? 0) + line.quantity);
    }
  }
  return totals;
}

/**
 * §REQ:SRVR-NGZ-ORDN-E-RESI-968VR3, §REQ:SRVR-NGZ-ORDN-E-RESI-9Y7VH8
 * Le righe dell'ordine con quantità acquistata, già resa e residua. Gli articoli del catalogo sono rendibili fino al
 * residuo; le cornici personalizzate (id testuale) mai; una riga resa per intero risulta "Già reso".
 */
export function getOrderReturnLines(order) {
  const returned = returnedQuantities(order);
  return order.items.map((item) => {
    const isCatalogItem = typeof item.id === 'number';
    const alreadyReturned = returned.get(item.id) ?? 0;
    const residual = isCatalogItem ? Math.max(0, item.quantity - alreadyReturned) : 0;
    return {
      id: item.id,
      name: item.name,
      priceCents: toCents(item.price),
      purchased: item.quantity,
      returned: alreadyReturned,
      residual,
      returnable: residual > 0,
      reason: !isCatalogItem ? NOT_RETURNABLE_FRAME_REASON : residual === 0 ? ALREADY_RETURNED_REASON : null
    };
  });
}

// ---- Verifica della richiesta ------------------------------------------------------------------

/**
 * §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW — tutte le verifiche, ripetute dal server. Restituisce gli errori come
 * { field, message } (campi: order, items, reason, note); lista vuota = richiesta valida.
 */
export function validateReturnRequest({ order, selections, reason, note = '', now }) {
  const eligibility = checkReturnEligibility({ order, now });
  if (!eligibility.ok) {
    return [{ field: 'order', message: eligibility.error }];
  }

  const errors = [];
  const lines = getOrderReturnLines(order);
  const picked = Array.isArray(selections) ? selections : [];

  if (picked.length === 0) {
    errors.push({ field: 'items', message: RETURN_ERRORS.noItems });
  } else {
    const seen = new Set();
    const invalid = picked.some((selection) => {
      const line = lines.find(({ id }) => id === selection?.id);
      const duplicate = seen.has(selection?.id);
      seen.add(selection?.id);
      return !line || duplicate || !line.returnable || !Number.isInteger(selection.quantity)
        || selection.quantity < 1 || selection.quantity > line.residual;
    });
    if (invalid) {
      errors.push({ field: 'items', message: RETURN_ERRORS.invalid });
    }
  }

  if (!RETURN_REASONS.includes(reason)) {
    errors.push({ field: 'reason', message: RETURN_ERRORS.noReason });
  }
  if (typeof note !== 'string' || note.length > RETURN_NOTE_MAX) {
    errors.push({ field: 'note', message: RETURN_ERRORS.noteTooLong });
  }
  return errors;
}

// ---- Rimborso e stato --------------------------------------------------------------------------

/**
 * §REQ:SRVR-NGZ-ORDN-E-RESI-8KEDKK — rimborso stimato, tutto in centesimi interi:
 * prezzi pagati per gli articoli resi, meno la quota di sconto coupon in proporzione al loro valore; la spedizione
 * pagata si rimborsa (una volta sola) solo quando, con questo reso, tutte le righe dell'ordine sono rese per intero.
 */
export function calculateRefundCents({ order, selections }) {
  const lines = getOrderReturnLines(order);
  const requested = new Map(selections.map(({ id, quantity }) => [id, quantity]));
  const itemsCents = lines.reduce((sum, line) => sum + line.priceCents * (requested.get(line.id) ?? 0), 0);
  const subtotalCents = order.subtotalCents ?? 0;
  const discountShareCents = subtotalCents > 0 ? Math.round((order.discountCents ?? 0) * itemsCents / subtotalCents) : 0;

  const everythingReturned = lines.every((line) => line.returned + (requested.get(line.id) ?? 0) >= line.purchased);
  const alreadyRefundedShipping = (order.returns ?? []).reduce((sum, request) => sum + (request.shippingRefundCents ?? 0), 0);
  const shippingCents = everythingReturned ? Math.max(0, (order.shippingCents ?? 0) - alreadyRefundedShipping) : 0;

  return { itemsCents, discountShareCents, shippingCents, refundCents: itemsCents - discountShareCents + shippingCents };
}

/** §REQ:SRVR-NGZ-ORDN-E-RESI-3GB9Q7 — "Reso richiesto" se tutte le righe rendibili sono richieste per intero */
export function getOrderStatusAfterReturn({ order, selections }) {
  const requested = new Map(selections.map(({ id, quantity }) => [id, quantity]));
  const allReturnableRequested = getOrderReturnLines(order)
    .filter((line) => typeof line.id === 'number')
    .every((line) => line.returned + (requested.get(line.id) ?? 0) >= line.purchased);
  return allReturnableRequested ? 'Reso richiesto' : 'Reso parziale richiesto';
}

// ---- Codice ------------------------------------------------------------------------------------

/** §REQ:SRVR-NGZ-ORDN-E-RESI-9JB59N — RES-AAAAMMGG-NNN: data del giorno e primo progressivo libero di tre cifre */
export function generateReturnCode({ now, existingCodes }) {
  const prefix = `RES-${now.toISOString().slice(0, 10).replaceAll('-', '')}-`;
  const used = new Set(existingCodes);
  let sequence = 1;
  while (used.has(`${prefix}${String(sequence).padStart(3, '0')}`)) {
    sequence += 1;
  }
  return `${prefix}${String(sequence).padStart(3, '0')}`;
}
