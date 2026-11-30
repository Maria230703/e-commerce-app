import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { getCheckoutSteps, hasEnteredCheckoutData, renderCheckoutStepsMarkup } from '../public/checkout-steps.js';
import { renderCartPageMarkup, renderPaymentPageMarkup } from '../public/payment-ui.js';
import { hasTranslation, translateText } from '../public/language.js';

const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const appJs = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const cart = [{ id: 4, name: 'Vaso Duna', price: 34, quantity: 1 }];
const rule = (selector) => {
  const start = css.indexOf(`\n${selector} {`);
  assert.ok(start >= 0, `regola CSS ${selector} assente`);
  return css.slice(start, css.indexOf('}', start));
};
const states = (steps) => steps.map(({ label, state, href }) => [label, state, href ?? null]);

/** §REQ:PSS-ACQS-985JD4 — "Carrello → Dati e pagamento → Conferma", con il passo corrente in grassetto e aria-current="step" */
test('PSS-985JD4: i tre passi hanno il passo corrente giusto in carrello, pagamento e conferma', () => {
  assert.deepEqual(states(getCheckoutSteps({ current: 'cart' })), [['Carrello', 'current', null], ['Dati e pagamento', 'upcoming', null], ['Conferma', 'upcoming', null]]);
  assert.deepEqual(states(getCheckoutSteps({ current: 'payment' })).map(([label, state]) => [label, state]), [['Carrello', 'completed'], ['Dati e pagamento', 'current'], ['Conferma', 'upcoming']]);
  assert.deepEqual(states(getCheckoutSteps({ current: 'confirmation' })).map(([label, state]) => [label, state]), [['Carrello', 'completed'], ['Dati e pagamento', 'completed'], ['Conferma', 'current']]);
});

/** §REQ:PSS-ACQS-985JD4 */
test('PSS-985JD4: il passo corrente ha aria-current="step" e il grassetto; il resto è a peso normale; le frecce non vengono lette', () => {
  const markup = renderCheckoutStepsMarkup(getCheckoutSteps({ current: 'payment' }));
  assert.match(markup, /<nav id="checkout-steps" class="checkout-steps" aria-label="Passi dell'acquisto">\s*<ol class="checkout-steps-list">/);
  assert.equal((markup.match(/aria-current="step"/g) ?? []).length, 1, 'un solo passo corrente');
  assert.match(markup, /<li class="checkout-step is-current">\s*<span class="checkout-step-label" aria-current="step">Dati e pagamento<\/span>/);
  assert.equal((markup.match(/<span class="checkout-step-separator" aria-hidden="true">→<\/span>/g) ?? []).length, 2, 'due frecce tra tre passi');
  assert.match(rule('.checkout-step.is-current .checkout-step-label'), /font-weight: 700/, 'il grassetto, non solo il colore');
  assert.match(rule('.checkout-step-label'), /font-weight: 400/);
  assert.match(markup, /Carrello[\s\S]*Dati e pagamento[\s\S]*Conferma/);
});

/** §REQ:PSS-ACQS-9GX4Y7 — un passo completato è un collegamento solo se si torna senza perdere dati */
test('PSS-9GX4Y7: nel pagamento "Carrello" è un collegamento solo se non è stato inserito nulla', () => {
  const free = getCheckoutSteps({ current: 'payment', hasEnteredData: false });
  assert.deepEqual(states(free)[0], ['Carrello', 'completed', '/carrello']);
  const withData = getCheckoutSteps({ current: 'payment', hasEnteredData: true });
  assert.deepEqual(states(withData)[0], ['Carrello', 'completed', null], 'con dati inseriti non è più un collegamento');
  assert.match(renderCheckoutStepsMarkup(free), /<a class="checkout-step-label" href="\/carrello">Carrello<\/a>/);
  assert.doesNotMatch(renderCheckoutStepsMarkup(withData), /<a /);
  assert.deepEqual(getCheckoutSteps({ current: 'cart' }).filter(({ href }) => href), [], 'nel carrello nessun passo da toccare');
  for (const hasEnteredData of [false, true]) {
    assert.deepEqual(getCheckoutSteps({ current: 'confirmation', hasEnteredData }).filter(({ href }) => href), [], 'dopo la conferma nessun passo è un collegamento');
  }
});

/** §REQ:PSS-ACQS-9GX4Y7 */
test('PSS-9GX4Y7: i dati inseriti sono indirizzo, coupon scritto o metodo scelto; il prefisso di partenza e l\'indirizzo vuoto non contano', () => {
  const empty = { shippingAddress: {}, couponInput: '', selectedPaymentMethod: '' };
  assert.equal(hasEnteredCheckoutData(empty), false);
  assert.equal(hasEnteredCheckoutData({ ...empty, shippingAddress: { phonePrefix: '+39', name: '  ' } }), false);
  assert.equal(hasEnteredCheckoutData({ ...empty, shippingAddress: { name: 'Maria' } }), true);
  assert.equal(hasEnteredCheckoutData({ ...empty, shippingAddress: { phonePrefix: '+34' } }), true, 'un prefisso diverso da quello di partenza è una scelta');
  assert.equal(hasEnteredCheckoutData({ ...empty, couponInput: 'FirstPurchase' }), true);
  assert.equal(hasEnteredCheckoutData({ ...empty, selectedPaymentMethod: 'card' }), true);
});

/** §REQ:PSS-ACQS-985JD4 — l'indicatore sta in alto nel carrello e nel pagamento (anche dopo la conferma) */
test('PSS-985JD4: carrello e pagamento mostrano l\'indicatore in cima; il pagamento lo aggiorna mentre si scrive', () => {
  const cartPage = renderCartPageMarkup(cart);
  assert.match(cartPage, /<section class="cart-page">\s*<nav id="checkout-steps"[\s\S]*?aria-current="step">Carrello</);
  const paymentPage = renderPaymentPageMarkup({ items: cart });
  assert.match(paymentPage, /<section class="payment-page" aria-labelledby="page-title">\s*<nav id="checkout-steps"[\s\S]*?aria-current="step">Dati e pagamento</);
  assert.match(paymentPage, /<a class="checkout-step-label" href="\/carrello">Carrello<\/a>/, 'senza dati, Carrello è un collegamento');
  assert.doesNotMatch(renderPaymentPageMarkup({ items: cart, hasEnteredData: true }), /<a class="checkout-step-label"/);
  const confirmation = renderPaymentPageMarkup({ items: cart, stage: 'confirmation', errors: { orderNumber: 'A', orderStatus: 'Confermato', totalCents: 100 } });
  assert.match(confirmation, /aria-current="step">Conferma</);
  assert.doesNotMatch(confirmation, /<a class="checkout-step-label"/);
  assert.match(appJs, /function refreshCheckoutSteps\(\) \{/);
  assert.match(appJs, /state\.shippingAddress\[input\.name\] = input\.value;\s*refreshCheckoutSteps\(\);/);
  assert.match(appJs, /state\.couponInput = couponInput\.value;\s*state\.couponMessage = '';\s*refreshCheckoutSteps\(\);/);
});

/** §REQ:PSS-ACQS-985JD4 */
test('PSS-985JD4: i testi dell\'indicatore sono tradotti in inglese e spagnolo', () => {
  for (const text of ['Dati e pagamento', 'Conferma', "Passi dell'acquisto"]) {
    assert.ok(hasTranslation(text), `${text} senza traduzione`);
    assert.notEqual(translateText(text, 'eng'), text);
    assert.notEqual(translateText(text, 'esp'), text);
  }
  assert.equal(translateText('Dati e pagamento', 'eng'), 'Details and payment');
  assert.equal(translateText('Conferma', 'esp'), 'Confirmación');
});
