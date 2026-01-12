import { Injectable, signal,computed} from '@angular/core';
import { CartItem } from '../models/cart.model';
import { AuthService } from './auth.service';
import { StorageService } from './storage.service';

@Injectable({ providedIn: 'root' })
export class CartService {
  private LS_KEY = 'guest_cart';

  // Guest cart (localStorage)
  private guestCart = signal<CartItem[]>([]);

  // Logged-in cart (simulated backend)
  private backendCart = signal<CartItem[]>([]);

  constructor(
    private auth: AuthService,
    private storage: StorageService
  ) {
    this.loadGuestCart();
  }

  // ✅ Always expose ONE cart based on login state
  items = computed(() =>
    this.auth.isLoggedIn() ? this.backendCart() : this.guestCart()
  );

  // ---------------- GUEST CART ----------------
  private loadGuestCart() {
    const raw = this.storage.getItem(this.LS_KEY);
    if (raw) this.guestCart.set(JSON.parse(raw));
  }

  private persistGuest() {
    this.storage.setItem(this.LS_KEY, JSON.stringify(this.guestCart()));
  }

  clearGuest() {
    this.storage.removeItem(this.LS_KEY);
    this.guestCart.set([]);
  }

  // ---------------- CART ACTIONS ----------------
  async addItem(item: CartItem) {
    if (this.auth.isLoggedIn()) {
      // ✅ Add to backend cart
      await this.fakeBackendDelay();

      const list = [...this.backendCart()];
      const idx = list.findIndex(
        (x) => x.productId === item.productId && x.variant === item.variant
      );

      if (idx >= 0) {
        list[idx].qty = Math.min(list[idx].qty + item.qty, list[idx].maxStock);
      } else {
        list.push(item);
      }

      this.backendCart.set(list);
      return;
    }

    // ✅ Add to guest cart
    const list = [...this.guestCart()];
    const idx = list.findIndex(
      (x) => x.productId === item.productId && x.variant === item.variant
    );

    if (idx >= 0) {
      list[idx].qty = Math.min(list[idx].qty + item.qty, list[idx].maxStock);
    } else {
      list.push(item);
    }

    this.guestCart.set(list);
    this.persistGuest();
  }

  async updateQty(productId: number, variant: string, qty: number) {
    if (this.auth.isLoggedIn()) {
      await this.updateBackendQty(productId, variant, qty);
      return;
    }
    await this.updateGuestQty(productId, variant, qty);
  }

  private async updateGuestQty(productId: number, variant: string, qty: number) {
    const prev = [...this.guestCart()];
    const list = [...this.guestCart()];

    const idx = list.findIndex(
      (x) => x.productId === productId && x.variant === variant
    );
    if (idx === -1) return;

    const newQty = Math.max(1, Math.min(qty, list[idx].maxStock));

    // optimistic
    list[idx].qty = newQty;
    this.guestCart.set(list);
    this.persistGuest();

    // guest cart doesn't validate backend
    return;
  }

  private async updateBackendQty(productId: number, variant: string, qty: number) {
    const prev = [...this.backendCart()];
    const list = [...this.backendCart()];

    const idx = list.findIndex(
      (x) => x.productId === productId && x.variant === variant
    );
    if (idx === -1) return;

    const newQty = Math.max(1, Math.min(qty, list[idx].maxStock));

    // optimistic UI update
    list[idx].qty = newQty;
    this.backendCart.set(list);

    // backend source of truth validation
    try {
      await this.fakeBackendValidate(newQty, list[idx].maxStock);
    } catch {
      // rollback
      this.backendCart.set(prev);
    }
  }

  removeItem(productId: number, variant: string) {
    if (this.auth.isLoggedIn()) {
      const list = this.backendCart().filter(
        (i) => !(i.productId === productId && i.variant === variant)
      );
      this.backendCart.set(list);
      return;
    }

    const list = this.guestCart().filter(
      (i) => !(i.productId === productId && i.variant === variant)
    );
    this.guestCart.set(list);
    this.persistGuest();
  }

  // ✅ Called on login
  async mergeGuestCartToBackend() {
    // --------------------Merge Guest Cart to Backend--------------------
    const guestItems = this.guestCart();
    if (!guestItems.length) return;

    // simulate backend merge
    await this.fakeBackendDelay();

    // merge into backend cart
    const merged = [...this.backendCart()];

    for (const item of guestItems) {
      const idx = merged.findIndex(
        (x) => x.productId === item.productId && x.variant === item.variant
      );
      if (idx >= 0) {
        merged[idx].qty = Math.min(merged[idx].qty + item.qty, merged[idx].maxStock);
      } else {
        merged.push(item);
      }
    }

    this.backendCart.set(merged);

    // clear guest cart
    this.clearGuest();
  }

  getTotal() {
    return this.items().reduce((sum, i) => sum + i.price * i.qty, 0);
  }

  // ---------------- SIMULATED BACKEND ----------------
  private fakeBackendDelay() {
    return new Promise<void>((res) => setTimeout(res, 400));
  }

  private fakeBackendValidate(qty: number, stock: number) {
    return new Promise<void>((resolve, reject) =>
      setTimeout(() => (qty <= stock ? resolve() : reject()), 500)
    );
  }
}
