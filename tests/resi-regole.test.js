import test from 'node:test';
import assert from 'node:assert/strict';

import {
  RETURN_NOTE_MAX,
  RETURN_REASONS,
  calculateRefundCents,
  checkReturnEligibility,
  emailsMatch,
  generateReturnCode,
  getOrderReturnLines,
  getOrderStatusAfterReturn,
  isWithinReturnWindow,
  normalizeEmail,
  validateReturnRequest
} from '../public/returns-logic.js';

const DAY = 24 * 60 * 60 * 1000;
const CREATED = '2026-11-01T10:00:00.000Z';
const at = (offsetMs) => new Date(new Date(CREATED).getTime() + offsetMs);
const FRAME_ID = 'frame:13x18|classico|bianco';
const makeOrder = (overrides = {}) => ({
  number: 'ORD-20261101-AAAA1111',
  status: 'Confermato',
  paymentMethod: 'card',
  items: [
    { id: 4, name: 'Vaso Duna', price: 34, quantity: 3 },
    { id: 1, name: 'Lampada Lume', price: 89, quantity: 1 },
    { id: FRAME_ID, name: 'Cornice su misura', price: 30.9, quantity: 1 }
  ],
  subtotalCents: 22190,
  discountCents: 0,
  shippingCents: 0,
  address: { email: 'Maria@Example.com' },
  createdAt: CREATED,
  ...overrides
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-7XTUR7 — email senza distinzione di maiuscole e spazi */
test('SRVR-7XTUR7: l\'email si confronta senza maiuscole e spazi', () => {
  assert.equal(normalizeEmail('  Maria@Example.COM '), 'maria@example.com');
  assert.equal(normalizeEmail('maria @ example.com'), 'maria@example.com');
  assert.ok(emailsMatch('MARIA@EXAMPLE.COM', 'maria@example.com'));
  assert.ok(emailsMatch(' maria@example.com ', 'Maria@Example.com'));
  assert.ok(!emailsMatch('altra@example.com', 'maria@example.com'));
  assert.ok(!emailsMatch('', 'maria@example.com'));
  assert.ok(!emailsMatch(undefined, 'maria@example.com'));
  assert.ok(!emailsMatch('maria@example.com', ''), 'una email vuota non corrisponde mai');
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-6QV4E2 — 14 giorni dalla data dell'ordine, data corrente passata come parametro */
test('SRVR-6QV4E2: il reso è possibile fino a 14 giorni dall\'ordine, estremi compresi, poi scade', () => {
  assert.ok(isWithinReturnWindow({ createdAt: CREATED }, at(0)), 'il giorno dell\'ordine');
  assert.ok(isWithinReturnWindow({ createdAt: CREATED }, at(13 * DAY)));
  assert.ok(isWithinReturnWindow({ createdAt: CREATED }, at(14 * DAY)), 'al giorno 14 esatto è ancora valido');
  assert.ok(!isWithinReturnWindow({ createdAt: CREATED }, at(14 * DAY + 1)), 'un millisecondo dopo è scaduto');
  assert.ok(!isWithinReturnWindow({ createdAt: CREATED }, at(30 * DAY)));
  assert.ok(!isWithinReturnWindow({ createdAt: 'non-una-data' }, at(0)), 'data illeggibile: niente reso');
  assert.deepEqual(checkReturnEligibility({ order: makeOrder(), now: at(14 * DAY) }), { ok: true });
  assert.deepEqual(checkReturnEligibility({ order: makeOrder(), now: at(15 * DAY) }), { ok: false, error: 'Il termine di 14 giorni per il reso è scaduto.' });
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW — ordine non ancora pagato */
test('SRVR-599GUW: un ordine con bonifico in attesa non si può rendere; ha la precedenza sul termine', () => {
  const unpaid = makeOrder({ status: 'In attesa di pagamento', paymentMethod: 'bank-transfer' });
  const expected = { ok: false, error: 'Questo ordine non risulta ancora pagato: non è possibile richiedere un reso.' };
  assert.deepEqual(checkReturnEligibility({ order: unpaid, now: at(DAY) }), expected);
  assert.deepEqual(checkReturnEligibility({ order: unpaid, now: at(40 * DAY) }), expected);
  for (const status of ['Confermato', 'Reso parziale richiesto']) {
    assert.deepEqual(checkReturnEligibility({ order: makeOrder({ status }), now: at(DAY) }), { ok: true });
  }
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-968VR3, §REQ:SRVR-NGZ-ORDN-E-RESI-9Y7VH8 — righe rendibili, non rendibili, residuo */
test('SRVR-968VR3/9Y7VH8: la cornice personalizzata non è rendibile; il residuo tiene conto dei resi già richiesti', () => {
  const fresh = getOrderReturnLines(makeOrder());
  assert.deepEqual(fresh.map(({ id, purchased, returned, residual, returnable, reason }) => ({ id, purchased, returned, residual, returnable, reason })), [
    { id: 4, purchased: 3, returned: 0, residual: 3, returnable: true, reason: null },
    { id: 1, purchased: 1, returned: 0, residual: 1, returnable: true, reason: null },
    { id: FRAME_ID, purchased: 1, returned: 0, residual: 0, returnable: false, reason: 'Cornice personalizzata: non rendibile' }
  ]);
  const returned = makeOrder({ returns: [
    { code: 'RES-20261105-001', lines: [{ id: 4, quantity: 2 }, { id: 1, quantity: 1 }] },
    { code: 'RES-20261106-001', lines: [{ id: 4, quantity: 0 }] }
  ] });
  const lines = getOrderReturnLines(returned);
  assert.deepEqual(lines.map(({ id, returned: r, residual, returnable, reason }) => [id, r, residual, returnable, reason]), [
    [4, 2, 1, true, null],
    [1, 1, 0, false, 'Già reso'],
    [FRAME_ID, 0, 0, false, 'Cornice personalizzata: non rendibile']
  ]);
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW, §REQ:SRVR-NGZ-ORDN-E-RESI-9Y7VH8 — la richiesta si verifica per intero */
test('SRVR-599GUW/9Y7VH8: la richiesta è verificata: articoli, quantità oltre il residuo, cornici, motivo e nota', () => {
  const order = makeOrder({ returns: [{ code: 'RES-20261105-001', lines: [{ id: 4, quantity: 2 }] }] });
  const valid = { order, selections: [{ id: 4, quantity: 1 }], reason: 'Ho cambiato idea', note: '', now: at(DAY) };
  assert.deepEqual(validateReturnRequest(valid), []);
  const messages = (changes) => validateReturnRequest({ ...valid, ...changes }).map(({ field, message }) => [field, message]);
  assert.deepEqual(messages({ selections: [] }), [['items', 'Seleziona almeno un articolo.']]);
  assert.deepEqual(messages({ reason: '' }), [['reason', 'Scegli un motivo.']]);
  assert.deepEqual(messages({ reason: 'Perché sì' }), [['reason', 'Scegli un motivo.']]);
  assert.deepEqual(messages({ selections: [{ id: 4, quantity: 2 }] }), [['items', 'Richiesta di reso non valida.']], 'oltre la quantità residua di 1');
  assert.deepEqual(messages({ selections: [{ id: FRAME_ID, quantity: 1 }] }), [['items', 'Richiesta di reso non valida.']], 'cornice personalizzata');
  assert.deepEqual(messages({ selections: [{ id: 999, quantity: 1 }] }), [['items', 'Richiesta di reso non valida.']], 'articolo che non è nell\'ordine');
  for (const quantity of [0, -1, 1.5, '1', null]) {
    assert.deepEqual(messages({ selections: [{ id: 4, quantity }] }), [['items', 'Richiesta di reso non valida.']], `quantità ${quantity}`);
  }
  assert.deepEqual(messages({ selections: [{ id: 4, quantity: 1 }, { id: 4, quantity: 1 }] }), [['items', 'Richiesta di reso non valida.']], 'la stessa riga due volte');
  assert.equal(RETURN_NOTE_MAX, 300);
  assert.deepEqual(messages({ note: 'x'.repeat(300) }), []);
  assert.deepEqual(messages({ note: 'x'.repeat(301) }), [['note', 'La nota può avere al massimo 300 caratteri.']]);
  assert.deepEqual(messages({ selections: [], reason: '' }), [['items', 'Seleziona almeno un articolo.'], ['reason', 'Scegli un motivo.']]);
  assert.deepEqual(messages({ now: at(20 * DAY) }), [['order', 'Il termine di 14 giorni per il reso è scaduto.']], 'termine scaduto: solo questo errore');
  assert.deepEqual(RETURN_REASONS, ['Non corrisponde a ciò che mi aspettavo', 'Difettoso o danneggiato', 'Ho cambiato idea', 'Altro']);
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-8KEDKK — rimborso stimato, in centesimi */
test('SRVR-8KEDKK: il rimborso è la somma dei prezzi resi, meno la quota di coupon in proporzione; la spedizione solo se tutto è reso', () => {
  const noCoupon = makeOrder({ items: [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 3 }, { id: 1, name: 'Lampada Lume', price: 89, quantity: 1 }], subtotalCents: 19100, shippingCents: 0 });
  assert.equal(calculateRefundCents({ order: noCoupon, selections: [{ id: 4, quantity: 2 }] }).refundCents, 6800);

  // coupon del 10%: 19100 di subtotale, sconto 1910, spedizione 490 (sotto soglia non succede, ma il calcolo non lo presume)
  const coupon = makeOrder({ items: [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 3 }, { id: 1, name: 'Lampada Lume', price: 89, quantity: 1 }], subtotalCents: 19100, discountCents: 1910, shippingCents: 490, totalCents: 17680 });
  const partial = calculateRefundCents({ order: coupon, selections: [{ id: 1, quantity: 1 }] });
  assert.equal(partial.itemsCents, 8900);
  assert.equal(partial.discountShareCents, Math.round(1910 * 8900 / 19100), 'quota di sconto in proporzione al valore reso');
  assert.equal(partial.shippingCents, 0, 'non tutto è reso: la spedizione non si rimborsa');
  assert.equal(partial.discountShareCents, 890);
  assert.equal(partial.refundCents, 8900 - 890);
  assert.equal(partial.refundCents, 8010);

  const all = calculateRefundCents({ order: coupon, selections: [{ id: 4, quantity: 3 }, { id: 1, quantity: 1 }] });
  assert.equal(all.itemsCents, 19100);
  assert.equal(all.discountShareCents, 1910);
  assert.equal(all.shippingCents, 490, 'tutte le righe rese: la spedizione pagata si rimborsa');
  assert.equal(all.refundCents, 19100 - 1910 + 490);
  assert.equal(all.refundCents, 17680, 'rimborso pieno = totale pagato');

  // un reso precedente: la quota già rimborsata non si ripete e la spedizione si rimborsa una volta sola
  const earlier = { ...coupon, returns: [{ code: 'RES-20261105-001', lines: [{ id: 4, quantity: 3 }], shippingRefundCents: 0 }] };
  const last = calculateRefundCents({ order: earlier, selections: [{ id: 1, quantity: 1 }] });
  assert.equal(last.shippingCents, 490, 'questo reso completa l\'ordine');
  const already = { ...coupon, returns: [{ code: 'RES-1', lines: [{ id: 4, quantity: 3 }], shippingRefundCents: 490 }] };
  assert.equal(calculateRefundCents({ order: already, selections: [{ id: 1, quantity: 1 }] }).shippingCents, 0, 'spedizione già rimborsata');

  // con una cornice personalizzata, che non si rende, "tutte le righe" non si raggiunge mai
  const withFrame = makeOrder({ shippingCents: 490, subtotalCents: 22190, discountCents: 0 });
  const everythingElse = calculateRefundCents({ order: withFrame, selections: [{ id: 4, quantity: 3 }, { id: 1, quantity: 1 }] });
  assert.equal(everythingElse.shippingCents, 0);
  assert.equal(everythingElse.refundCents, 3400 * 3 + 8900 - 0);

  // niente numeri con virgola mobile: i prezzi in euro diventano centesimi interi
  const odd = makeOrder({ items: [{ id: 5, name: 'Candela', price: 22.1, quantity: 3 }], subtotalCents: 6630, discountCents: 663, shippingCents: 0 });
  const result = calculateRefundCents({ order: odd, selections: [{ id: 5, quantity: 1 }] });
  assert.equal(result.itemsCents, 2210);
  assert.ok(Number.isInteger(result.refundCents) && Number.isInteger(result.discountShareCents));
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-3GB9Q7 — stato dell'ordine */
test('SRVR-3GB9Q7: lo stato è "Reso richiesto" se tutte le righe rendibili sono richieste per intero, altrimenti "Reso parziale richiesto"', () => {
  const order = makeOrder();
  assert.equal(getOrderStatusAfterReturn({ order, selections: [{ id: 4, quantity: 3 }, { id: 1, quantity: 1 }] }), 'Reso richiesto', 'la cornice non conta: non è rendibile');
  assert.equal(getOrderStatusAfterReturn({ order, selections: [{ id: 4, quantity: 3 }] }), 'Reso parziale richiesto');
  assert.equal(getOrderStatusAfterReturn({ order, selections: [{ id: 4, quantity: 2 }, { id: 1, quantity: 1 }] }), 'Reso parziale richiesto');
  const second = makeOrder({ status: 'Reso parziale richiesto', returns: [{ code: 'RES-20261105-001', lines: [{ id: 4, quantity: 3 }] }] });
  assert.equal(getOrderStatusAfterReturn({ order: second, selections: [{ id: 1, quantity: 1 }] }), 'Reso richiesto', 'i resi si sommano');
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-9JB59N — codice del reso */
test('SRVR-9JB59N: il codice è RES-AAAAMMGG-NNN con la data del giorno e un progressivo di tre cifre, mai ripetuto', () => {
  const now = new Date('2026-12-03T23:59:59.000Z');
  assert.equal(generateReturnCode({ now, existingCodes: [] }), 'RES-20261203-001');
  assert.equal(generateReturnCode({ now, existingCodes: ['RES-20261203-001', 'RES-20261203-002'] }), 'RES-20261203-003');
  assert.equal(generateReturnCode({ now, existingCodes: ['RES-20261202-007', 'RES-20261204-001'] }), 'RES-20261203-001', 'ogni giorno riparte da 001');
  assert.equal(generateReturnCode({ now, existingCodes: ['RES-20261203-001', 'RES-20261203-003'] }), 'RES-20261203-002', 'il primo numero libero del giorno');
  assert.match(generateReturnCode({ now, existingCodes: [] }), /^RES-\d{8}-\d{3}$/);
  assert.equal(generateReturnCode({ now: new Date('2027-01-09T00:00:00.000Z'), existingCodes: [] }), 'RES-20270109-001');
  assert.equal(generateReturnCode({ now, existingCodes: Array.from({ length: 998 }, (_, i) => `RES-20261203-${String(i + 1).padStart(3, '0')}`) }), 'RES-20261203-999');
});
