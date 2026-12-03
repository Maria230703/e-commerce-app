import {
  CATEGORIES,
  PRODUCTS,
  filterProducts,
  formatCurrency,
  formatCurrencyCents,
  calculateCartTotalCents,
  transitionCatalogView,
  getFreeShippingProgress
} from '/catalog-logic.js';
import { PRODUCT_GALLERY_IMAGES, renderProductDetailMarkup, stepGalleryIndex } from '/product-detail.js';
import { renderAddToCartButton } from '/cart-ui.js';
import { initLookScene, renderLookScene } from '/look-scene.js';
import {
  describeFrameSelection,
  INITIAL_FRAME_SELECTION,
  validateFramePhoto
} from '/frame-logic.js';
import { renderFrameConfiguratorMarkup } from '/frame-configurator.js';
import { validateCardPayment, validatePaymentSubmission } from '/payment-logic.js';
import { renderCartPageMarkup, renderPaymentPageMarkup } from '/payment-ui.js?v=20261026-cart-quantity-order-1';
import {
  calculateDiscountedCartTotals,
  COUPON_CODE,
  copyCouponCode,
  isCouponButtonVisible,
  validateCouponCode
} from '/coupon-logic.js';
import {
  changeCartQuantity,
  createFrameCartItem,
  getCartItemCount,
  getFrameCartId,
  isItemInCart,
  persistCart as saveCart,
  restoreCart,
  toggleProductInCart as toggleCartProduct
} from '/cart-logic.js';
import {
  FAVORITES_STORAGE_KEY,
  readFavoriteIds,
  renderFavoriteButtonMarkup,
  renderFavoritesMarkup,
  renderFavoritesToolbarMarkup,
  toggleFavoriteId
} from '/favorites.js?v=20261026-favorites-heart-1';
import { getCheckoutSteps, hasEnteredCheckoutData, renderCheckoutStepsMarkup } from '/checkout-steps.js';
import {
  addAllFavoritesToCart,
  formatAddedCountMessage,
  getFavoritesMissingFromCart,
  moveCartItemToFavorites,
  undoMoveToFavorites
} from '/cart-favorites-logic.js';
import { createCartNotice } from '/cart-notice.js';
import { RETURN_PREFILL_KEY } from '/returns-logic.js';
import { renderReturnsInfoMarkup } from '/returns-ui.js';
import { initReturnForm } from '/return-form.js';
import { getPageBack } from '/page-back.js';
import { buildCatalogSearchUrl, readSearchQuery } from '/search-logic.js';
import { initLanguage } from '/language.js';
import { initTheme } from '/theme.js';

const state = {
  products: PRODUCTS,
  search: '',
  category: 'all',
  sort: 'featured',
  selectedProductId: null,
  selectedProductSource: 'catalog',
  selectedProductImageIndex: 0,
  frameSelection: { ...INITIAL_FRAME_SELECTION },
  framePhoto: null,
  framePhotoError: '',
  favoriteIds: readFavoriteIds(window.localStorage, PRODUCTS),
  cart: restoreCart(window.localStorage, PRODUCTS),
  selectedPaymentMethod: '',
  shippingAddress: {},
  paymentErrors: {},
  paymentStage: 'form',
  returnStep: 'lookup',
  orderSubmitting: false,
  couponCode: window.localStorage.getItem('e-commerce-coupon') ?? '',
  couponInput: '',
  couponMessage: ''
};

const isFavoritesPage = window.location.pathname === '/preferiti';
const isFrameConfiguratorPage = window.location.pathname === '/configuratore-cornice';
const isCartPage = window.location.pathname === '/carrello';
const isPaymentPage = window.location.pathname === '/pagamento';
const isReturnsInfoPage = window.location.pathname === '/resi';
const isReturnFormPage = window.location.pathname === '/reso';
const isLandingPage = window.location.pathname === '/' || window.location.pathname === '/scopri';
document.body.classList.toggle('landing-page', isLandingPage);
const pageTitle = document.querySelector('#page-title');
const layout = document.querySelector('.layout');
const lookSceneContainer = document.querySelector('#look-scene-container');
const productList = document.querySelector('#product-list');
const cartPanel = document.querySelector('.cart-panel');
const categoryFilters = document.querySelector('#category-filters');
const categoryControls = document.querySelector('#category-controls');
const frameConfiguratorLink = document.querySelector('#frame-configurator-link');
const toolbar = document.querySelector('.toolbar');
const pageBackEl = document.querySelector('#page-back');
const pageBackTextEl = document.querySelector('#page-back-text');
const searchInput = document.querySelector('#search-input');
const sortSelect = document.querySelector('#sort-select');
const cartItems = document.querySelector('#cart-items');
const subtotalEl = document.querySelector('#subtotal');
const shippingEl = document.querySelector('#shipping');
const freeShippingEl = document.querySelector('#free-shipping');
const totalEl = document.querySelector('#total');
const cartCountEl = document.querySelector('#cart-count');
const itemsCountEl = document.querySelector('#items-count');
const favoritesCountEl = document.querySelector('#favorites-count');
const checkoutButton = document.querySelector('#cart-checkout-button');
const couponCodeEl = document.querySelector('#coupon-code');
const couponTooltipEl = document.querySelector('#coupon-tooltip');
const couponTooltipTextEl = document.querySelector('#coupon-tooltip-text');
const couponCheckEl = document.querySelector('#coupon-tooltip-check');
const couponLiveEl = document.querySelector('#coupon-live');

function persistCart() {
  saveCart(window.localStorage, state.cart);
}

function parseCartItemId(value) {
  return value.startsWith('frame:') ? value : Number(value);
}

function refreshCurrentCartView() {
  renderCart();
  if (isCartPage) {
    renderCartPage();
  } else if (isFrameConfiguratorPage) {
    renderFrameConfiguratorPage();
  } else if (!isPaymentPage && !isFavoritesPage) {
    renderProducts();
  }
}

function setCartQuantity(productId, change) {
  if (!isItemInCart(state.cart, productId)) {
    return;
  }

  state.cart = changeCartQuantity(state.cart, productId, change);
  persistCart();
  refreshCurrentCartView();
}

function renderFavoriteCount() {
  favoritesCountEl.textContent = String(state.favoriteIds.length);
  favoritesCountEl.hidden = state.favoriteIds.length === 0; // §REQ:TSTT-25XBT9
}

// §REQ:PRFR-BSO-040, §REQ:PRFR-BSO-050, §REQ:PRFR-BSO-070
function renderFavoritesPage() {
  pageTitle.textContent = 'Preferiti';
  frameConfiguratorLink.hidden = true;
  lookSceneContainer.hidden = true;
  toolbar.hidden = true;
  categoryControls.hidden = true;
  cartPanel.hidden = true;
  layout.classList.add('cart-panel-hidden');
  productList.classList.remove('product-detail-list');
  const favoriteProducts = state.products.filter((product) => state.favoriteIds.includes(product.id));
  productList.innerHTML = `
    <div class="favorites-page">
      ${renderFavoritesToolbarMarkup(getFavoritesMissingFromCart({ cart: state.cart, favoriteProducts }).length)}
      ${renderFavoritesMarkup(favoriteProducts, PRODUCT_GALLERY_IMAGES, (id) => isItemInCart(state.cart, id))}
    </div>
  `;

  // §REQ:PRFR-E-CRRL-365ZZ2 — stesso pulsante, stessa funzione e stesso stato delle card del catalogo
  productList.querySelectorAll('.favorite-row .add-button').forEach((button) => {
    button.addEventListener('click', () => {
      const product = state.products.find((item) => item.id === Number(button.dataset.productId));
      if (!product) {
        return;
      }
      toggleProductInCart(product);
      renderFavoritesPage();
    });
  });

  // §REQ:PRFR-E-CRRL-5R2BYC — il cuore diventa trasparente, poi la riga sparisce e l'articolo esce dai preferiti (il carrello non cambia)
  productList.querySelectorAll('.favorite-row .favorite-button').forEach((button) => {
    button.addEventListener('click', () => {
      const product = state.products.find((item) => item.id === Number(button.dataset.favoriteProductId));
      const row = button.closest('.favorite-row');
      if (!product || !row || row.classList.contains('is-removing')) {
        return;
      }
      button.outerHTML = renderFavoriteButtonMarkup(product, false);
      row.classList.add('is-removing');
      window.setTimeout(() => {
        toggleFavorite(product.id);
        renderFavoritesPage();
      }, 350);
    });
  });

  // §REQ:PRFR-E-CRRL-2YUAWD — aggiunge solo gli articoli mancanti, senza togliere nulla dai preferiti
  productList.querySelector('#add-all-button')?.addEventListener('click', () => {
    const { cart, addedCount } = addAllFavoritesToCart({ cart: state.cart, favoriteProducts });
    state.cart = cart;
    persistCart();
    renderCart();
    cartNotice.show(formatAddedCountMessage(addedCount));
    renderFavoritesPage();
  });

  productList.querySelectorAll('.favorite-item').forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedProductId = Number(button.dataset.productId);
      state.selectedProductSource = 'favorites';
      state.selectedProductImageIndex = 0;
      renderProducts();
    });
  });
}

// §REQ:PRFR-BSO-010, §REQ:PRFR-BSO-020, §REQ:PRFR-BSO-030, §REQ:PRFR-BSO-080
// §REQ:PRFR-E-CRRL-62BSED — cuore del catalogo e della scheda, "Salva nei preferiti" e il suo "Annulla" passano tutti da qui
function applyFavoriteIds(nextIds) {
  state.favoriteIds = nextIds;
  window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(state.favoriteIds));
  renderFavoriteCount();
}

function toggleFavorite(productId) {
  applyFavoriteIds(toggleFavoriteId(state.favoriteIds, productId));
  renderProducts();
}

function renderCategoryFilters() {
  categoryFilters.innerHTML = `${CATEGORIES.map(
    (category) => `
      <button
        type="button"
        class="filter-chip ${state.category === category.value ? 'active' : ''}"
        data-category="${category.value}"
        aria-pressed="${state.category === category.value}"
      >
        <span>${category.label}</span>
      </button>
    `
  ).join('')}
  `;

  categoryFilters.querySelectorAll('.filter-chip').forEach((button) => {
    button.addEventListener('click', () => {
      state.category = button.dataset.category;
      renderCategoryFilters();
      renderProducts();
    });
  });
}

// §REQ:STMP-DLL-PRPR-FOTO-JUL-020, §REQ:STMP-DLL-PRPR-FOTO-JUL-030, §REQ:STMP-DLL-PRPR-FOTO-JUL-040 — caricamento e validazione
// §REQ:STMP-DLL-PRPR-FOTO-JUL-080 — la foto resta cambiando le scelte · §REQ:STMP-DLL-PRPR-FOTO-JUL-090 — sostituzione
// §REQ:STMP-DLL-PRPR-FOTO-JUL-100 — Rimuovi foto
function renderFrameConfiguratorPage() {
  pageTitle.textContent = 'Crea la tua cornice';
  frameConfiguratorLink.hidden = true;
  lookSceneContainer.hidden = true;
  toolbar.hidden = true;
  categoryControls.hidden = true;
  cartPanel.hidden = true;
  layout.classList.add('frame-configurator-layout');
  productList.classList.add('frame-configurator-container');
  productList.innerHTML = renderFrameConfiguratorMarkup(
    state.frameSelection,
    state.framePhoto,
    state.framePhotoError
  );

  productList.querySelectorAll('.frame-option').forEach((button) => {
    button.addEventListener('click', () => {
      const group = button.dataset.frameOption;
      state.frameSelection[group] = button.dataset.frameValue;
      renderFrameConfiguratorPage();
    });
  });

  const photoInput = productList.querySelector('.frame-photo-input');
  productList.querySelector('.frame-upload-photo').addEventListener('click', () => {
    photoInput.click();
  });

  photoInput.addEventListener('change', () => {
    const [file] = photoInput.files;

    if (!file) {
      return;
    }

    const validationError = validateFramePhoto(file);

    if (validationError) {
      state.framePhotoError = validationError;
      renderFrameConfiguratorPage();
      return;
    }

    if (state.framePhoto) {
      URL.revokeObjectURL(state.framePhoto.url);
    }

    state.framePhoto = {
      name: file.name,
      url: URL.createObjectURL(file)
    };
    state.framePhotoError = '';
    renderFrameConfiguratorPage();
  });

  productList.querySelector('.frame-remove-photo')?.addEventListener('click', () => {
    URL.revokeObjectURL(state.framePhoto.url);
    state.framePhoto = null;
    state.framePhotoError = '';
    renderFrameConfiguratorPage();
  });

  const frameId = getFrameCartId(state.frameSelection);
  const frameInCart = isItemInCart(state.cart, frameId);
  const addFrameButton = productList.querySelector('.frame-add-button');
  addFrameButton.classList.toggle('is-added', frameInCart);
  addFrameButton.innerHTML = frameInCart
    ? '<svg class="add-button-check" aria-hidden="true" viewBox="0 0 16 16" focusable="false"><path d="m3 8 3.2 3.2L13 4.5"/></svg><span>Aggiunto al carrello</span>'
    : 'Aggiungi al carrello';
  addFrameButton.setAttribute('aria-label', frameInCart
    ? 'Rimuovi cornice su misura dal carrello'
    : 'Aggiungi cornice su misura al carrello');
  addFrameButton.setAttribute('aria-pressed', String(frameInCart));
  addFrameButton.addEventListener('click', () => {
    const selection = { ...state.frameSelection };
    const id = getFrameCartId(selection);
    const existingItem = state.cart.find((item) => item.id === id);
    if (existingItem) {
      state.cart = state.cart.filter((item) => item.id !== id);
    } else {
      state.cart.push(createFrameCartItem(selection, state.framePhoto));
      cartNotice.show();
    }
    persistCart();
    renderCart();
    renderFrameConfiguratorPage();
  });
}

// §REQ:RESI-E-RCSS-4AZRKU — pagina "Resi e recesso"
function renderReturnsInfoPage() {
  pageTitle.textContent = 'Resi e recesso';
  frameConfiguratorLink.hidden = true;
  lookSceneContainer.hidden = true;
  toolbar.hidden = true;
  categoryControls.hidden = true;
  cartPanel.hidden = true;
  layout.classList.add('payment-layout');
  productList.classList.add('payment-page-container');
  productList.innerHTML = renderReturnsInfoMarkup();
}

// §REQ:RESI-E-RCSS-2EQ783 — pagina "Richiedi un reso": il modulo a passi sta sotto l'unico titolo
let returnForm = null;

function renderReturnFormPage() {
  pageTitle.textContent = 'Richiedi un reso';
  frameConfiguratorLink.hidden = true;
  lookSceneContainer.hidden = true;
  toolbar.hidden = true;
  categoryControls.hidden = true;
  cartPanel.hidden = true;
  layout.classList.add('payment-layout');
  productList.classList.add('payment-page-container');
  productList.removeAttribute('aria-live');
  if (returnForm) {
    return;
  }
  productList.innerHTML = '<div id="return-form-root" class="return-form-root"></div>';
  returnForm = initReturnForm({
    container: productList.querySelector('#return-form-root'),
    onStepChange: (step) => {
      state.returnStep = step;
      syncPageBack();
    }
  });
}

// §REQ:RESI-E-RCSS-98NW3A — dalla conferma d'ordine, "Richiedi un reso" porta il numero d'ordine nel modulo senza metterlo nell'indirizzo
productList.addEventListener('click', (event) => {
  const link = event.target.closest('[data-return-order]');
  if (link) {
    window.sessionStorage.setItem(RETURN_PREFILL_KEY, link.dataset.returnOrder);
  }
});

function renderCartPage() {
  pageTitle.textContent = 'Il tuo carrello';
  frameConfiguratorLink.hidden = true;
  lookSceneContainer.hidden = true;
  toolbar.hidden = true;
  categoryControls.hidden = true;
  cartPanel.hidden = true;
  layout.classList.add('payment-layout');
  productList.classList.add('payment-page-container');
  productList.innerHTML = renderCartPageMarkup(state.cart, state.couponCode, state.favoriteIds);

  productList.querySelectorAll('[data-cart-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const productId = parseCartItemId(button.dataset.productId);
      if (button.dataset.cartAction === 'save') {
        saveCartRowToFavorites(productId);
      } else if (button.dataset.cartAction === 'remove') {
        state.cart = state.cart.filter(({ id }) => id !== productId);
        persistCart();
        renderCart();
        renderCartPage();
      } else {
        setCartQuantity(productId, button.dataset.cartAction === 'increase' ? 1 : -1);
      }
    });
  });
}

/** §REQ:CPN-DI-SCNT-QAD-020, §REQ:CPN-DI-SCNT-QAD-030 */
function renderCouponAvailability(subtotalCents) {
  const hasEligibleSubtotal = isCouponButtonVisible(subtotalCents);
  if (state.couponCode && (!hasEligibleSubtotal || validateCouponCode(state.couponCode, subtotalCents))) {
    state.couponCode = '';
    window.localStorage.removeItem('e-commerce-coupon');
  }
  if (!hasEligibleSubtotal) {
    state.couponEntryOpen = false;
    state.couponMessage = '';
  }

}

function showOrderConfirmation(order) {
  state.cart = [];
  persistCart();
  renderCart();
  state.paymentStage = 'confirmation';
  state.paymentErrors = {
    orderNumber: order.number,
    orderStatus: order.status,
    totalCents: order.totalCents,
    customerName: order.address.name,
    customerSurname: order.address.surname,
    customerAddress: order.address.address,
    customerPostalCode: order.address.postalCode,
    customerCity: order.address.city,
    customerPhonePrefix: order.address.phonePrefix,
    customerPhone: order.address.phone,
    customerEmail: order.address.email,
    bankTransfer: order.paymentMethod === 'bank-transfer'
  };
  renderPaymentPage();
}

async function createOrder(paymentMethod) {
  if (state.orderSubmitting) {
    return;
  }

  state.orderSubmitting = true;
  state.paymentErrors = {};

  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: state.cart.map(({ id, quantity, frameSelection, framePhotoName }) => ({
          id,
          quantity,
          frameSelection,
          framePhotoName
        })),
        address: state.shippingAddress,
        paymentMethod,
        couponCode: state.couponCode
      })
    });
    const result = await response.json();

    if (!response.ok) {
      state.orderSubmitting = false;
      state.paymentErrors.request = result.error || 'Non è stato possibile salvare l’ordine. Riprova.';
      state.paymentStage = 'form';
      renderPaymentPage();
      return;
    }

    showOrderConfirmation(result.order);
  } catch {
    state.orderSubmitting = false;
    state.paymentErrors.request = 'Non è stato possibile contattare il server. Riprova.';
    state.paymentStage = 'form';
    renderPaymentPage();
  }
}

// §REQ:TSTT-9WNNH7 — un solo pulsante di ritorno, sopra il titolo, con la destinazione nel testo
let currentPageBack = null;

function syncPageBack() {
  pageTitle.hidden = false;
  const page = isFavoritesPage ? 'favorites' : isFrameConfiguratorPage ? 'frame' : isCartPage ? 'cart' : isPaymentPage ? 'payment' : isReturnsInfoPage ? 'returns' : isReturnFormPage ? 'return-form' : 'catalog';
  currentPageBack = getPageBack({
    page,
    hasSelectedProduct: state.selectedProductId !== null,
    productSource: state.selectedProductSource,
    paymentStage: state.paymentStage,
    returnStep: state.returnStep
  });
  pageBackEl.hidden = !currentPageBack;
  if (currentPageBack) {
    pageBackTextEl.textContent = currentPageBack.label;
    pageBackEl.setAttribute('href', currentPageBack.href);
  }
}

pageBackEl.addEventListener('click', (event) => {
  if (currentPageBack?.action !== 'close-product') {
    return;
  }
  event.preventDefault();
  if (state.selectedProductSource === 'favorites') { // §REQ:PRFR-BSO-060
    state.selectedProductId = null;
    state.selectedProductSource = 'catalog';
    renderProducts();
    return;
  }

  Object.assign(state, transitionCatalogView(state, { type: 'back-to-catalog' })); // §REQ:SCHD-PRDT-MQI-020, §REQ:SCHD-PRDT-MQI-030
  renderProducts();
});

// §REQ:PSS-ACQS-9GX4Y7 — "Carrello" è un collegamento solo finché non c'è nulla da perdere: si aggiorna mentre si scrive
function refreshCheckoutSteps() {
  const nav = productList.querySelector('#checkout-steps');
  if (!nav) {
    return;
  }
  nav.outerHTML = renderCheckoutStepsMarkup(getCheckoutSteps({
    current: state.paymentStage === 'confirmation' ? 'confirmation' : 'payment',
    hasEnteredData: hasEnteredCheckoutData(state)
  }));
}

function renderPaymentPage() {
  syncPageBack();
  pageTitle.textContent = 'Pagamento';
  frameConfiguratorLink.hidden = true;
  lookSceneContainer.hidden = true;
  toolbar.hidden = true;
  categoryControls.hidden = true;
  cartPanel.hidden = true;
  layout.classList.add('payment-layout');
  productList.classList.add('payment-page-container');
  productList.innerHTML = renderPaymentPageMarkup({
    items: state.cart,
    selectedMethod: state.selectedPaymentMethod,
    errors: state.paymentErrors,
    stage: state.paymentStage,
    address: state.shippingAddress,
    couponCode: state.couponCode,
    couponInput: state.couponInput,
    couponError: state.couponMessage,
    hasEnteredData: hasEnteredCheckoutData(state)
  });

  if (state.paymentStage === 'confirmation' || !state.cart.length) {
    return;
  }

  const form = productList.querySelector('#payment-form');
  if (form) {
    const couponForm = productList.querySelector('#payment-coupon-form');
    const couponInput = couponForm.querySelector('[name="couponCode"]');
    couponForm.addEventListener('input', () => {
      state.couponInput = couponInput.value;
      state.couponMessage = '';
      refreshCheckoutSteps();
    });
    couponForm.addEventListener('submit', (event) => {
      event.preventDefault();
      state.couponInput = couponInput.value;
      const subtotalCents = calculateCartTotalCents(state.cart).subtotalCents;
      const error = validateCouponCode(state.couponInput, subtotalCents);
      if (error) {
        state.couponMessage = error;
        renderPaymentPage();
        return;
      }

      state.couponCode = COUPON_CODE;
      state.couponInput = COUPON_CODE;
      state.couponMessage = '';
      window.localStorage.setItem('e-commerce-coupon', COUPON_CODE);
      renderPaymentPage();
    });
    productList.querySelector('#coupon-remove')?.addEventListener('click', () => {
      state.couponCode = '';
      state.couponInput = '';
      state.couponMessage = '';
      window.localStorage.removeItem('e-commerce-coupon');
      renderPaymentPage();
    });

    form.querySelectorAll('#shipping-name, #shipping-surname, #shipping-address, #shipping-city, #shipping-postalCode, #shipping-phonePrefix, #shipping-phone, #shipping-email').forEach((input) => {
      const updateShippingAddress = () => {
        state.shippingAddress[input.name] = input.value;
        refreshCheckoutSteps();
        const fieldErrors = validateShippingAddress(state.shippingAddress);
        const error = input.id === 'shipping-phonePrefix'
          ? form.querySelector('#shipping-phone-prefix-error')
          : form.querySelector(`#${input.id === 'shipping-phone' ? 'shipping-phone-error' : input.id} + [role="alert"]`);
        if (error) {
          const errorMessage = input.name === 'phonePrefix' ? fieldErrors.phonePrefix : fieldErrors[input.name];
          error.textContent = errorMessage ?? '';
          error.hidden = !errorMessage;
        }
      };
      input.addEventListener('input', updateShippingAddress);
      input.addEventListener('change', updateShippingAddress);
    });

    form.querySelectorAll('input[name="paymentMethod"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        state.selectedPaymentMethod = radio.value;
        state.paymentErrors = {};
        renderPaymentPage();
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      state.shippingAddress = {
        name: formData.get('name')?.toString() ?? '',
        surname: formData.get('surname')?.toString() ?? '',
        address: formData.get('address')?.toString() ?? '',
        city: formData.get('city')?.toString() ?? '',
        postalCode: formData.get('postalCode')?.toString() ?? '',
        phonePrefix: formData.get('phonePrefix')?.toString() ?? '',
        phone: formData.get('phone')?.toString() ?? '',
        email: formData.get('email')?.toString() ?? ''
      };
      state.selectedPaymentMethod = formData.get('paymentMethod')?.toString() ?? '';
      state.paymentErrors = validatePaymentSubmission(state.shippingAddress, state.selectedPaymentMethod);

      if (Object.keys(state.paymentErrors).length > 0) {
        renderPaymentPage();
        return;
      }

      if (state.selectedPaymentMethod === 'card') {
        const cardError = validateCardPayment({
          number: formData.get('cardNumber')?.toString() ?? '',
          expiry: formData.get('cardExpiry')?.toString() ?? '',
          code: formData.get('cardCode')?.toString() ?? ''
        });
        if (cardError) {
          const alert = form.querySelector('.payment-card-general-error');
          alert.textContent = cardError;
          alert.hidden = false;
          return;
        }
        createOrder('card');
      } else if (state.selectedPaymentMethod === 'paypal') {
        state.paymentStage = 'paypal-approval';
        renderPaymentPage();
      } else {
        createOrder('bank-transfer');
      }
    });
  }

  productList.querySelector('.paypal-approve')?.addEventListener('click', () => {
    createOrder('paypal');
  });
}

function renderProducts() {
  syncPageBack();
  renderCouponAvailability(calculateCartTotalCents(state.cart).subtotalCents);

  if (
    isFavoritesPage &&
    state.selectedProductId !== null
  ) {
    const product = state.products.find((item) => item.id === state.selectedProductId);
    if (product) {
      lookSceneContainer.hidden = true;
      frameConfiguratorLink.hidden = true;
      renderProductDetail(product);
      return;
    }
    state.selectedProductId = null;
  }

  if (isFavoritesPage) {
    renderFavoritesPage();
    return;
  }

  if (isReturnsInfoPage) {
    renderReturnsInfoPage();
    return;
  }

  if (isReturnFormPage) {
    renderReturnFormPage();
    return;
  }

  if (isFrameConfiguratorPage) {
    renderFrameConfiguratorPage();
    return;
  }

  if (isCartPage) {
    renderCartPage();
    return;
  }

  if (isPaymentPage) {
    renderPaymentPage();
    return;
  }

  if (state.selectedProductId !== null) {
    const product = state.products.find((item) => item.id === state.selectedProductId);

    if (product) {
      lookSceneContainer.hidden = true;
      frameConfiguratorLink.hidden = true;
      renderProductDetail(product);
      return;
    }

    state.selectedProductId = null;
  }

  pageTitle.textContent = 'Scopri';
  frameConfiguratorLink.hidden = false;
  productList.classList.remove('product-detail-list');
  // §REQ:CMPR-IL-LOOK-JMT-040 — tornando dalla scheda la scena è di nuovo visibile su Scopri
  lookSceneContainer.hidden = false;
  toolbar.hidden = false;
  categoryControls.hidden = false;
  // §REQ:CRRL-RGH-E-QNTT-KWT-020 — il riepilogo non compare in Scopri
  cartPanel.hidden = true;
  layout.classList.add('cart-panel-hidden');
  layout.classList.remove('frame-configurator-layout');
  productList.classList.remove('frame-configurator-container');

  const filteredProducts = filterProducts(state.products, {
    search: state.search,
    category: state.category,
    sort: state.sort
  });

  if (!filteredProducts.length) {
    productList.innerHTML = '<div class="empty-cart">Nessun prodotto trovato con i filtri correnti.</div>';
    return;
  }

  productList.innerHTML = filteredProducts.map((product) => {
    const mainImage = PRODUCT_GALLERY_IMAGES[product.id]?.[0];

    return `
      <article class="product-card">
        <button class="product-detail-button" type="button" data-product-id="${product.id}">
          <div class="product-image" data-product-id="${product.id}">
            ${mainImage ? `<img src="${encodeURI(mainImage)}" alt="">` : ''}
          </div>
          <div class="product-body">
            <div class="product-top">
              <span class="badge">${product.badge}</span>
            </div>
            <h3>${product.name}</h3>
            <p>${product.description}</p>
          </div>
        </button>
        <div class="product-footer">
          <span class="price">${formatCurrency(product.price)}</span>
          <div class="product-footer-actions">
            ${renderAddToCartButton(product, isItemInCart(state.cart, product.id))}
            ${renderFavoriteButtonMarkup(product, state.favoriteIds.includes(product.id))}
          </div>
        </div>
      </article>
    `;
  }).join('');

  productList.querySelectorAll('.product-detail-button').forEach((button) => {
    button.addEventListener('click', () => {
      Object.assign(
        state,
        transitionCatalogView(state, {
          type: 'open-product',
          productId: Number(button.dataset.productId)
        })
      );
      state.selectedProductSource = 'catalog';
      state.selectedProductImageIndex = 0;
      renderProducts();
    });
  });

  productList.querySelectorAll('.add-button').forEach((button) => {
    button.addEventListener('click', () => {
      const productId = parseCartItemId(button.dataset.productId);
      const product = state.products.find((item) => item.id === productId);

      if (!product) {
        return;
      }

      toggleProductInCart(product);
      renderProducts();
    });
  });

  productList.querySelectorAll('.favorite-button').forEach((button) => {
    button.addEventListener('click', () => {
      toggleFavorite(Number(button.dataset.favoriteProductId));
    });
  });
}

function openProduct(productId) {
  Object.assign(
    state,
    transitionCatalogView(state, {
      type: 'open-product',
      productId
    })
  );
  state.selectedProductSource = 'catalog';
  state.selectedProductImageIndex = 0;
  renderProducts();
}

function renderProductDetail(product) {
  pageTitle.hidden = true; // §REQ:SCHD-PRDT-MQI-010 — il nome è l'h1 della scheda, nella colonna di destra
  productList.classList.add('product-detail-list');
  toolbar.hidden = true;
  categoryControls.hidden = true;

  productList.innerHTML = renderProductDetailMarkup(
    product,
    state.favoriteIds.includes(product.id),
    isItemInCart(state.cart, product.id),
    state.selectedProductImageIndex
  );

  const galleryImages = PRODUCT_GALLERY_IMAGES[product.id] ?? [];
  const selectGalleryImage = (index) => {
    if (!galleryImages.length) {
      return;
    }

    state.selectedProductImageIndex = stepGalleryIndex(index, 0, galleryImages.length); // §REQ:GLLR-IMMG-NNT-040
    const mainImage = productList.querySelector('[data-gallery-main-image]');
    mainImage.src = encodeURI(galleryImages[state.selectedProductImageIndex]);
    mainImage.alt = `${product.name}, foto ${state.selectedProductImageIndex + 1} di ${galleryImages.length}`;

    productList.querySelectorAll('[data-gallery-index]').forEach((thumbnail) => {
      const selected = Number(thumbnail.dataset.galleryIndex) === state.selectedProductImageIndex;
      thumbnail.classList.toggle('is-selected', selected);
      thumbnail.setAttribute('aria-pressed', String(selected));
    });
  };

  productList.querySelectorAll('[data-gallery-action]').forEach((button) => {
    button.addEventListener('click', () => {
      const direction = button.dataset.galleryAction === 'next' ? 1 : -1;
      selectGalleryImage(state.selectedProductImageIndex + direction);
    });
  });

  productList.querySelectorAll('[data-gallery-index]').forEach((button) => {
    button.addEventListener('click', () => {
      selectGalleryImage(Number(button.dataset.galleryIndex));
    });
  });

  productList.querySelector('.favorite-button').addEventListener('click', () => {
    toggleFavorite(product.id);
  });

  productList.querySelector('.product-detail-add-button').addEventListener('click', () => {
    toggleProductInCart(product);
    renderProductDetail(product);
  });
}

// §REQ:CRRL-RGH-E-QNTT-KWT-100 — la conferma "Aggiunto al carrello" compare solo quando un articolo viene aggiunto
const cartNotice = createCartNotice({
  element: document.querySelector('#cart-notice'),
  textElement: document.querySelector('#cart-notice .cart-notice-text'),
  liveRegion: document.querySelector('#cart-notice-live')
});

// §REQ:PRFR-E-CRRL-5VKDD4, §REQ:PRFR-E-CRRL-9CN2TP — "Spostato nei preferiti" con "Annulla", per 5 secondi
let pendingMove = null;
const moveNotice = createCartNotice({
  element: document.querySelector('#move-notice'),
  liveRegion: document.querySelector('#move-notice-live'),
  message: 'Spostato nei preferiti',
  durationMs: 5000,
  onHide: () => {
    pendingMove = null;
  }
});

function saveCartRowToFavorites(productId) {
  const result = moveCartItemToFavorites({ cart: state.cart, favoriteIds: state.favoriteIds, productId });
  if (!result) {
    return;
  }
  pendingMove = result.undo;
  state.cart = result.cart;
  persistCart();
  renderCart();
  applyFavoriteIds(result.favoriteIds);
  moveNotice.show();
  renderCartPage();
}

function undoMoveToFavoritesAction() {
  if (!pendingMove) {
    return;
  }
  const restored = undoMoveToFavorites({ cart: state.cart, favoriteIds: state.favoriteIds, undo: pendingMove });
  pendingMove = null;
  state.cart = restored.cart;
  persistCart();
  renderCart();
  applyFavoriteIds(restored.favoriteIds);
  moveNotice.hide();
  renderCartPage();
}

document.querySelector('#move-undo').addEventListener('click', undoMoveToFavoritesAction);

function toggleProductInCart(product) {
  const wasInCart = isItemInCart(state.cart, product.id);
  state.cart = toggleCartProduct(state.cart, product);
  persistCart();
  renderCart();
  if (!wasInCart) {
    cartNotice.show();
  }
}

// §REQ:CMPR-IL-LOOK-JMT-010, §REQ:CMPR-IL-LOOK-JMT-030 — la scena è una sola: il punto mostra il nome, il nome apre la scheda
lookSceneContainer.innerHTML = renderLookScene();
initLookScene({ container: lookSceneContainer, onOpenProduct: openProduct });

function renderCart() {
  const itemCount = getCartItemCount(state.cart);
  const { subtotalCents } = calculateCartTotalCents(state.cart);
  renderCouponAvailability(subtotalCents);
  const { shippingCents, discountCents, totalCents } = calculateDiscountedCartTotals(
    state.cart,
    state.couponCode
  );

  if (!state.cart.length) {
    cartItems.innerHTML = '<div class="empty-cart">Il carrello è vuoto.</div>';
  } else {
    cartItems.innerHTML = state.cart.map((item) => `
      <div class="cart-item">
        <div class="cart-item-name">
          <strong>${item.name}</strong>
          ${item.frameDescription ? `<span>${item.frameDescription}</span>` : ''}
          <span>Qtà: ${item.quantity}</span>
        </div>
        <div class="cart-item-price">
          <strong>${formatCurrencyCents(Math.round(item.price * 100) * item.quantity)}</strong>
          <button class="cart-quantity-button" type="button" data-cart-action="increase" data-product-id="${item.id}" aria-label="Aumenta ${item.name}">+</button>
          <button class="cart-quantity-button" type="button" data-cart-action="decrease" data-product-id="${item.id}" aria-label="Diminuisci ${item.name}">−</button>
          <button class="cart-remove-button" type="button" data-cart-action="remove" data-product-id="${item.id}">Rimuovi</button>
        </div>
      </div>
      `).join('');
  }

  subtotalEl.textContent = formatCurrencyCents(subtotalCents);
  shippingEl.textContent = formatCurrencyCents(shippingCents);
  // §REQ:SPDZ-STP-020, §REQ:SPDZ-STP-030
  const freeShipping = getFreeShippingProgress(subtotalCents);
  freeShippingEl.hidden = !freeShipping.visible;
  freeShippingEl.textContent = freeShipping.message;
  freeShippingEl.classList.toggle('is-unlocked', freeShipping.unlocked);
  let discountRow = document.querySelector('#cart-discount');
  if (discountCents > 0) {
    if (!discountRow) {
      discountRow = document.createElement('div');
      discountRow.id = 'cart-discount';
      discountRow.className = 'row';
      discountRow.innerHTML = '<span>Sconto coupon</span><strong></strong>';
      totalEl.closest('.totals').insertBefore(discountRow, totalEl.closest('.total-row'));
    }
    discountRow.querySelector('strong').textContent = `−${formatCurrencyCents(discountCents)}`;
  } else {
    discountRow?.remove();
  }
  totalEl.textContent = formatCurrencyCents(totalCents);
  cartCountEl.textContent = String(itemCount);
  itemsCountEl.textContent = `${itemCount} articoli`;
  checkoutButton.hidden = state.cart.length === 0;

  cartItems.querySelectorAll('[data-cart-action]').forEach((button) => {
      button.addEventListener('click', () => {
        const productId = parseCartItemId(button.dataset.productId);
        if (button.dataset.cartAction === 'remove') {
          state.cart = state.cart.filter(({ id }) => id !== productId);
          persistCart();
          refreshCurrentCartView();
        } else {
          setCartQuantity(productId, button.dataset.cartAction === 'increase' ? 1 : -1);
        }
      });
  });
}

// §REQ:TSTT-5BGBBG — la ricerca sta nella testata di ogni pagina: nel catalogo i risultati si aggiornano
// mentre si scrive; dalle pagine interne Invio porta al catalogo con i risultati.
state.search = readSearchQuery(window.location.search);
searchInput.value = state.search;

searchInput.addEventListener('input', (event) => {
  if (!isLandingPage) {
    return;
  }
  state.search = event.target.value;
  state.selectedProductId = null;
  renderProducts();
});

searchInput.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || isLandingPage) {
    return;
  }
  event.preventDefault();
  window.location.assign(buildCatalogSearchUrl(searchInput.value));
});

sortSelect.addEventListener('change', (event) => {
  state.sort = event.target.value;
  renderProducts();
});

renderCategoryFilters();
renderFavoriteCount();
renderProducts();
renderCart();

// §REQ:CPN-DI-SCNT-QAD-020, §REQ:CPN-DI-SCNT-QAD-030 — il codice nella barra viene dalla stessa fonte del campo coupon al pagamento
couponCodeEl.textContent = COUPON_CODE;

function copyWithFallback(text) {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand('copy');
  } finally {
    field.remove();
  }
}

let couponTooltipTimer;
// §REQ:CPN-DI-SCNT-QAD-040, §REQ:CPNC-2PMRGV, §REQ:CPNC-4MYF8T — clic, tocco, Invio e Spazio (button nativo) copiano il codice
couponCodeEl.addEventListener('click', async () => {
  const result = await copyCouponCode(navigator.clipboard, copyWithFallback);
  couponTooltipTextEl.textContent = result.message;
  couponCheckEl.hidden = !result.copied; // spunta accanto a "Copiato"
  couponTooltipEl.classList.toggle('is-copied', result.copied);
  couponTooltipEl.classList.add('is-confirmation');
  couponLiveEl.textContent = result.announcement;
  clearTimeout(couponTooltipTimer);
  couponTooltipTimer = setTimeout(() => {
    couponTooltipTextEl.textContent = 'Copia codice';
    couponCheckEl.hidden = true;
    couponTooltipEl.classList.remove('is-copied', 'is-confirmation');
    couponLiveEl.textContent = '';
  }, 2500);
});

// §REQ:MDLT-GRN-NTT-9ANCZM, §REQ:MDLT-GRN-NTT-29KNY6 — modalità giorno/notte, prima della traduzione così l'etichetta del pulsante viene tradotta
initTheme();

// §REQ:LNG-7ZCWHN, §REQ:LNG-6A3P6V, §REQ:LNG-9NBEVB, §REQ:LNG-6AEYMD — selettore e traduzione automatica di tutto il sito
initLanguage();
