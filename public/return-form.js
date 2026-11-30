// §REQ:RESI-E-RCSS-2EQ783, §REQ:RESI-E-RCSS-8M69QQ, §REQ:RESI-E-RCSS-72DMB3, §REQ:RESI-E-RCSS-55KASH,
// §REQ:RESI-E-RCSS-847Q83, §REQ:RESI-E-RCSS-9V365F, §REQ:RESI-E-RCSS-4JZN3W — il modulo "Richiedi un reso" nel browser.
import { createReturnState, renderReturnPageMarkup, returnFlowReducer } from './return-flow.js';
import { RETURN_ERRORS, RETURN_PREFILL_KEY } from './returns-logic.js';

const NETWORK_ERROR = 'Non è stato possibile contattare il server. Riprova.';

async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

export function initReturnForm({ container, storage = window.sessionStorage, fetchFn = (...args) => window.fetch(...args), onStepChange } = {}) {
  let state = createReturnState({
    orderNumber: storage.getItem(RETURN_PREFILL_KEY) ?? ''
  });
  storage.removeItem(RETURN_PREFILL_KEY);
  let lastStep = null;

  function focusFirstError() {
    const { errors } = state;
    const target = errors.items ? container.querySelector('input[type="checkbox"]:not([disabled])')
      : errors.reason ? container.querySelector('input[type="radio"]')
        : errors.note ? container.querySelector('#return-note')
          : errors.request ? container.querySelector('#return-confirm')
            : container.querySelector('[aria-invalid="true"], .payment-field-error:not([hidden])');
    target?.focus();
  }

  function render() {
    container.innerHTML = renderReturnPageMarkup(state);
    if (state.step !== lastStep) {
      lastStep = state.step;
      onStepChange?.(state.step);
    }
    if (state.focusTitle) {
      container.querySelector('#return-step-title').focus();
    } else if (state.lookupError || Object.keys(state.errors).length > 0) {
      focusFirstError();
    }
  }

  function dispatch(action) {
    state = returnFlowReducer(state, action);
    render();
  }

  async function lookup(form) {
    const orderNumber = form.elements.orderNumber.value.trim();
    const email = form.elements.email.value.trim();
    try {
      const response = await fetchFn('/api/returns/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, email })
      });
      const body = await readJson(response);
      if (response.ok && body.order) {
        dispatch({ type: 'lookup-found', view: body.order, orderNumber, email });
      } else {
        dispatch({ type: 'lookup-failed', message: body.error ?? RETURN_ERRORS.notFound, orderNumber, email });
      }
    } catch {
      dispatch({ type: 'lookup-failed', message: NETWORK_ERROR, orderNumber, email });
    }
  }

  function collectItems(form) {
    const selections = [];
    form.querySelectorAll('input[name="line"]:checked').forEach((box) => {
      const index = Number(box.dataset.lineIndex);
      const quantity = Number(form.querySelector(`#return-qty-${index}`).value);
      selections.push({ id: state.view.lines[index].id, quantity });
    });
    return {
      selections,
      reason: form.querySelector('input[name="reason"]:checked')?.value ?? '',
      note: form.elements.note.value
    };
  }

  async function confirm() {
    if (state.submitting) {
      return;
    }
    dispatch({ type: 'submit-start' });
    try {
      const response = await fetchFn('/api/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber: state.orderNumber, email: state.email, items: state.selections, reason: state.reason, note: state.note })
      });
      const body = await readJson(response);
      if (response.ok && body.return) {
        dispatch({ type: 'submit-done', result: body.return });
      } else {
        dispatch({ type: 'submit-failed', message: body.error ?? NETWORK_ERROR, errors: body.errors ?? [] });
      }
    } catch {
      dispatch({ type: 'submit-failed', message: NETWORK_ERROR, errors: [] });
    }
  }

  container.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'return-lookup-form') {
      lookup(event.target);
    } else if (event.target.id === 'return-items-form') {
      dispatch({ type: 'items-submitted', ...collectItems(event.target) });
    }
  });

  container.addEventListener('change', (event) => {
    if (event.target.name === 'line') {
      const quantity = container.querySelector(`#return-qty-${event.target.dataset.lineIndex}`);
      quantity.disabled = !event.target.checked;
    }
  });

  container.addEventListener('click', (event) => {
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'continue' || action === 'edit') {
      dispatch({ type: action });
    } else if (event.target.closest('#return-confirm')) {
      confirm();
    }
  });

  render();
  return { getState: () => state };
}
