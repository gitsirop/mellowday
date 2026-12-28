// SESSION CART: product quantities live only in this page instance and are reset on refresh.
export class Cart {
  #items = new Map();
  #onChange;

  constructor(onChange = () => {}) {
    this.#onChange = onChange;
  }

  // Add a positive integer quantity and notify the UI after the in-memory state changes.
  add(productId, amount = 1) {
    if (!Number.isInteger(amount) || amount < 1) return;
    this.#items.set(productId, (this.#items.get(productId) || 0) + amount);
    this.#emit();
  }

  increment(productId) {
    this.add(productId, 1);
  }

  decrement(productId) {
    const next = (this.#items.get(productId) || 0) - 1;
    if (next <= 0) this.#items.delete(productId);
    else this.#items.set(productId, next);
    this.#emit();
  }

  remove(productId) {
    if (this.#items.delete(productId)) this.#emit();
  }

  quantity(productId) {
    return this.#items.get(productId) || 0;
  }

  entries() {
    return [...this.#items.entries()].map(([id, quantity]) => ({ id, quantity }));
  }

  count() {
    return [...this.#items.values()].reduce((sum, quantity) => sum + quantity, 0);
  }

  // Calculate totals against the canonical product catalog instead of storing prices in cart state.
  total(products) {
    const byId = new Map(products.map((product) => [product.id, product]));
    return this.entries().reduce((sum, item) => sum + (byId.get(item.id)?.price || 0) * item.quantity, 0);
  }

  clear() {
    this.#items.clear();
    this.#emit();
  }

  #emit() {
    this.#onChange(this);
  }
}
