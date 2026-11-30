import { ORDERS_FILE, readOrders, withOrdersLock, writeOrders } from './orders.js';
import {
  RETURN_ERRORS,
  calculateRefundCents,
  checkReturnEligibility,
  emailsMatch,
  generateReturnCode,
  getOrderReturnLines,
  getOrderStatusAfterReturn,
  validateReturnRequest
} from './public/returns-logic.js';

// §REQ:SRVR-NGZ-ORDN-E-RESI-7XTUR7, §REQ:SRVR-NGZ-ORDN-E-RESI-2XU4Y9, §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW
// Resi simulati: nessuna email, nessun rimborso e nessuna spedizione reali.

export class ReturnNotFoundError extends Error {
  constructor() {
    super(RETURN_ERRORS.notFound);
  }
}

export class ReturnInputError extends Error {
  constructor(errors) {
    super(errors[0].message);
    this.errors = errors;
  }
}

const normalizeOrderNumber = (value) => String(value ?? '').replace(/\s+/g, '').toUpperCase();

/** L'ordine con quel numero ed email (senza maiuscole né spazi); un errore solo per tutti i casi di mancata corrispondenza. */
function findOrder(orders, input) {
  if (typeof input?.orderNumber !== 'string' || typeof input?.email !== 'string') {
    return null;
  }
  const order = orders.find((candidate) => normalizeOrderNumber(candidate.number) === normalizeOrderNumber(input.orderNumber));
  return order && emailsMatch(input.email, order.address?.email) ? order : null;
}

/** Ciò che serve al modulo, senza indirizzo, telefono, nome o email. */
function buildView(order, now) {
  const alreadyRefundedShipping = (order.returns ?? []).reduce((sum, request) => sum + (request.shippingRefundCents ?? 0), 0);
  return {
    number: order.number,
    status: order.status,
    createdAt: order.createdAt,
    eligibility: checkReturnEligibility({ order, now }),
    lines: getOrderReturnLines(order),
    refundContext: {
      subtotalCents: order.subtotalCents ?? 0,
      discountCents: order.discountCents ?? 0,
      shippingCents: order.shippingCents ?? 0,
      shippingRefundedCents: alreadyRefundedShipping
    }
  };
}

export async function findOrderForReturn(input, { filePath = ORDERS_FILE, now = new Date() } = {}) {
  const order = findOrder(await readOrders(filePath), input);
  if (!order) {
    throw new ReturnNotFoundError();
  }
  return buildView(order, now);
}

/** §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW — tutte le verifiche si ripetono qui: il browser non è l'unica barriera. */
export function createReturn(input, { filePath = ORDERS_FILE, now = new Date() } = {}) {
  return withOrdersLock(async () => {
    const orders = await readOrders(filePath);
    const order = findOrder(orders, input);
    if (!order) {
      throw new ReturnNotFoundError();
    }

    const selections = Array.isArray(input.items) ? input.items.map((item) => ({ id: item?.id, quantity: item?.quantity })) : [];
    const note = typeof input.note === 'string' ? input.note.trim() : (input.note ?? '');
    const errors = validateReturnRequest({ order, selections, reason: input.reason, note, now });
    if (errors.length > 0) {
      throw new ReturnInputError(errors);
    }

    const lines = getOrderReturnLines(order);
    const refund = calculateRefundCents({ order, selections });
    const request = {
      code: generateReturnCode({ now, existingCodes: orders.flatMap((candidate) => (candidate.returns ?? []).map(({ code }) => code)) }),
      createdAt: now.toISOString(),
      lines: selections.map(({ id, quantity }) => {
        const line = lines.find((candidate) => candidate.id === id);
        return { id, name: line.name, quantity, priceCents: line.priceCents };
      }),
      reason: input.reason,
      note,
      refundCents: refund.refundCents,
      shippingRefundCents: refund.shippingCents,
      status: 'Richiesto'
    };
    const orderStatus = getOrderStatusAfterReturn({ order, selections });
    order.returns = [...(order.returns ?? []), request];
    order.status = orderStatus;
    await writeOrders(filePath, orders);

    return { ...request, orderStatus };
  });
}
