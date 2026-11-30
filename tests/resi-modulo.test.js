import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  createReturnState,
  getReturnSteps,
  renderReturnPageMarkup,
  returnFlowReducer
} from '../public/return-flow.js';
import { getPageBack } from '../public/page-back.js';
import { RETURN_REASONS } from '../public/returns-logic.js';
import { hasTranslation, translateText } from '../public/language.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const formJs = read('../public/return-form.js');
const appJs = read('../public/app.js');
const indexHtml = read('../public/index.html');
const css = read('../public/styles.css');

const FRAME_ID = 'frame:13x18|classico|bianco';
const view = (overrides = {}) => ({
  number: 'ORD-20261130-AAAA1111',
  status: 'Confermato',
  createdAt: '2026-11-30T10:00:00.000Z',
  eligibility: { ok: true },
  lines: [
    { id: 4, name: 'Vaso Duna', priceCents: 3400, purchased: 3, returned: 0, residual: 3, returnable: true, reason: null },
    { id: 1, name: 'Lampada Lume', priceCents: 8900, purchased: 1, returned: 1, residual: 0, returnable: false, reason: 'Già reso' },
    { id: FRAME_ID, name: 'Cornice su misura', priceCents: 3090, purchased: 1, returned: 0, residual: 0, returnable: false, reason: 'Cornice personalizzata: non rendibile' }
  ],
  refundContext: { subtotalCents: 22190, discountCents: 0, shippingCents: 0, shippingRefundedCents: 0 },
  ...overrides
});
const run = (state, ...actions) => actions.reduce((current, action) => returnFlowReducer(current, action), state);
const found = (extra = {}) => run(createReturnState(), { type: 'lookup-found', view: view(extra), orderNumber: 'ORD-20261130-AAAA1111', email: 'maria@example.com' });
const visibleTexts = (html) => [...html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').matchAll(/>([^<]+)</g)].map((m) => m[1].trim()).filter(Boolean);

/** §REQ:RESI-E-RCSS-2EQ783 — pagina con un solo titolo, raggiungibile da più punti, numero d'ordine precompilato */
test('RESI-2EQ783: la pagina "Richiedi un reso" ha un solo titolo (h1) ed è raggiungibile da pié di pagina, informativa e conferma', () => {
  assert.equal((indexHtml.match(/<h1\b/g) ?? []).length, 1);
  for (const step of ['lookup', 'items', 'summary', 'confirmation']) {
    const state = { ...found(), step, result: { code: 'RES-20261201-001', status: 'Richiesto' } };
    assert.doesNotMatch(renderReturnPageMarkup(state), /<h1/, `${step}: nessun secondo h1`);
  }
  assert.match(appJs, /pageTitle\.textContent = 'Richiedi un reso';/);
  assert.match(appJs, /const isReturnFormPage = window\.location\.pathname === '\/reso';/);
  assert.match(indexHtml, /<a class="site-footer-link" href="\/resi">Resi e recesso<\/a>\s*<a class="site-footer-link" href="\/reso">Richiedi un reso<\/a>/);
  assert.match(read('../public/returns-ui.js'), /<a class="returns-cta" href="\/reso">Richiedi un reso<\/a>/);
  assert.match(read('../public/payment-ui.js'), /href="\/reso" data-return-order=/);
  // il numero d'ordine arriva da sessionStorage, mai dall'indirizzo
  assert.match(formJs, /orderNumber: storage\.getItem\(RETURN_PREFILL_KEY\) \?\? ''/);
  assert.match(formJs, /storage\.removeItem\(RETURN_PREFILL_KEY\)/);
  assert.doesNotMatch(formJs + appJs.slice(appJs.indexOf('function renderReturnFormPage'), appJs.indexOf('// §REQ:RESI-E-RCSS-98NW3A')), /location\.search|URLSearchParams|searchParams/);
  assert.equal(createReturnState({ orderNumber: 'ORD-1' }).orderNumber, 'ORD-1');
  assert.match(renderReturnPageMarkup(createReturnState({ orderNumber: 'ORD-1' })), /id="return-order-number"[^>]*value="ORD-1"/);
  assert.equal(createReturnState({ orderNumber: 'ORD-1' }).email, '', 'l\'email va comunque inserita');
});

/** §REQ:RESI-E-RCSS-8M69QQ — passo 1 */
test('RESI-8M69QQ: il passo 1 ha etichette vere, dati nel corpo di una POST, errore generico e lo stato dopo la ricerca', () => {
  const markup = renderReturnPageMarkup(createReturnState());
  assert.match(markup, /<label for="return-order-number">Numero d'ordine<\/label>\s*<input id="return-order-number" name="orderNumber" type="text"/);
  assert.match(markup, /<label for="return-email">Email<\/label>\s*<input id="return-email" name="email" type="email"/);
  assert.match(markup, /<button class="checkout-button" type="submit">Cerca ordine<\/button>/);
  assert.match(formJs, /fetchFn\('\/api\/returns\/lookup', \{\s*method: 'POST',\s*headers: \{ 'Content-Type': 'application\/json' \},\s*body: JSON\.stringify\(\{ orderNumber, email \}\)/);
  assert.doesNotMatch(formJs, /\/api\/returns[^'`"]*\?/, 'nessun dato nell\'indirizzo');
  assert.doesNotMatch(markup, /<form[^>]*method="get"/i);

  const failed = run(createReturnState(), { type: 'lookup-failed', message: 'Non troviamo un ordine con questi dati.', orderNumber: 'X', email: 'y@z.it' });
  const errorMarkup = renderReturnPageMarkup(failed);
  assert.match(errorMarkup, /<span id="return-order-error" class="payment-field-error" role="alert">Non troviamo un ordine con questi dati\.<\/span>/);
  assert.equal((errorMarkup.match(/aria-describedby="return-order-error"/g) ?? []).length, 2, 'l\'errore è collegato a entrambi i campi, senza dire quale è sbagliato');
  assert.match(errorMarkup, /value="X"/);
  assert.match(errorMarkup, /value="y@z\.it"/, 'i dati scritti restano');
  assert.doesNotMatch(errorMarkup, /return-order-status|data-action="continue"/);

  const ok = renderReturnPageMarkup(found());
  assert.match(ok, /<p class="return-order-status" role="status">Ordine N° ORD-20261130-AAAA1111 · Stato: Confermato<\/p>/);
  assert.match(ok, /<button class="checkout-button" type="button" data-action="continue">Continua<\/button>/);
  const status = found({ status: 'Reso parziale richiesto' });
  assert.match(renderReturnPageMarkup(status), /Stato: Reso parziale richiesto/);
});

/** §REQ:RESI-E-RCSS-9V365F — errori del passo 1: termine e pagamento */
test('RESI-9V365F: ordine scaduto o non pagato: l\'errore compare nel passo 1, collegato ai campi, senza "Continua"', () => {
  for (const message of ['Il termine di 14 giorni per il reso è scaduto.', 'Questo ordine non risulta ancora pagato: non è possibile richiedere un reso.']) {
    const state = found({ eligibility: { ok: false, error: message } });
    const markup = renderReturnPageMarkup(state);
    assert.match(markup, new RegExp(`<span id="return-order-error" class="payment-field-error" role="alert">${message.replace(/[.()]/g, '\\$&')}</span>`));
    assert.match(markup, /Ordine N° ORD-20261130-AAAA1111/, 'lo stato dell\'ordine si vede lo stesso');
    assert.doesNotMatch(markup, /data-action="continue"/);
    assert.equal(returnFlowReducer(state, { type: 'continue' }).step, 'lookup', 'non si può avanzare');
  }
});

/** §REQ:RESI-E-RCSS-72DMB3 — passo 2 */
test('RESI-72DMB3: il passo 2 mostra le righe, la quantità acquistata, le non rendibili disattivate con il motivo, i motivi e la nota', () => {
  const state = run(found(), { type: 'continue' });
  assert.equal(state.step, 'items');
  const markup = renderReturnPageMarkup(state);
  assert.match(markup, /<fieldset class="return-items" aria-describedby="return-items-error">\s*<legend>Articoli da rendere<\/legend>/);
  assert.match(markup, /<input type="checkbox" id="return-line-0" name="line" data-line-index="0">\s*<span>Vaso Duna<\/span>/);
  assert.match(markup, /<span class="return-line-purchased">Acquistati: 3<\/span>/);
  assert.match(markup, /<label for="return-qty-0">Quantità da rendere<\/label>\s*<input type="number" id="return-qty-0" name="quantity" min="1" max="3" value="1" disabled>/);
  assert.match(markup, /<input type="checkbox" id="return-line-1" name="line" data-line-index="1" disabled>[\s\S]*?<span class="return-line-reason">Già reso<\/span>/);
  assert.match(markup, /<input type="checkbox" id="return-line-2" name="line" data-line-index="2" disabled>[\s\S]*?<span class="return-line-reason">Cornice personalizzata: non rendibile<\/span>/);
  assert.equal((markup.match(/type="checkbox"/g) ?? []).length, 3, 'le righe non rendibili restano visibili');
  assert.equal((markup.match(/type="number"/g) ?? []).length, 1, 'quantità solo per le righe rendibili');
  assert.match(markup, /<legend>Motivo del reso<\/legend>/);
  for (const reason of RETURN_REASONS) {
    assert.match(markup, new RegExp(`<input type="radio" id="return-reason-\\d" name="reason" value="${reason}"[^>]*>\\s*<span>${reason}</span>`));
  }
  assert.match(markup, /<label for="return-note">Nota \(facoltativa, massimo 300 caratteri\)<\/label>\s*<textarea id="return-note" name="note" rows="3" maxlength="300"/);
  assert.match(markup, /Ordine N° ORD-20261130-AAAA1111 · Stato: Confermato/);
});

/** §REQ:RESI-E-RCSS-9V365F — errori del passo 2 */
test('RESI-9V365F: "Seleziona almeno un articolo." e "Scegli un motivo." sono collegati ai loro campi e annunciati', () => {
  const state = run(found(), { type: 'continue' }, { type: 'items-submitted', selections: [], reason: '', note: '' });
  assert.equal(state.step, 'items', 'resta nel passo 2');
  assert.deepEqual(state.errors, { items: 'Seleziona almeno un articolo.', reason: 'Scegli un motivo.' });
  const markup = renderReturnPageMarkup(state);
  assert.match(markup, /<span id="return-items-error" class="payment-field-error" role="alert">Seleziona almeno un articolo\.<\/span>/);
  assert.match(markup, /<span id="return-reason-error" class="payment-field-error" role="alert">Scegli un motivo\.<\/span>/);
  assert.match(markup, /<fieldset class="return-items" aria-describedby="return-items-error">/);
  assert.match(markup, /<fieldset class="return-reason" aria-describedby="return-reason-error">/);
  assert.match(markup, /<textarea id="return-note"[^>]*aria-describedby="return-note-error"/);
  const noteTooLong = run(found(), { type: 'continue' }, { type: 'items-submitted', selections: [{ id: 4, quantity: 1 }], reason: 'Altro', note: 'x'.repeat(301) });
  assert.deepEqual(noteTooLong.errors, { note: 'La nota può avere al massimo 300 caratteri.' });
  const tooMany = run(found(), { type: 'continue' }, { type: 'items-submitted', selections: [{ id: 4, quantity: 4 }], reason: 'Altro', note: '' });
  assert.deepEqual(tooMany.errors, { items: 'Richiesta di reso non valida.' }, 'quantità oltre il residuo');
  assert.match(formJs, /role="alert"|\.focus\(\)/);
  assert.match(formJs, /container\.querySelector\('\[aria-invalid="true"\], \.payment-field-error:not\(\[hidden\]\)'\)/, 'il focus va al primo errore');
});

/** §REQ:RESI-E-RCSS-55KASH — passo 3 */
test('RESI-55KASH: il riepilogo mostra articoli, rimborso con due decimali e virgola, spedizione gratuita e avviso; il pulsante diventa "Invio in corso…"', () => {
  const state = run(found(), { type: 'continue' }, { type: 'items-submitted', selections: [{ id: 4, quantity: 2 }], reason: 'Ho cambiato idea', note: 'Colore diverso' });
  assert.equal(state.step, 'summary');
  const markup = renderReturnPageMarkup(state);
  assert.match(markup, /<h2 id="return-step-title" class="return-step-title" tabindex="-1">Riepilogo<\/h2>/);
  assert.match(markup, /<li>Vaso Duna × 2<\/li>/);
  assert.match(markup, /<p>Motivo: Ho cambiato idea<\/p>/);
  assert.match(markup, /<p>Nota: Colore diverso<\/p>/);
  assert.match(markup, /<p class="return-refund">Rimborso stimato: <strong>68,00\s€<\/strong><\/p>/);
  assert.match(markup, /<p>Spedizione di reso: gratuita \(etichetta simulata\)<\/p>/);
  assert.match(markup, /<p class="returns-notice" role="note">Prototipo di tirocinio: nessun reso reale<\/p>/);
  assert.match(markup, /<button id="return-confirm" class="checkout-button" type="button" aria-describedby="return-request-error">Conferma reso<\/button>/);
  assert.match(markup, /<p id="return-request-error" class="payment-request-error" role="alert" hidden><\/p>/);
  assert.match(markup, /Ordine N° ORD-20261130-AAAA1111 · Stato: Confermato/);

  const sending = returnFlowReducer(state, { type: 'submit-start' });
  assert.equal(sending.submitting, true);
  assert.match(renderReturnPageMarkup(sending), /<button id="return-confirm" class="checkout-button" type="button" aria-describedby="return-request-error" disabled>Invio in corso…<\/button>/);
  assert.doesNotMatch(renderReturnPageMarkup(state), /Invio in corso/);
  assert.equal(run(sending, { type: 'submit-start' }).submitting, true);
  assert.match(formJs, /if \(state\.submitting\) \{\s*return;\s*\}/, 'un secondo tocco mentre invia non fa partire un\'altra richiesta');
  assert.match(formJs, /fetchFn\('\/api\/returns', \{\s*method: 'POST',\s*headers: \{ 'Content-Type': 'application\/json' \},\s*body: JSON\.stringify\(\{ orderNumber: state\.orderNumber, email: state\.email, items: state\.selections, reason: state\.reason, note: state\.note \}\)/);
  assert.equal(returnFlowReducer(state, { type: 'edit' }).step, 'items', 'si può correggere la richiesta');
});

/** §REQ:RESI-E-RCSS-55KASH, §REQ:SRVR-NGZ-ORDN-E-RESI-8KEDKK — il rimborso mostrato segue le regole */
test('RESI-55KASH: il rimborso del riepilogo tiene conto dello sconto coupon e della spedizione', () => {
  const coupon = { subtotalCents: 19100, discountCents: 1910, shippingCents: 490, shippingRefundedCents: 0 };
  const lines = [
    { id: 4, name: 'Vaso Duna', priceCents: 3400, purchased: 3, returned: 0, residual: 3, returnable: true, reason: null },
    { id: 1, name: 'Lampada Lume', priceCents: 8900, purchased: 1, returned: 0, residual: 1, returnable: true, reason: null }
  ];
  const base = run(createReturnState(), { type: 'lookup-found', view: view({ lines, refundContext: coupon }), orderNumber: 'N', email: 'e' }, { type: 'continue' });
  const partial = run(base, { type: 'items-submitted', selections: [{ id: 1, quantity: 1 }], reason: 'Altro', note: '' });
  assert.match(renderReturnPageMarkup(partial), /Rimborso stimato: <strong>80,10\s€<\/strong>/);
  const all = run(base, { type: 'items-submitted', selections: [{ id: 4, quantity: 3 }, { id: 1, quantity: 1 }], reason: 'Altro', note: '' });
  assert.match(renderReturnPageMarkup(all), /Rimborso stimato: <strong>176,80\s€<\/strong>/, 'tutto reso: anche la spedizione');
});

/** §REQ:RESI-E-RCSS-847Q83 — passo 4 */
test('RESI-847Q83: la conferma mostra il codice del server, lo stato, le istruzioni simulate e "Torna al catalogo"', () => {
  const summary = run(found(), { type: 'continue' }, { type: 'items-submitted', selections: [{ id: 4, quantity: 1 }], reason: 'Altro', note: '' });
  const done = run(summary, { type: 'submit-start' }, { type: 'submit-done', result: { code: 'RES-20261201-001', status: 'Richiesto', orderStatus: 'Reso parziale richiesto', refundCents: 3400 } });
  assert.equal(done.step, 'confirmation');
  const markup = renderReturnPageMarkup(done);
  assert.match(markup, /<h2 id="return-step-title" class="return-step-title" tabindex="-1">Conferma<\/h2>/);
  assert.match(markup, /<p>Codice del reso: <strong>RES-20261201-001<\/strong><\/p>/);
  assert.match(markup, /<p>Stato: <strong>Richiesto<\/strong><\/p>/);
  assert.match(markup, /<p>Imballa gli articoli, applica l'etichetta e consegna il pacco\.<\/p>/);
  assert.match(markup, /<p class="returns-notice" role="note">Nel prototipo non viene inviata nessuna email: conserva il codice\.<\/p>/);
  assert.match(markup, /<a class="back-button" href="\/scopri">Torna al catalogo<\/a>/);
  assert.doesNotMatch(markup, /<form/);
  assert.equal(done.submitting, false);
  // un solo pulsante di ritorno: quello in alto si nasconde, c'è il "Torna al catalogo" della conferma
  assert.equal(getPageBack({ page: 'return-form', returnStep: 'confirmation' }), null);
  assert.deepEqual(getPageBack({ page: 'return-form', returnStep: 'lookup' }), { label: 'Torna al catalogo', href: '/scopri' });
  assert.match(appJs, /returnStep: state\.returnStep/);
});

/** §REQ:RESI-E-RCSS-9V365F — errori dall'invio al server */
test('RESI-9V365F: gli errori del server tornano al passo giusto: campi nel passo 2, termine e pagamento nel riepilogo', () => {
  const summary = run(found(), { type: 'continue' }, { type: 'items-submitted', selections: [{ id: 4, quantity: 1 }], reason: 'Altro', note: '' }, { type: 'submit-start' });
  const expired = returnFlowReducer(summary, { type: 'submit-failed', message: 'Il termine di 14 giorni per il reso è scaduto.', errors: [{ field: 'order', message: 'Il termine di 14 giorni per il reso è scaduto.' }] });
  assert.equal(expired.step, 'summary');
  assert.equal(expired.submitting, false, 'il pulsante torna attivo');
  assert.match(renderReturnPageMarkup(expired), /<p id="return-request-error" class="payment-request-error" role="alert">Il termine di 14 giorni per il reso è scaduto\.<\/p>/);
  const fields = returnFlowReducer(summary, { type: 'submit-failed', message: 'Scegli un motivo.', errors: [{ field: 'reason', message: 'Scegli un motivo.' }] });
  assert.equal(fields.step, 'items');
  assert.deepEqual(fields.errors, { reason: 'Scegli un motivo.' });
  const unknown = returnFlowReducer(summary, { type: 'submit-failed', message: 'Non è stato possibile contattare il server. Riprova.', errors: [] });
  assert.equal(unknown.errors.request, 'Non è stato possibile contattare il server. Riprova.');
});

/** §REQ:RESI-E-RCSS-4JZN3W — indicatore dei passi e focus */
test('RESI-4JZN3W: l\'indicatore ha il passo corrente in grassetto con aria-current="step" e il focus va al titolo del nuovo passo', () => {
  const expected = [['lookup', 0], ['items', 1], ['summary', 2], ['confirmation', 3]];
  for (const [step, index] of expected) {
    const steps = getReturnSteps(step);
    assert.deepEqual(steps.map(({ label }) => label), ["Trova l'ordine", 'Scegli gli articoli', 'Riepilogo', 'Conferma']);
    assert.deepEqual(steps.map(({ state }) => state), ['completed', 'completed', 'completed', 'completed'].map((_, i) => (i < index ? 'completed' : i === index ? 'current' : 'upcoming')));
    const markup = renderReturnPageMarkup({ ...found(), step, result: { code: 'RES-1', status: 'Richiesto' } });
    assert.match(markup, /<nav id="return-steps" class="checkout-steps" aria-label="Passi del reso">/);
    assert.equal((markup.match(/aria-current="step"/g) ?? []).length, 1);
    assert.doesNotMatch(markup, /<a class="checkout-step-label"/, 'i passi del reso non sono collegamenti');
  }
  assert.match(css, /\.checkout-step\.is-current \.checkout-step-label \{[^}]*font-weight: 700/, 'grassetto, non solo il colore');
  for (const action of [{ type: 'continue' }]) {
    assert.equal(returnFlowReducer(found(), action).focusTitle, true);
  }
  assert.equal(found().focusTitle, false);
  assert.match(formJs, /if \(state\.focusTitle\) \{\s*container\.querySelector\('#return-step-title'\)\.focus\(\);/);
  assert.match(formJs, /onStepChange\?\.\(state\.step\)/);
});

/** §REQ:RESI-E-RCSS-2EQ783, §REQ:RESI-E-RCSS-8M69QQ, §REQ:RESI-E-RCSS-72DMB3, §REQ:RESI-E-RCSS-55KASH, §REQ:RESI-E-RCSS-847Q83, §REQ:RESI-E-RCSS-9V365F — traduzioni */
test('RESI-2EQ783: tutti i testi del modulo, in ogni passo e con ogni errore, sono tradotti in inglese e spagnolo', () => {
  const lookup = createReturnState();
  const items = run(found(), { type: 'continue' });
  const itemsErrors = run(items, { type: 'items-submitted', selections: [], reason: '', note: 'x'.repeat(301) });
  const summary = run(items, { type: 'items-submitted', selections: [{ id: 4, quantity: 2 }], reason: 'Difettoso o danneggiato', note: '' });
  const sending = returnFlowReducer(summary, { type: 'submit-start' });
  const done = run(summary, { type: 'submit-done', result: { code: 'RES-20261201-001', status: 'Richiesto' } });
  const errors = ['Non troviamo un ordine con questi dati.', 'Il termine di 14 giorni per il reso è scaduto.', 'Questo ordine non risulta ancora pagato: non è possibile richiedere un reso.', 'Richiesta di reso non valida.', 'La nota può avere al massimo 300 caratteri.'];
  const states = [lookup, found(), found({ status: 'Reso richiesto' }), found({ status: 'Reso parziale richiesto' }), itemsErrors, summary, sending, done,
    ...errors.map((message) => run(lookup, { type: 'lookup-failed', message, orderNumber: '', email: '' })),
    ...errors.map((message) => returnFlowReducer(summary, { type: 'submit-failed', message, errors: [] }))];
  const texts = new Set(states.flatMap((state) => visibleTexts(renderReturnPageMarkup(state))));
  const ignore = (text) => /^(RES-|ORD-)/.test(text) || /^x+$/.test(text) || text === 'Email' || ['Vaso Duna', 'Lampada Lume', 'Cornice su misura', '→', '×', 'Vaso Duna × 2'].includes(text);
  for (const text of texts) {
    if (ignore(text) || !/[a-z]{3}/i.test(text)) continue;
    if (/^Ordine N° /.test(text) || /^[\d,.\s€]+$/.test(text)) { assert.ok(hasTranslation(text), `senza traduzione: ${text}`); continue; }
    assert.ok(hasTranslation(text), `senza traduzione: ${text}`);
    assert.notEqual(translateText(text, 'eng'), text, `${text}: non tradotto in inglese`);
    assert.notEqual(translateText(text, 'esp'), text, `${text}: non tradotto in spagnolo`);
  }
  assert.equal(translateText("Ordine N° ORD-1 · Stato: Reso parziale richiesto", 'eng'), 'Order No. ORD-1 · Status: Partial return requested');
  assert.equal(translateText('Non troviamo un ordine con questi dati.', 'esp'), 'No encontramos un pedido con estos datos.');
  assert.equal(translateText('Invio in corso…', 'eng'), 'Sending…');
});
