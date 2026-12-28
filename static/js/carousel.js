// PRODUCT RAIL: keeps all nine tiles in catalog order while the featured product cycles independently.
export class ProductCarousel {
  constructor({ products, initialId, onSelect }) {
    this.products = products;
    this.byId = new Map(products.map((product) => [product.id, product]));
    this.activeId = initialId;
    this.order = products.map((product) => product.id).filter((id) => id !== initialId);
    this.onSelect = onSelect;
    this.track = document.querySelector('#conveyor-track');
    this.viewport = document.querySelector('#conveyor-viewport');
    this.pauseButton = document.querySelector('#carousel-toggle');
    this.status = document.querySelector('#carousel-status');
    this.menuScreen = document.querySelector('#menu-screen');
    this.pauseReasons = new Set();
    this.selectionPause = false;
    this.explicitPause = false;
    this.timer = null;
    this.motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.reduceMotion = this.motionQuery.matches;
    this.boundOutsideClick = this.handleOutsideClick.bind(this);
    this.render();
    this.bindEvents();
    this.onSelect(this.byId.get(this.activeId), { manual: false });
    this.syncState();
  }

  // Keep the visual product rail in catalog order: six milkshakes first, then three buns.
  // The independent rotation order still drives automatic hero selection and pause behavior.
  visibleOrder() {
    return this.products.map((product) => product.id);
  }

  // Reconcile visible buttons and keep the active item marked without removing it from the mobile grid.
  render() {
    const desiredOrder = this.visibleOrder();
    const existing = new Map(
      [...this.track.children].map((node) => [node.dataset.productId, node]),
    );
    for (const [id, node] of existing) {
      if (!desiredOrder.includes(id)) node.remove();
    }
    desiredOrder.forEach((id, index) => {
      let button = existing.get(id);
      if (!button) button = this.createButton(this.byId.get(id));
      const active = id === this.activeId;
      button.classList.toggle('is-current', active);
      button.setAttribute('aria-pressed', String(active));

      // Insert only when an item is genuinely out of place; stable tiles avoid needless DOM reflows.
      const currentAtIndex = this.track.children[index];
      if (currentAtIndex !== button) this.track.insertBefore(button, currentAtIndex || null);
    });
  }

  createButton(product) {
    const button = document.createElement('button');
    button.className = 'conveyor-item';
    button.type = 'button';
    button.dataset.productId = product.id;
    button.dataset.kind = product.kind;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-label', `Выбрать ${product.name}`);
    const image = document.createElement('img');
    image.src = product.image;
    image.alt = '';
    image.width = 120;
    image.height = 140;
    image.loading = 'lazy';
    image.decoding = 'async';
    button.append(image);
    return button;
  }

  // Bind mouse, keyboard, touch and explicit pause behavior once per carousel instance.
  bindEvents() {
    this.track.addEventListener('click', (event) => {
      const button = event.target.closest('.conveyor-item');
      if (!button) return;
      this.select(button.dataset.productId, true);
    });

    this.viewport.addEventListener('mouseenter', () => this.addPause('hover'));
    this.viewport.addEventListener('mouseleave', () => this.removePause('hover'));
    this.viewport.addEventListener('focusin', () => this.addPause('focus'));
    this.viewport.addEventListener('focusout', (event) => {
      if (!this.viewport.contains(event.relatedTarget)) this.removePause('focus');
    });

    // The main control resumes both manual-selection pause and explicit user pause.
    this.pauseButton.addEventListener('click', () => {
      const userPaused = this.explicitPause || this.selectionPause;
      if (userPaused) {
        this.explicitPause = false;
        this.selectionPause = false;
      } else {
        this.explicitPause = true;
      }
      this.syncState();
    });

    document.addEventListener('pointerdown', this.boundOutsideClick);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.addPause('visibility');
      else this.removePause('visibility');
    });

    this.motionQuery.addEventListener?.('change', (event) => {
      this.reduceMotion = event.matches;
      this.syncState();
    });
  }

  handleOutsideClick(event) {
    if (!this.selectionPause || this.menuScreen.contains(event.target)) return;
    this.selectionPause = false;
    this.status.textContent = 'Автопрокрутка возобновится через мгновение';
    window.setTimeout(() => this.syncState(), 1200);
  }

  // FLIP-style selection moves the chosen item to the hero and recycles the previous one.
  select(id, manual = false) {
    if (!this.byId.has(id) || id === this.activeId) {
      if (manual) {
        this.selectionPause = true;
        this.syncState();
      }
      return;
    }

    const previousId = this.activeId;
    this.activeId = id;
    this.order = this.order.filter((itemId) => itemId !== id);
    this.order.push(previousId);
    // The nine preview tiles stay in their fixed category order; only the selected state changes.
    this.render();

    if (manual) this.selectionPause = true;
    this.onSelect(this.byId.get(id), { manual });
    this.syncState();
  }

  addPause(reason) {
    this.pauseReasons.add(reason);
    this.syncState();
  }

  removePause(reason) {
    this.pauseReasons.delete(reason);
    this.syncState();
  }

  isPaused() {
    return this.explicitPause || this.selectionPause || this.pauseReasons.size > 0 || this.reduceMotion;
  }

  syncState() {
    window.clearTimeout(this.timer);
    const paused = this.isPaused();
    const userPaused = this.explicitPause || this.selectionPause;
    this.pauseButton.setAttribute('aria-pressed', String(userPaused));
    this.pauseButton.setAttribute('aria-label', userPaused ? 'Продолжить автопрокрутку' : 'Приостановить автопрокрутку');
    this.pauseButton.querySelector('.control-label').textContent = userPaused ? 'Продолжить' : 'Пауза';
    this.pauseButton.querySelector('.control-icon').textContent = userPaused ? '▶' : 'Ⅱ';
    if (this.reduceMotion) this.status.textContent = 'Автопрокрутка отключена настройками движения';
    else if (this.selectionPause) this.status.textContent = 'Выбор закреплён · нажмите вне меню, чтобы продолжить';
    else if (this.explicitPause) this.status.textContent = 'Автопрокрутка приостановлена';
    else if (this.pauseReasons.size) this.status.textContent = 'Автопрокрутка на паузе';
    else this.status.textContent = 'Коллекция движется сама';

    if (!paused) {
      this.timer = window.setTimeout(() => {
        const nextId = this.order[0];
        if (nextId) this.select(nextId, false);
        this.syncState();
      }, 5200);
    }
  }

  destroy() {
    window.clearTimeout(this.timer);
    document.removeEventListener('pointerdown', this.boundOutsideClick);
  }
}
