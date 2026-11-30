// §REQ:RESI-E-RCSS-2EQ783, §REQ:RESI-E-RCSS-8M69QQ, §REQ:RESI-E-RCSS-72DMB3, §REQ:RESI-E-RCSS-55KASH,
// §REQ:RESI-E-RCSS-847Q83, §REQ:RESI-E-RCSS-9V365F, §REQ:RESI-E-RCSS-4JZN3W — il modulo "Richiedi un reso", a passi.
// Qui solo la parte pura (stato, passaggi, markup): niente DOM e niente rete.
import { formatCurrencyCents } from '../catalog-logic.js';
import { renderCheckoutStepsMarkup } from './checkout-steps.js';
import { RETURN_ERRORS, RETURN_NOTE_MAX, RETURN_REASONS } from './returns-logic.js';
import { RETURN_PROTOTYPE_NOTICE } from './returns-ui.js';

const STEP_ORDER = ['lookup', 'items', 'summary', 'confirmation'];
const STEP_LABELS = {
  lookup: "Trova l'ordine",
  items: 'Scegli gli articoli',
  summary: 'Riepilogo',
  confirmation: 'Conferma'
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

/** §REQ:RESI-E-RCSS-4JZN3W — i passi con il loro stato (completed, current, upcoming) */
export function getReturnSteps(current) {
  const currentIndex = STEP_ORDER.indexOf(current);
  return STEP_ORDER.map((key, index) => ({
    key,
    label: STEP_LABELS[key],
    state: index < currentIndex ? 'completed' : index === currentIndex ? 'current' : 'upcoming'
  }));
}

/** §REQ:RESI-E-RCSS-98NW3A — il numero d'ordine può arrivare precompilato; l'email va sempre inserita */
export function createReturnState({ orderNumber = '' } = {}) {
  return {
    step: 'lookup',
    orderNumber,
    email: '',
    view: null,
    lookupError: '',
    errors: {},
    selections: [],
    reason: '',
    note: '',
    submitting: false,
    result: null,
    focusTitle: false
  };
}

function validateStep2({ view, selections, reason, note }) {
  const errors = {};
  if (selections.length === 0) {
    errors.items = RETURN_ERRORS.noItems;
  } else {
    const invalid = selections.some((selection) => {
      const line = view.lines.find(({ id }) => id === selection.id);
      return !line || !line.returnable || !Number.isInteger(selection.quantity)
        || selection.quantity < 1 || selection.quantity > line.residual;
    });
    if (invalid) {
      errors.items = RETURN_ERRORS.invalid;
    }
  }
  if (!RETURN_REASONS.includes(reason)) {
    errors.reason = RETURN_ERRORS.noReason;
  }
  if (note.length > RETURN_NOTE_MAX) {
    errors.note = RETURN_ERRORS.noteTooLong;
  }
  return errors;
}

/**
 * §REQ:RESI-E-RCSS-55KASH — rimborso stimato in centesimi interi, con le stesse regole del server:
 * prezzi pagati, meno la quota di sconto in proporzione, più la spedizione solo se tutto l'ordine è reso.
 */
export function estimateRefundCents(view, selections) {
  const requested = new Map(selections.map(({ id, quantity }) => [id, quantity]));
  const { subtotalCents, discountCents, shippingCents, shippingRefundedCents } = view.refundContext;
  const itemsCents = view.lines.reduce((sum, line) => sum + line.priceCents * (requested.get(line.id) ?? 0), 0);
  const discountShare = subtotalCents > 0 ? Math.round(discountCents * itemsCents / subtotalCents) : 0;
  const everything = view.lines.every((line) => line.returned + (requested.get(line.id) ?? 0) >= line.purchased);
  const shipping = everything ? Math.max(0, shippingCents - shippingRefundedCents) : 0;
  return itemsCents - discountShare + shipping;
}

/** Il passaggio di stato del modulo; `focusTitle` dice al DOM di portare il focus sul titolo del nuovo passo. */
export function returnFlowReducer(state, action) {
  switch (action.type) {
    case 'lookup-found':
      return { ...state, view: action.view, orderNumber: action.orderNumber, email: action.email, lookupError: '', focusTitle: false };
    case 'lookup-failed':
      return { ...state, view: null, orderNumber: action.orderNumber, email: action.email, lookupError: action.message, focusTitle: false };
    case 'continue':
      if (!state.view || state.view.eligibility?.ok === false) {
        return state;
      }
      return { ...state, step: 'items', errors: {}, focusTitle: true };
    case 'items-submitted': {
      const base = { ...state, selections: action.selections, reason: action.reason, note: action.note };
      const errors = validateStep2({ view: state.view, ...action });
      return Object.keys(errors).length > 0
        ? { ...base, step: 'items', errors, focusTitle: false }
        : { ...base, step: 'summary', errors: {}, focusTitle: true };
    }
    case 'edit':
      return { ...state, step: 'items', errors: {}, focusTitle: true };
    case 'submit-start':
      return { ...state, submitting: true, errors: {}, focusTitle: false };
    case 'submit-done':
      return { ...state, step: 'confirmation', submitting: false, result: action.result, errors: {}, focusTitle: true };
    case 'submit-failed': {
      const fieldErrors = {};
      for (const { field, message } of action.errors ?? []) {
        if (['items', 'reason', 'note'].includes(field)) {
          fieldErrors[field] = message;
        }
      }
      if (Object.keys(fieldErrors).length > 0) {
        return { ...state, step: 'items', submitting: false, errors: fieldErrors, focusTitle: true };
      }
      return { ...state, submitting: false, errors: { request: action.message }, focusTitle: false };
    }
    default:
      return state;
  }
}

function errorSpan(id, message, className = 'payment-field-error') {
  return `<span id="${id}" class="${className}" role="alert"${message ? '' : ' hidden'}>${escapeHtml(message)}</span>`;
}

function renderOrderStatus(view) {
  return `<p class="return-order-status" role="status">Ordine N° ${escapeHtml(view.number)} · Stato: ${escapeHtml(view.status)}</p>`;
}

function renderStepTitle(step) {
  return `<h2 id="return-step-title" class="return-step-title" tabindex="-1">${STEP_LABELS[step]}</h2>`;
}

function renderLookup(state) {
  const { view, lookupError } = state;
  const eligibilityError = view && view.eligibility?.ok === false ? view.eligibility.error : '';
  const error = lookupError || eligibilityError;
  const invalid = error ? ' aria-invalid="true"' : '';
  return `
    ${renderStepTitle('lookup')}
    <form id="return-lookup-form" class="return-form" novalidate>
      <div class="payment-field">
        <label for="return-order-number">Numero d'ordine</label>
        <input id="return-order-number" name="orderNumber" type="text" autocomplete="off" value="${escapeHtml(state.orderNumber)}" aria-describedby="return-order-error"${invalid}>
      </div>
      <div class="payment-field">
        <label for="return-email">Email</label>
        <input id="return-email" name="email" type="email" autocomplete="email" value="${escapeHtml(state.email)}" aria-describedby="return-order-error"${invalid}>
      </div>
      ${errorSpan('return-order-error', error)}
      <button class="checkout-button" type="submit">Cerca ordine</button>
    </form>
    ${view ? renderOrderStatus(view) : ''}
    ${view && !eligibilityError ? '<button class="checkout-button" type="button" data-action="continue">Continua</button>' : ''}
  `;
}

function renderLine(line, index, state) {
  const picked = state.selections.find(({ id }) => id === line.id);
  const disabled = line.returnable ? '' : ' disabled';
  const checked = picked ? ' checked' : '';
  const quantity = line.returnable
    ? `
        <label for="return-qty-${index}">Quantità da rendere</label>
        <input type="number" id="return-qty-${index}" name="quantity" min="1" max="${line.residual}" value="${picked ? picked.quantity : 1}"${picked ? '' : ' disabled'}>`
    : `
        <span class="return-line-reason">${escapeHtml(line.reason)}</span>`;
  return `
      <li class="return-line${line.returnable ? '' : ' is-disabled'}">
        <label class="return-line-pick">
          <input type="checkbox" id="return-line-${index}" name="line" data-line-index="${index}"${checked}${disabled}>
          <span>${escapeHtml(line.name)}</span>
        </label>
        <span class="return-line-price">${formatCurrencyCents(line.priceCents)}</span>
        <span class="return-line-purchased">Acquistati: ${line.purchased}</span>${quantity}
      </li>`;
}

function renderItems(state) {
  const { view, errors } = state;
  const reasons = RETURN_REASONS.map((reason, index) => `
        <label class="return-reason-option">
          <input type="radio" id="return-reason-${index}" name="reason" value="${reason}"${state.reason === reason ? ' checked' : ''}>
          <span>${reason}</span>
        </label>`).join('');
  return `
    ${renderStepTitle('items')}
    ${renderOrderStatus(view)}
    <form id="return-items-form" class="return-form" novalidate>
      <fieldset class="return-items" aria-describedby="return-items-error">
        <legend>Articoli da rendere</legend>
        <ul class="return-lines">${view.lines.map((line, index) => renderLine(line, index, state)).join('')}
        </ul>
        ${errorSpan('return-items-error', errors.items)}
      </fieldset>
      <fieldset class="return-reason" aria-describedby="return-reason-error">
        <legend>Motivo del reso</legend>${reasons}
        ${errorSpan('return-reason-error', errors.reason)}
      </fieldset>
      <div class="payment-field">
        <label for="return-note">Nota (facoltativa, massimo 300 caratteri)</label>
        <textarea id="return-note" name="note" rows="3" maxlength="300" aria-describedby="return-note-error"${errors.note ? ' aria-invalid="true"' : ''}>${escapeHtml(state.note)}</textarea>
        ${errorSpan('return-note-error', errors.note)}
      </div>
      <button class="checkout-button" type="submit">Continua</button>
    </form>
  `;
}

function renderSummary(state) {
  const { view, selections, submitting, errors } = state;
  const items = selections.map(({ id, quantity }) => {
    const line = view.lines.find((candidate) => candidate.id === id);
    return `<li>${escapeHtml(line.name)} × ${quantity}</li>`;
  }).join('');
  return `
    ${renderStepTitle('summary')}
    ${renderOrderStatus(view)}
    <ul class="return-summary-list">${items}</ul>
    <p>Motivo: ${escapeHtml(state.reason)}</p>
    ${state.note ? `<p>Nota: ${escapeHtml(state.note)}</p>` : ''}
    <p class="return-refund">Rimborso stimato: <strong>${formatCurrencyCents(estimateRefundCents(view, selections))}</strong></p>
    <p>Spedizione di reso: gratuita (etichetta simulata)</p>
    <p class="returns-notice" role="note">${RETURN_PROTOTYPE_NOTICE}</p>
    ${errorSpan('return-request-error', errors.request, 'payment-request-error').replace('<span', '<p').replace('</span>', '</p>')}
    <button id="return-confirm" class="checkout-button" type="button" aria-describedby="return-request-error"${submitting ? ' disabled' : ''}>${submitting ? 'Invio in corso…' : 'Conferma reso'}</button>
    <button class="back-button" type="button" data-action="edit">Modifica la richiesta</button>
  `;
}

function renderConfirmation(state) {
  return `
    ${renderStepTitle('confirmation')}
    <p>Codice del reso: <strong>${escapeHtml(state.result.code)}</strong></p>
    <p>Stato: <strong>${escapeHtml(state.result.status)}</strong></p>
    <p>Imballa gli articoli, applica l'etichetta e consegna il pacco.</p>
    <p class="returns-notice" role="note">Nel prototipo non viene inviata nessuna email: conserva il codice.</p>
    <a class="back-button" href="/scopri">Torna al catalogo</a>
  `;
}

/** Il contenuto della pagina sotto il titolo (h1): indicatore dei passi e pannello del passo corrente. */
export function renderReturnPageMarkup(state) {
  const panel = { lookup: renderLookup, items: renderItems, summary: renderSummary, confirmation: renderConfirmation }[state.step](state);
  return `
    ${renderCheckoutStepsMarkup(getReturnSteps(state.step), { id: 'return-steps', label: 'Passi del reso' })}
    <section class="return-panel" aria-labelledby="return-step-title">${panel}
    </section>
  `;
}
