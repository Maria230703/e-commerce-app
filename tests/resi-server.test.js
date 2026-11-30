import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ReturnInputError, ReturnNotFoundError, createReturn, findOrderForReturn } from '../returns.js';

const FRAME_ID = 'frame:13x18|classico|bianco';
const ORDER_DATE = '2026-11-30T10:00:00.000Z';
const NOW = new Date('2026-12-01T09:00:00.000Z');
const ADDRESS = { name: 'Maria', surname: 'Rossi', address: 'Via Roma 1', postalCode: '00100', city: 'Roma', phonePrefix: '+39', phone: '3331234567', email: 'Maria.Rossi@Example.com' };
const paidOrder = () => ({
  number: 'ORD-20261130-AAAA1111', status: 'Confermato', paymentMethod: 'card', couponCode: 'FirstPurchase', discountCents: 1910,
  items: [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 3 }, { id: 1, name: 'Lampada Lume', price: 89, quantity: 1 }, { id: FRAME_ID, name: 'Cornice su misura', price: 30.9, quantity: 1 }],
  address: { ...ADDRESS }, subtotalCents: 22190, shippingCents: 0, totalCents: 20280, createdAt: ORDER_DATE
});
const unpaidOrder = () => ({ ...paidOrder(), number: 'ORD-20261130-BBBB2222', status: 'In attesa di pagamento', paymentMethod: 'bank-transfer', address: { ...ADDRESS, email: 'bonifico@example.com' } });
const oldOrder = () => ({ ...paidOrder(), number: 'ORD-20261101-CCCC3333', createdAt: '2026-11-01T10:00:00.000Z', address: { ...ADDRESS, email: 'vecchio@example.com' } });

async function withOrdersFile(callback, orders = [paidOrder(), unpaidOrder(), oldOrder()]) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'resi-'));
  const filePath = path.join(dir, 'orders.json');
  await fs.writeFile(filePath, `${JSON.stringify(orders, null, 2)}\n`);
  try {
    return await callback(filePath, async () => JSON.parse(await fs.readFile(filePath, 'utf8')));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}
const ask = (filePath, overrides = {}) => ({
  input: { orderNumber: 'ORD-20261130-AAAA1111', email: 'maria.rossi@example.com', items: [{ id: 4, quantity: 1 }], reason: 'Ho cambiato idea', note: '', ...overrides },
  options: { filePath, now: NOW }
});

/** §REQ:SRVR-NGZ-ORDN-E-RESI-7XTUR7 — ricerca con numero ed email */
test('SRVR-7XTUR7: la ricerca trova l\'ordine con l\'email scritta in maiuscolo o con spazi', () => withOrdersFile(async (filePath) => {
  for (const email of ['Maria.Rossi@Example.com', 'MARIA.ROSSI@EXAMPLE.COM', '  maria.rossi@example.com  ', 'maria.rossi @example.com']) {
    const view = await findOrderForReturn({ orderNumber: 'ORD-20261130-AAAA1111', email }, { filePath, now: NOW });
    assert.equal(view.number, 'ORD-20261130-AAAA1111', email);
  }
  const view = await findOrderForReturn({ orderNumber: ' ord-20261130-aaaa1111 ', email: 'maria.rossi@example.com' }, { filePath, now: NOW });
  assert.equal(view.number, 'ORD-20261130-AAAA1111', 'anche il numero d\'ordine si legge senza maiuscole e spazi');
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-7XTUR7 — errore generico, nessun dato personale */
test('SRVR-7XTUR7: numero o email sbagliati danno lo stesso errore generico; la risposta non contiene dati personali', () => withOrdersFile(async (filePath) => {
  const failures = [];
  for (const input of [
    { orderNumber: 'ORD-20261130-AAAA1111', email: 'altra@example.com' },
    { orderNumber: 'ORD-00000000-ZZZZ9999', email: 'maria.rossi@example.com' },
    { orderNumber: 'ORD-00000000-ZZZZ9999', email: 'altra@example.com' },
    { orderNumber: '', email: '' }, { orderNumber: 42, email: null }, {}, null
  ]) {
    await assert.rejects(() => findOrderForReturn(input, { filePath, now: NOW }), (error) => {
      failures.push(error.message);
      return error instanceof ReturnNotFoundError;
    });
  }
  assert.deepEqual([...new Set(failures)], ['Non troviamo un ordine con questi dati.'], 'sempre lo stesso messaggio');

  const view = await findOrderForReturn({ orderNumber: 'ORD-20261130-AAAA1111', email: 'maria.rossi@example.com' }, { filePath, now: NOW });
  const json = JSON.stringify(view);
  for (const secret of ['Via Roma', '3331234567', 'Rossi', 'example.com', '00100', 'Maria']) {
    assert.ok(!json.includes(secret), `la risposta non deve contenere "${secret}"`);
  }
  assert.deepEqual(Object.keys(view).sort(), ['createdAt', 'eligibility', 'lines', 'number', 'refundContext', 'status']);
  assert.deepEqual(view.eligibility, { ok: true });
  assert.deepEqual(view.lines.map(({ id, returnable, reason }) => [id, returnable, reason]), [[4, true, null], [1, true, null], [FRAME_ID, false, 'Cornice personalizzata: non rendibile']]);
  assert.deepEqual(view.refundContext, { subtotalCents: 22190, discountCents: 1910, shippingCents: 0, shippingRefundedCents: 0 });
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-6QV4E2, §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW — termine e pagamento nella ricerca */
test('SRVR-6QV4E2/599GUW: la ricerca mostra lo stato e dice se il reso non è possibile (scaduto, non pagato)', () => withOrdersFile(async (filePath) => {
  const expired = await findOrderForReturn({ orderNumber: 'ORD-20261101-CCCC3333', email: 'vecchio@example.com' }, { filePath, now: NOW });
  assert.deepEqual(expired.eligibility, { ok: false, error: 'Il termine di 14 giorni per il reso è scaduto.' });
  const unpaid = await findOrderForReturn({ orderNumber: 'ORD-20261130-BBBB2222', email: 'bonifico@example.com' }, { filePath, now: NOW });
  assert.equal(unpaid.status, 'In attesa di pagamento');
  assert.deepEqual(unpaid.eligibility, { ok: false, error: 'Questo ordine non risulta ancora pagato: non è possibile richiedere un reso.' });
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-2XU4Y9, §REQ:SRVR-NGZ-ORDN-E-RESI-9JB59N — il reso viene salvato nell'ordine */
test('SRVR-2XU4Y9/9JB59N: il reso è salvato nell\'ordine con codice, data, righe, motivo, nota, rimborso e stato; nessun dato personale in più', () => withOrdersFile(async (filePath, read) => {
  const before = (await read())[0];
  const { input, options } = ask(filePath, { items: [{ id: 4, quantity: 2 }], note: 'Colore diverso dalla foto' });
  const result = await createReturn(input, options);
  assert.equal(result.code, 'RES-20261201-001');
  assert.equal(result.status, 'Richiesto');
  assert.equal(result.orderStatus, 'Reso parziale richiesto');
  assert.equal(result.refundCents, 6800 - Math.round(1910 * 6800 / 22190));

  const after = (await read())[0];
  assert.equal(after.returns.length, 1);
  assert.deepEqual(after.returns[0], {
    code: 'RES-20261201-001', createdAt: NOW.toISOString(), lines: [{ id: 4, name: 'Vaso Duna', quantity: 2, priceCents: 3400 }],
    reason: 'Ho cambiato idea', note: 'Colore diverso dalla foto', refundCents: result.refundCents, shippingRefundCents: 0, status: 'Richiesto'
  });
  assert.equal(after.status, 'Reso parziale richiesto');
  const { returns, status, ...rest } = after;
  const { status: beforeStatus, ...beforeRest } = before;
  assert.deepEqual(rest, beforeRest, 'nient\'altro dell\'ordine cambia: nessun dato personale aggiunto');
  assert.deepEqual(Object.keys(returns[0]).sort(), ['code', 'createdAt', 'lines', 'note', 'reason', 'refundCents', 'shippingRefundCents', 'status']);
  assert.ok(!JSON.stringify(returns).includes('example.com'), 'l\'email non viene ricopiata nel reso');
  assert.deepEqual((await read()).slice(1).map((order) => order.status), ['In attesa di pagamento', 'Confermato'], 'gli altri ordini non cambiano');
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-9Y7VH8, §REQ:SRVR-NGZ-ORDN-E-RESI-3GB9Q7 — residuo e stato */
test('SRVR-9Y7VH8/3GB9Q7: un articolo non si rende oltre la quantità residua; lo stato diventa "Reso richiesto" a resi completi', () => withOrdersFile(async (filePath, read) => {
  const first = await createReturn(...Object.values(ask(filePath, { items: [{ id: 4, quantity: 2 }] })));
  assert.equal(first.code, 'RES-20261201-001');

  const tooMany = ask(filePath, { items: [{ id: 4, quantity: 2 }] });
  await assert.rejects(() => createReturn(tooMany.input, tooMany.options), (error) => error instanceof ReturnInputError && error.errors[0].field === 'items' && error.message === 'Richiesta di reso non valida.');

  const lookup = await findOrderForReturn({ orderNumber: 'ORD-20261130-AAAA1111', email: 'maria.rossi@example.com' }, { filePath, now: NOW });
  assert.deepEqual(lookup.lines.map(({ id, returned, residual }) => [id, returned, residual]), [[4, 2, 1], [1, 0, 1], [FRAME_ID, 0, 0]]);
  assert.equal(lookup.status, 'Reso parziale richiesto', 'lo stato aggiornato si vede nella ricerca');

  const rest = ask(filePath, { items: [{ id: 4, quantity: 1 }, { id: 1, quantity: 1 }] });
  const second = await createReturn(rest.input, rest.options);
  assert.equal(second.code, 'RES-20261201-002');
  assert.equal(second.orderStatus, 'Reso richiesto', 'tutte le righe rendibili sono state richieste per intero (la cornice non conta)');
  assert.equal(second.shippingRefundCents, 0, 'la cornice non si rende: "tutte le righe" non si raggiunge');
  assert.equal((await read())[0].status, 'Reso richiesto');

  const again = ask(filePath, { items: [{ id: 1, quantity: 1 }] });
  await assert.rejects(() => createReturn(again.input, again.options), ReturnInputError, 'già reso');
  const view = await findOrderForReturn({ orderNumber: 'ORD-20261130-AAAA1111', email: 'maria.rossi@example.com' }, { filePath, now: NOW });
  assert.deepEqual(view.lines.map(({ reason }) => reason), ['Già reso', 'Già reso', 'Cornice personalizzata: non rendibile']);
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW, §REQ:SRVR-NGZ-ORDN-E-RESI-968VR3 — il server ripete tutte le verifiche */
test('SRVR-599GUW: il server rifiuta una richiesta fatta aggirando il browser e non scrive nulla', () => withOrdersFile(async (filePath, read) => {
  const snapshot = JSON.stringify(await read());
  const rejected = async (overrides, options = {}) => {
    const { input, options: base } = ask(filePath, overrides);
    try {
      await createReturn(input, { ...base, ...options });
    } catch (error) {
      return error;
    }
    return null;
  };
  const message = async (overrides, options) => (await rejected(overrides, options))?.message;

  assert.equal(await message({ items: [] }), 'Seleziona almeno un articolo.');
  assert.equal(await message({ reason: '' }), 'Scegli un motivo.');
  assert.equal(await message({ reason: 'Perché voglio' }), 'Scegli un motivo.');
  assert.equal(await message({ note: 'x'.repeat(301) }), 'La nota può avere al massimo 300 caratteri.');
  assert.equal(await message({ items: [{ id: FRAME_ID, quantity: 1 }] }), 'Richiesta di reso non valida.');
  assert.equal(await message({ items: [{ id: 4, quantity: 99 }] }), 'Richiesta di reso non valida.');
  assert.equal(await message({ items: [{ id: 4, quantity: -1 }] }), 'Richiesta di reso non valida.');
  assert.equal(await message({ items: 'tutto' }), 'Seleziona almeno un articolo.');
  assert.equal(await message({}, { now: new Date('2026-12-20T09:00:00.000Z') }), 'Il termine di 14 giorni per il reso è scaduto.');
  assert.equal(await message({ orderNumber: 'ORD-20261130-BBBB2222', email: 'bonifico@example.com' }), 'Questo ordine non risulta ancora pagato: non è possibile richiedere un reso.');
  assert.equal(await message({ orderNumber: 'ORD-20261101-CCCC3333', email: 'vecchio@example.com' }), 'Il termine di 14 giorni per il reso è scaduto.');
  assert.ok((await rejected({ email: 'altra@example.com' })) instanceof ReturnNotFoundError, 'email diversa: stesso errore generico di una ricerca');
  assert.equal(await message({ email: 'altra@example.com' }), 'Non troviamo un ordine con questi dati.');
  assert.equal(JSON.stringify(await read()), snapshot, 'il file degli ordini è identico dopo tutti i rifiuti');
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-9JB59N — due richieste insieme non si pestano i piedi */
test('SRVR-9JB59N: due resi richiesti insieme ottengono codici diversi e restano entrambi salvati', () => withOrdersFile(async (filePath, read) => {
  const [a, b] = await Promise.all([
    createReturn(...Object.values(ask(filePath, { items: [{ id: 4, quantity: 1 }] }))),
    createReturn(...Object.values(ask(filePath, { items: [{ id: 1, quantity: 1 }] })))
  ]);
  assert.deepEqual([a.code, b.code].sort(), ['RES-20261201-001', 'RES-20261201-002']);
  assert.equal((await read())[0].returns.length, 2);
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-8KEDKK — la spedizione pagata si rimborsa con l'ultimo reso, una volta sola */
test('SRVR-8KEDKK: con tutte le righe rese la spedizione pagata viene rimborsata, una volta sola', () => withOrdersFile(async (filePath) => {
  const order = { ...paidOrder(), items: [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 2 }], subtotalCents: 6800, discountCents: 0, shippingCents: 490, totalCents: 7290 };
  await fs.writeFile(filePath, `${JSON.stringify([order])}\n`);
  const first = await createReturn(...Object.values(ask(filePath, { items: [{ id: 4, quantity: 1 }] })));
  assert.equal(first.refundCents, 3400);
  assert.equal(first.shippingRefundCents, 0);
  const second = await createReturn(...Object.values(ask(filePath, { items: [{ id: 4, quantity: 1 }] })));
  assert.equal(second.shippingRefundCents, 490);
  assert.equal(second.refundCents, 3400 + 490);
  assert.equal(second.orderStatus, 'Reso richiesto');
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-7XTUR7, §REQ:SRVR-NGZ-ORDN-E-RESI-599GUW — il server vero: POST con i dati nel corpo, mai nell'indirizzo */
test('SRVR-7XTUR7/599GUW: il server risponde alle richieste POST con i dati nel corpo e rifiuta quelle senza', () => withOrdersFile(async (filePath) => {
  const port = 43000 + Math.floor(Math.random() * 1000);
  const child = spawn(process.execPath, ['server.js'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, PORT: String(port), ORDERS_FILE: filePath }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('server non avviato')), 8000);
      child.stdout.on('data', (chunk) => { if (String(chunk).includes('attivo')) { clearTimeout(timer); resolve(); } });
      child.on('exit', () => reject(new Error('server terminato')));
    });
    const post = (route, body) => fetch(`http://127.0.0.1:${port}${route}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

    const found = await post('/api/returns/lookup', { orderNumber: 'ORD-20261130-AAAA1111', email: 'MARIA.ROSSI@example.com' });
    assert.equal(found.status, 200);
    assert.equal((await found.json()).order.number, 'ORD-20261130-AAAA1111');

    const missing = await post('/api/returns/lookup', { orderNumber: 'ORD-20261130-AAAA1111', email: 'altra@example.com' });
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: 'Non troviamo un ordine con questi dati.' });

    const viaUrl = await fetch(`http://127.0.0.1:${port}/api/returns/lookup?orderNumber=ORD-20261130-AAAA1111&email=maria.rossi@example.com`);
    assert.notEqual(viaUrl.status, 200, 'i dati nell\'indirizzo non vengono accettati');

    const invalid = await post('/api/returns', { orderNumber: 'ORD-20261130-AAAA1111', email: 'maria.rossi@example.com', items: [], reason: '' });
    assert.equal(invalid.status, 400);
    assert.deepEqual((await invalid.json()).errors.map(({ field }) => field), ['items', 'reason']);

    const expired = await post('/api/returns', { orderNumber: 'ORD-20261101-CCCC3333', email: 'vecchio@example.com', items: [{ id: 4, quantity: 1 }], reason: 'Altro' });
    assert.equal(expired.status, 400);
    assert.equal((await expired.json()).error, 'Il termine di 14 giorni per il reso è scaduto.');

    const bad = await fetch(`http://127.0.0.1:${port}/api/returns`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{non json' });
    assert.equal(bad.status, 400);
  } finally {
    child.kill();
  }
}));

/** §REQ:SRVR-NGZ-ORDN-E-RESI-2XU4Y9 — il file degli ordini resta quello di sempre, con un percorso sostituibile solo per le prove */
test('SRVR-2XU4Y9: il file degli ordini è lo stesso di prima; una variabile d\'ambiente lo sposta solo per le prove', () => {
  const ordersJs = readFileSync(new URL('../orders.js', import.meta.url), 'utf8');
  assert.match(ordersJs, /export const ORDERS_FILE = process\.env\.ORDERS_FILE\s*\?\s*path\.resolve\(process\.env\.ORDERS_FILE\)\s*:\s*path\.join\(__dirname, 'orders\.json'\);/);
  const serverJs = readFileSync(new URL('../server.js', import.meta.url), 'utf8');
  assert.match(serverJs, /\(url\.pathname === '\/api\/returns\/lookup' \|\| url\.pathname === '\/api\/returns'\) && req\.method === 'POST'/);
  assert.match(serverJs, /url\.pathname\.startsWith\('\/api\/returns'\)\) \{\s*sendJson\(res, 405/, 'ogni altro metodo è rifiutato');
  assert.doesNotMatch(serverJs, /searchParams\.get\('(orderNumber|email)'\)/, 'nessun dato di reso letto dall\'indirizzo');
});
