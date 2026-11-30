// §REQ:PSS-ACQS-985JD4, §REQ:PSS-ACQS-9GX4Y7 — "Carrello → Dati e pagamento → Conferma" nel carrello e nel pagamento.

const STEPS = [
  { key: 'cart', label: 'Carrello', href: '/carrello' },
  { key: 'payment', label: 'Dati e pagamento', href: '/pagamento' },
  { key: 'confirmation', label: 'Conferma' }
];

const DEFAULT_PHONE_PREFIX = '+39';

/**
 * I passi con il loro stato (current, completed, upcoming). Un passo completato ha un `href` solo se si può
 * tornarci senza perdere i dati inseriti: dopo la conferma l'ordine è fatto e nessun passo si può toccare.
 */
export function getCheckoutSteps({ current, hasEnteredData = false }) {
  const currentIndex = STEPS.findIndex(({ key }) => key === current);
  return STEPS.map((step, index) => {
    const state = index < currentIndex ? 'completed' : index === currentIndex ? 'current' : 'upcoming';
    const canGoBack = state === 'completed' && current !== 'confirmation' && !hasEnteredData && step.href;
    return { key: step.key, label: step.label, state, ...(canGoBack ? { href: step.href } : {}) };
  });
}

/** Ci sono dati che andrebbero persi tornando al carrello: indirizzo scritto, coupon digitato o metodo scelto. */
export function hasEnteredCheckoutData({ shippingAddress = {}, couponInput = '', selectedPaymentMethod = '' }) {
  const addressTouched = Object.entries(shippingAddress).some(([field, value]) => {
    const text = String(value ?? '').trim();
    return field === 'phonePrefix' ? text !== '' && text !== DEFAULT_PHONE_PREFIX : text !== '';
  });
  return addressTouched || String(couponInput).trim() !== '' || selectedPaymentMethod !== '';
}

export function renderCheckoutStepsMarkup(steps, { id = 'checkout-steps', label = "Passi dell'acquisto" } = {}) {
  const items = steps.map(({ label, state, href }, index) => {
    const content = state === 'current'
      ? `<span class="checkout-step-label" aria-current="step">${label}</span>`
      : href
        ? `<a class="checkout-step-label" href="${href}">${label}</a>`
        : `<span class="checkout-step-label">${label}</span>`;
    const separator = index < steps.length - 1 ? '\n        <span class="checkout-step-separator" aria-hidden="true">→</span>' : '';
    return `
      <li class="checkout-step is-${state}">
        ${content}${separator}
      </li>`;
  }).join('');

  return `
    <nav id="${id}" class="checkout-steps" aria-label="${label}">
      <ol class="checkout-steps-list">${items}
      </ol>
    </nav>
  `;
}
