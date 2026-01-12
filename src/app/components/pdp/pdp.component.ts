import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ApiService } from '../../services/api.service';
import { CartService } from '../../services/cart.service';
import { Product } from '../../models/products.model';

type Variant = {
  color: string;
  size: string;
  priceDelta: number;
  stock: number;
};

@Component({
  selector: 'app-pdp',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './pdp.component.html',
  styleUrl: './pdp.component.scss',
})
export class PdpComponent {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private cart = inject(CartService);
  private destroyRef = inject(DestroyRef);

  product!: Product;
  loading = true;

  selectedImage = '';
  selectedVariant: Variant | null = null;

  addingToCart = false;

  // fake variants (for demo)
  variants: Variant[] = [
    { color: 'Black', size: 'S', priceDelta: 0, stock: 4 },
    { color: 'Black', size: 'M', priceDelta: 100, stock: 2 },
    { color: 'Blue', size: 'S', priceDelta: 50, stock: 0 },
    { color: 'Blue', size: 'M', priceDelta: 150, stock: 7 },
  ];

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    this.api
      .getProductById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((p) => {
        this.product = p;
        this.selectedImage = p.thumbnail;
        this.loading = false;
      });
  }

  pickVariant(v: Variant) {
    this.selectedVariant = v;
  }

  get finalPrice() {
    return (this.product?.price ?? 0) + (this.selectedVariant?.priceDelta ?? 0);
  }

  get inStock() {
    return (this.selectedVariant?.stock ?? 0) > 0;
  }

  private getVariantKey(): string {
    return `${this.selectedVariant?.color}/${this.selectedVariant?.size}`;
  }

  // ✅ qty in cart for selected variant
  get cartQtyForSelectedVariant(): number {
    if (!this.product || !this.selectedVariant) return 0;

    const variantKey = this.getVariantKey();

    const item = this.cart
      .items()
      .find((i) => i.productId === this.product.id && i.variant === variantKey);

    return item?.qty ?? 0;
  }

  // ✅ first add
  async addToCart() {
    if (!this.selectedVariant || !this.inStock) return;

    this.addingToCart = true;

    try {
      await this.cart.addItem({
        productId: this.product.id,
        title: this.product.title,
        price: this.finalPrice,
        thumbnail: this.product.thumbnail,
        variant: this.getVariantKey(),
        qty: 1,
        maxStock: this.selectedVariant.stock,
      });
    } finally {
      this.addingToCart = false;
    }
  }

  // ✅ +
  async increaseQtyFromPdp() {
    if (!this.selectedVariant || !this.inStock) return;

    await this.cart.addItem({
      productId: this.product.id,
      title: this.product.title,
      price: this.finalPrice,
      thumbnail: this.product.thumbnail,
      variant: this.getVariantKey(),
      qty: 1,
      maxStock: this.selectedVariant.stock,
    });
  }

  // ✅ -
  async decreaseQtyFromPdp() {
    if (!this.selectedVariant) return;

    const currentQty = this.cartQtyForSelectedVariant;
    const variantKey = this.getVariantKey();

    if (currentQty <= 1) {
      this.cart.removeItem(this.product.id, variantKey);
      return;
    }

    await this.cart.updateQty(this.product.id, variantKey, currentQty - 1);
  }
}
