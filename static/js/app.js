import { PRODUCTS, formatPrice } from './data.js';
import { Cart } from './cart.js';
import { ProductCarousel } from './carousel.js';
import { MilkSplash3D } from './milk-splash.js?v=20261228-3';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const PAYMENT_URL = '';

const toast = $('#toast');
let toastTimer = 0;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 3400);
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

const cartBadge = $('#cart-count');
const mobileCartBadge = $('#mobile-cart-count');
const cartItems = $('#cart-items');
const cartEmpty = $('#cart-empty');
const cartCount = $('#cart-total-count');
const cartCountSide = $('#cart-total-count-side');
const cartTotal = $('#cart-total-price');
const cart = new Cart(() => renderCart());

function updateBadges() {
  const count = cart.count();
  for (const badge of [cartBadge, mobileCartBadge]) {
    badge.textContent = String(count);
    badge.classList.toggle('is-empty', count === 0);
    badge.setAttribute('aria-label', `В корзине ${count} ${count === 1 ? 'товар' : 'товаров'}`);
  }
  cartCount.textContent = String(count);
  cartCountSide.textContent = String(count);
  cartTotal.textContent = formatPrice(cart.total(PRODUCTS));
}

function renderCart() {
  cartItems.replaceChildren();
  const entries = cart.entries();
  cartEmpty.hidden = entries.length > 0;

  for (const entry of entries) {
    const product = PRODUCTS.find((item) => item.id === entry.id);
    if (!product) continue;

    const article = makeElement('article', 'cart-item');
    const image = makeElement('img', 'cart-item__image');
    image.src = product.image;
    image.alt = product.alt;
    image.width = 124;
    image.height = 124;
    image.loading = 'lazy';
    image.decoding = 'async';

    const content = makeElement('div', 'cart-item__content');
    const category = makeElement('span', 'micro-label', product.category);
    const title = makeElement('h3', 'cart-item__title', product.name);
    const ingredients = makeElement('p', 'cart-item__ingredients', product.ingredients);
    const price = makeElement('p', 'cart-item__price', formatPrice(product.price));
    content.append(category, title, ingredients, price);

    const controls = makeElement('div', 'quantity-control');
    controls.setAttribute('aria-label', `Количество ${product.name}`);
    const minus = makeElement('button', 'quantity-control__button', '−');
    minus.type = 'button';
    minus.dataset.action = 'decrement';
    minus.dataset.id = product.id;
    minus.setAttribute('aria-label', `Уменьшить количество ${product.name}`);
    const quantity = makeElement('span', 'quantity-control__value', String(entry.quantity));
    quantity.setAttribute('aria-live', 'polite');
    const plus = makeElement('button', 'quantity-control__button', '+');
    plus.type = 'button';
    plus.dataset.action = 'increment';
    plus.dataset.id = product.id;
    plus.setAttribute('aria-label', `Увеличить количество ${product.name}`);
    controls.append(minus, quantity, plus);

    const subtotal = makeElement('p', 'cart-item__subtotal', formatPrice(product.price * entry.quantity));
    const remove = makeElement('button', 'icon-button cart-item__remove', '×');
    remove.type = 'button';
    remove.dataset.action = 'remove';
    remove.dataset.id = product.id;
    remove.setAttribute('aria-label', `Удалить ${product.name} из корзины`);

    const right = makeElement('div', 'cart-item__right');
    right.append(subtotal, controls, remove);
    article.append(image, content, right);
    cartItems.append(article);
  }

  updateBadges();
}

cartItems.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === 'increment') cart.increment(id);
  if (action === 'decrement') cart.decrement(id);
  if (action === 'remove') cart.remove(id);
});

// Layered app-like navigation: keeps the three screens synchronized with browser history.
const screens = $$('.screen');
const navControls = $$('[data-screen]');
let activeScreen = 'menu';
let transitionTimer = 0;

function setActiveScreen(id, push = true) {
  const next = $(`#${id}-screen`);
  if (!next || next.classList.contains('is-active')) return;
  const previous = $(`#${activeScreen}-screen`);
  if (previous) {
    previous.classList.remove('is-active');
    previous.classList.add('is-leaving');
    previous.setAttribute('aria-hidden', 'true');
  }
  next.classList.remove('is-leaving');
  next.classList.add('is-active');
  next.setAttribute('aria-hidden', 'false');
  activeScreen = id;
  navControls.forEach((control) => {
    const active = control.dataset.screen === id;
    control.classList.toggle('is-current', active);
    if (active) control.setAttribute('aria-current', 'page');
    else control.removeAttribute('aria-current');
  });
  window.clearTimeout(transitionTimer);
  transitionTimer = window.setTimeout(() => {
    screens.forEach((screen) => {
      if (!screen.classList.contains('is-active')) screen.classList.remove('is-leaving');
    });
  }, window.matchMedia('(max-width: 760px)').matches ? 430 : 720);
  if (push) history.pushState({ screen: id }, '', `#${id}`);
  if (id === 'cart') renderCart();
  const main = $('#app-shell');
  main?.focus({ preventScroll: true });
}

navControls.forEach((control) => {
  control.addEventListener('click', (event) => {
    event.preventDefault();
    setActiveScreen(control.dataset.screen);
  });
});

function restoreScreenFromHash() {
  const id = location.hash.replace('#', '');
  if (!['menu', 'cart', 'contacts'].includes(id)) return;
  const target = $(`#${id}-screen`);
  if (!target || target.classList.contains('is-active')) return;
  screens.forEach((screen) => {
    const active = screen.id === `${id}-screen`;
    screen.classList.toggle('is-active', active);
    screen.classList.remove('is-leaving');
    screen.setAttribute('aria-hidden', String(!active));
  });
  activeScreen = id;
  navControls.forEach((control) => {
    const active = control.dataset.screen === id;
    control.classList.toggle('is-current', active);
    if (active) control.setAttribute('aria-current', 'page');
    else control.removeAttribute('aria-current');
  });
  if (id === 'cart') renderCart();
}
window.addEventListener('popstate', restoreScreenFromHash);
window.addEventListener('hashchange', restoreScreenFromHash);
restoreScreenFromHash();

// Main product presentation: a cursor-following magnifier works with mouse and touch.
// Hero product bindings: the selected catalog entry drives the image, copy, lens and splash.
const heroImage = $('#hero-product-image');
const heroBlurImage = $('#hero-product-blur-image');
const heroTitle = $('#hero-product-title');
const heroIngredients = $('#hero-product-ingredients');
const heroPrice = $('#hero-product-price');
const heroCategory = $('#hero-product-category');
const heroKicker = $('#hero-product-kicker');
const heroNote = $('#hero-product-note');
const heroImageFrame = $('#hero-media');
const lensImage = $('#lens-image');
const heroInfo = $('#hero-product-info');
const milkSplash = new MilkSplash3D($('#milk-splash-canvas'));
let currentProduct = PRODUCTS[0];
const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const desktopLensQuery = window.matchMedia('(min-width: 701px)');
let lensPointerActive = false;
let activeTouchPointer = null;
let lensAnimationFrame = 0;
let lensHideTimer = 0;
let lensFadeTimer = 0;
let targetLensX = 0;
let targetLensY = 0;
let currentLensX = 0;
let currentLensY = 0;
let targetOriginX = 50;
let targetOriginY = 50;
let currentOriginX = 50;
let currentOriginY = 50;

// Commit the selected product to every hero layer from the shared catalog record.
function commitHeroProduct(product) {
  heroImage.src = product.image;
  heroImage.alt = product.alt;
  heroImage.width = product.imageWidth;
  heroImage.height = product.imageHeight;
  heroBlurImage.src = product.image;
  heroBlurImage.width = product.imageWidth;
  heroBlurImage.height = product.imageHeight;
  lensImage.src = product.image;
  lensImage.width = product.imageWidth;
  lensImage.height = product.imageHeight;
  heroTitle.textContent = product.name;
  heroIngredients.textContent = product.ingredients;
  heroPrice.textContent = formatPrice(product.price);
  heroCategory.textContent = product.category;
  heroKicker.textContent = product.kind === 'bun' ? 'Нежность в каждом укусе' : 'Нежность в каждом глотке';
  heroNote.textContent = product.kind === 'bun' ? 'Насыщенная, нежная, твоя' : 'Густой, нежный, твой';
  heroImage.dataset.kind = product.kind;
  heroBlurImage.dataset.kind = product.kind;
  lensImage.dataset.kind = product.kind;
  heroImageFrame.dataset.product = product.id;
  heroImageFrame.dataset.kind = product.kind;
  heroImageFrame.classList.toggle('is-milkshake', product.kind === 'milkshake');
  heroImageFrame.classList.toggle('is-bun', product.kind === 'bun');
}

// On mobile, use a short outgoing/incoming motion so the product change remains visible
// even though the desktop-only WebGL milk scene is intentionally disabled.
let mobileHeroTransitionTimer = 0;
let carousel = null;
function updateHero(product) {
  const previousProductId = currentProduct?.id;
  currentProduct = product;
  carousel?.removePause('lens');
  window.clearTimeout(lensHideTimer);
  window.clearTimeout(lensFadeTimer);
  if (lensAnimationFrame) window.cancelAnimationFrame(lensAnimationFrame);
  lensAnimationFrame = 0;
  lensPointerActive = false;
  activeTouchPointer = null;
  heroImageFrame.classList.remove('is-lens-active', 'is-lens-fading');

  const mobileTransition = window.matchMedia('(max-width: 760px)').matches
    && previousProductId
    && previousProductId !== product.id
    && !reducedMotionQuery.matches;

  window.clearTimeout(mobileHeroTransitionTimer);
  heroImage.classList.remove('mobile-product-exit', 'mobile-product-enter', 'is-changing');
  heroInfo.classList.remove('mobile-copy-enter', 'is-changing');

  if (mobileTransition) {
    heroImage.classList.add('mobile-product-exit');
    heroInfo.classList.add('is-changing');
    mobileHeroTransitionTimer = window.setTimeout(() => {
      commitHeroProduct(product);
      heroImage.classList.remove('mobile-product-exit');
      heroImage.classList.add('mobile-product-enter');
      heroInfo.classList.remove('is-changing');
      heroInfo.classList.add('mobile-copy-enter');
      requestAnimationFrame(() => {
        // Clear animation-only classes after the browser has started the incoming motion.
        window.setTimeout(() => {
          heroImage.classList.remove('mobile-product-enter');
          heroInfo.classList.remove('mobile-copy-enter');
        }, 620);
      });
    }, 190);
    return;
  }

  heroInfo.classList.add('is-changing');
  heroImage.classList.add('is-changing');
  milkSplash.transition(() => {
    commitHeroProduct(product);
    requestAnimationFrame(() => {
      heroImage.classList.remove('is-changing');
      heroInfo.classList.remove('is-changing');
    });
  });
}

carousel = new ProductCarousel({
  products: PRODUCTS,
  initialId: PRODUCTS[0].id,
  onSelect: updateHero,
});

// Pass a normalized scroll offset to the desktop WebGL milk surface for subtle droplet drift.
const menuScreen = $('#menu-screen');
menuScreen.addEventListener('scroll', () => {
  const scrollRange = Math.max(1, menuScreen.scrollHeight - menuScreen.clientHeight);
  milkSplash.setScroll(menuScreen.scrollTop / scrollRange);
}, { passive: true });

$('#hero-add-button').addEventListener('click', () => {
  cart.add(currentProduct.id);
  showToast(`${currentProduct.name} добавлен в корзину`);
});

function paintLens() {
  heroImageFrame.style.setProperty('--lens-x', `${currentLensX}px`);
  heroImageFrame.style.setProperty('--lens-y', `${currentLensY}px`);
  lensImage.style.transformOrigin = `${currentOriginX}% ${currentOriginY}%`;
}

function animateLens() {
  const easing = reducedMotionQuery.matches ? 1 : 0.28;
  currentLensX += (targetLensX - currentLensX) * easing;
  currentLensY += (targetLensY - currentLensY) * easing;
  currentOriginX += (targetOriginX - currentOriginX) * easing;
  currentOriginY += (targetOriginY - currentOriginY) * easing;
  paintLens();
  const distance = Math.abs(targetLensX - currentLensX)
    + Math.abs(targetLensY - currentLensY)
    + Math.abs(targetOriginX - currentOriginX)
    + Math.abs(targetOriginY - currentOriginY);
  if (distance > 0.12) {
    lensAnimationFrame = window.requestAnimationFrame(animateLens);
  } else {
    currentLensX = targetLensX;
    currentLensY = targetLensY;
    currentOriginX = targetOriginX;
    currentOriginY = targetOriginY;
    paintLens();
    lensAnimationFrame = 0;
  }
}

function updateLensFromPointer(event, smooth = true) {
  const frameRect = heroImageFrame.getBoundingClientRect();
  const imageRect = heroImage.getBoundingClientRect();
  targetLensX = Math.max(0, Math.min(frameRect.width, event.clientX - frameRect.left));
  targetLensY = Math.max(0, Math.min(frameRect.height, event.clientY - frameRect.top));
  targetOriginX = imageRect.width
    ? Math.max(0, Math.min(100, ((event.clientX - imageRect.left) / imageRect.width) * 100))
    : 50;
  targetOriginY = imageRect.height
    ? Math.max(0, Math.min(100, ((event.clientY - imageRect.top) / imageRect.height) * 100))
    : 50;

  if (!smooth || reducedMotionQuery.matches) {
    if (lensAnimationFrame) window.cancelAnimationFrame(lensAnimationFrame);
    lensAnimationFrame = 0;
    currentLensX = targetLensX;
    currentLensY = targetLensY;
    currentOriginX = targetOriginX;
    currentOriginY = targetOriginY;
    paintLens();
  } else if (!lensAnimationFrame) {
    lensAnimationFrame = window.requestAnimationFrame(animateLens);
  }
}

function showLens(event, smooth = false) {
  carousel?.addPause('lens');
  window.clearTimeout(lensHideTimer);
  window.clearTimeout(lensFadeTimer);
  heroImageFrame.classList.remove('is-lens-fading');
  lensPointerActive = true;
  heroImageFrame.classList.add('is-lens-active');
  updateLensFromPointer(event, smooth);
}

// Keep the lens anchored after a touch, then fade its glass away before restoring the product angle.
function hideLens(fadeDuration = 560) {
  lensPointerActive = false;
  activeTouchPointer = null;
  window.clearTimeout(lensHideTimer);
  window.clearTimeout(lensFadeTimer);

  if (!heroImageFrame.classList.contains('is-lens-active')) {
    carousel?.removePause('lens');
    return;
  }
  if (fadeDuration <= 0) {
    heroImageFrame.classList.remove('is-lens-active', 'is-lens-fading');
    carousel?.removePause('lens');
    return;
  }

  // Do not move the lens to the centre: its last pointer position remains stable throughout the fade.
  heroImageFrame.classList.add('is-lens-fading');
  lensFadeTimer = window.setTimeout(() => {
    heroImageFrame.classList.remove('is-lens-active', 'is-lens-fading');
    targetLensX = currentLensX = heroImageFrame.clientWidth / 2;
    targetLensY = currentLensY = heroImageFrame.clientHeight / 2;
    targetOriginX = currentOriginX = 50;
    targetOriginY = currentOriginY = 50;
    paintLens();
    carousel?.removePause('lens');
  }, fadeDuration);
}

heroImageFrame.addEventListener('pointerenter', (event) => {
  if (event.pointerType === 'mouse' && desktopLensQuery.matches) showLens(event, true);
});
heroImageFrame.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && desktopLensQuery.matches) {
    if (!lensPointerActive) showLens(event, true);
    else updateLensFromPointer(event, true);
  } else if (activeTouchPointer === event.pointerId) {
    updateLensFromPointer(event, false);
  }
});
heroImageFrame.addEventListener('pointerleave', (event) => {
  if (event.pointerType === 'mouse') hideLens(300);
});
heroImageFrame.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse') return;
  activeTouchPointer = event.pointerId;
  if (typeof heroImageFrame.setPointerCapture === 'function') {
    try { heroImageFrame.setPointerCapture(event.pointerId); } catch { /* Pointer capture may be unavailable. */ }
  }
  showLens(event, false);
});
heroImageFrame.addEventListener('pointerup', (event) => {
  if (activeTouchPointer !== event.pointerId) return;
  updateLensFromPointer(event, false);
  activeTouchPointer = null;
  window.clearTimeout(lensHideTimer);
  // Touch magnification remains visible briefly after release, then fades out smoothly.
  lensHideTimer = window.setTimeout(() => hideLens(620), 2550);
});
heroImageFrame.addEventListener('pointercancel', (event) => {
  if (activeTouchPointer === event.pointerId) hideLens(360);
});
window.addEventListener('resize', () => {
  if (!desktopLensQuery.matches && activeTouchPointer === null) hideLens(320);
}, { passive: true });

// Product picker dialog: catalog rows are created with safe DOM methods and textContent.
const productDialog = $('#product-dialog');
const productPickerList = $('#product-picker-list');
function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}

function buildProductPicker() {
  productPickerList.replaceChildren();
  for (const product of PRODUCTS) {
    const row = makeElement('article', 'picker-row');
    const image = makeElement('img', 'picker-row__image');
    image.src = product.image;
    image.alt = product.alt;
    image.width = 96;
    image.height = 96;
    image.loading = 'lazy';
    image.decoding = 'async';
    const content = makeElement('div', 'picker-row__content');
    const category = makeElement('span', 'micro-label', product.category);
    const title = makeElement('h3', 'picker-row__title', product.name);
    const ingredients = makeElement('p', 'picker-row__ingredients', product.ingredients);
    const price = makeElement('p', 'picker-row__price', formatPrice(product.price));
    content.append(category, title, ingredients, price);
    const add = makeElement('button', 'button button--small button--soft', 'Добавить +');
    add.type = 'button';
    add.dataset.addProduct = product.id;
    row.append(image, content, add);
    productPickerList.append(row);
  }
}

productPickerList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-add-product]');
  if (!button) return;
  const product = PRODUCTS.find((item) => item.id === button.dataset.addProduct);
  if (!product) return;
  cart.add(product.id);
  showToast(`${product.name} добавлен в корзину`);
});

$('#open-product-picker').addEventListener('click', () => {
  buildProductPicker();
  openDialog(productDialog);
});
$('#open-product-picker-empty').addEventListener('click', () => {
  buildProductPicker();
  openDialog(productDialog);
});

$$('[data-close-dialog]').forEach((button) => {
  button.addEventListener('click', () => {
    const dialog = button.closest('dialog');
    if (dialog?.open) dialog.close();
  });
});

[productDialog, $('#order-dialog')].forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
});

// Demonstration order dialog: validate locally, then discard every entered value immediately.
const orderDialog = $('#order-dialog');
const orderForm = $('#order-form');
orderDialog.addEventListener('close', () => orderForm.reset());
const phoneInput = $('#pickup-phone');
const dateInput = $('#pickup-date');
const paymentButton = $('#payment-button');
const today = new Date();
const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
dateInput.min = localToday;
paymentButton.disabled = !PAYMENT_URL;
if (!PAYMENT_URL) paymentButton.setAttribute('aria-description', 'Ссылка на оплату будет добавлена позже');

$('#open-order-form').addEventListener('click', () => openDialog(orderDialog));
phoneInput.addEventListener('input', () => phoneInput.setCustomValidity(''));
orderForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const phone = phoneInput.value.trim();
  const digits = phone.replace(/\D/g, '');
  const phoneLooksValid = /^\+?[0-9\s()\-]{10,20}$/.test(phone) && digits.length >= 10 && digits.length <= 15;
  phoneInput.setCustomValidity(phoneLooksValid ? '' : 'Введите корректный номер телефона.');
  if (!orderForm.reportValidity()) return;
  if (dateInput.value < localToday) {
    dateInput.setCustomValidity('Выберите сегодняшнюю или будущую дату.');
    dateInput.reportValidity();
    dateInput.setCustomValidity('');
    return;
  }
  // Deliberately do not serialize, transmit, log, or persist the entered fields.
  orderForm.reset();
  showToast('Демо-режим: данные не отправлены, заявка не создана.');
  orderDialog.close();
});

// Local-only social placeholders and disabled map actions.
$$('.social-placeholder').forEach((button) => {
  button.addEventListener('click', () => showToast('Ссылки на социальные сети будут добавлены позже.'));
});

// Font consent dialog: remember only the external-font preference, never personal data.
const consentDialog = $('#font-consent-dialog');
const consentKey = 'mellowday-font-consent';
let fontChoice = null;
try {
  fontChoice = window.localStorage.getItem(consentKey);
} catch {
  fontChoice = null;
}
const fontLink = 'https://fonts.googleapis.com/css2?family=Raleway:wght@400;500;600;700&family=Unbounded:wght@500;600;700&display=swap';
let externalFontsLoaded = false;

function loadExternalFonts() {
  if (externalFontsLoaded) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = fontLink;
  link.referrerPolicy = 'no-referrer';
  document.head.append(link);
  document.documentElement.classList.add('has-external-fonts');
  externalFontsLoaded = true;
}

if (fontChoice === 'yes') loadExternalFonts();
if (!fontChoice) {
  window.setTimeout(() => {
    if (!consentDialog.open) consentDialog.showModal();
  }, 650);
}

$$('[data-font-choice]').forEach((button) => {
  button.addEventListener('click', () => {
    const choice = button.dataset.fontChoice;
    try {
      window.localStorage.setItem(consentKey, choice);
    } catch {
      // The site remains usable when browser storage is disabled.
    }
    if (choice === 'yes') loadExternalFonts();
    consentDialog.close();
  });
});

// Keep disabled controls honest until real business details are explicitly configured.
const currentYear = new Date().getFullYear();
$('#footer-year').textContent = String(currentYear);
renderCart();

// A real payment URL can be enabled later by setting PAYMENT_URL in this source file.
if (PAYMENT_URL) {
  paymentButton.disabled = false;
  paymentButton.addEventListener('click', () => {
    if (PAYMENT_URL.startsWith('https://')) window.location.assign(PAYMENT_URL);
  });
}
