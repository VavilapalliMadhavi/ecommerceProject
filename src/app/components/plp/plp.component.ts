import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged, switchMap, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ApiService } from '../../services/api.service';
import { CartService } from '../../services/cart.service';
import { Product,SortBy } from '../../models/products.model';

@Component({
  selector: 'app-plp',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  templateUrl: './plp.component.html',
  styleUrl: './plp.component.scss',
})
export class PlpComponent {
  private api = inject(ApiService);
  private cart = inject(CartService);

  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);

  products: Product[] = [];
  brands: string[] = [];

  loading = false;
  total = 0;
  readonly pageSize = 12;

  form = this.fb.group({
    search: [''], // ✅ search comes from navbar via query param
    minPrice: [null as number | null],
    maxPrice: [null as number | null],
    brands: [[] as string[]],
    inStockOnly: [false],
    sortBy: ['newest' as SortBy],
    page: [1],
  });

  ngOnInit() {
    this.api.getBrands().subscribe((br) => (this.brands = br));

    // ✅ restore state from URL
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        this.form.patchValue(
          {
            search: params.get('search') ?? '',
            minPrice: params.get('minPrice') ? Number(params.get('minPrice')) : null,
            maxPrice: params.get('maxPrice') ? Number(params.get('maxPrice')) : null,
            brands: params.getAll('brands'),
            inStockOnly: params.get('inStockOnly') === 'true',
            sortBy: (params.get('sortBy') as SortBy) ?? 'newest',
            page: params.get('page') ? Number(params.get('page')) : 1,
          },
          { emitEvent: false }
        );

        this.fetchProducts();
      });

    // ✅ debounce for filter changes
    this.form.valueChanges
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        debounceTime(150),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b))
      )
      .subscribe(() => {
        this.form.patchValue({ page: 1 }, { emitEvent: false });
        this.syncUrl();
        this.fetchProducts();
      });
  }

  syncUrl() {
    const v = this.form.getRawValue();

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: v.search || null,
        minPrice: v.minPrice ?? null,
        maxPrice: v.maxPrice ?? null,
        brands: v.brands?.length ? v.brands : null,
        inStockOnly: v.inStockOnly ? true : null,
        sortBy: v.sortBy,
        page: v.page,
      },
      queryParamsHandling: 'merge',
    });
  }

  clearFilters() {
    this.form.patchValue(
      {
        search: '',
        minPrice: null,
        maxPrice: null,
        brands: [],
        inStockOnly: false,
        sortBy: 'newest',
        page: 1,
      },
      { emitEvent: true }
    );
  }

  goToPage(page: number) {
    this.form.patchValue({ page }, { emitEvent: false });
    this.syncUrl();
    this.fetchProducts();
  }

  totalPages() {
    return Math.ceil(this.total / this.pageSize);
  }

  fetchProducts() {
    const v = this.form.getRawValue();
    const skip = (v.page! - 1) * this.pageSize;

    this.loading = true;

    const request$ =
      v.search?.trim()
        ? this.api.searchProducts(v.search.trim(), skip, this.pageSize)
        : this.api.getProducts(skip, this.pageSize);

    request$
      .pipe(
        switchMap((res) => {
          let list = [...res.products];

          // ✅ filters
          if (v.minPrice != null) list = list.filter((p) => p.price >= v.minPrice!);
          if (v.maxPrice != null) list = list.filter((p) => p.price <= v.maxPrice!);

          if ((v.brands ?? []).length) {
            list = list.filter((p) => v.brands!.includes(p.brand));
          }

          if (v.inStockOnly) {
            list = list.filter((p) => p.stock > 0);
          }

          // ✅ sorting
          if (v.sortBy === 'priceAsc') list.sort((a, b) => a.price - b.price);
          if (v.sortBy === 'priceDesc') list.sort((a, b) => b.price - a.price);

          return of({ list, total: res.total });
        })
      )
      .subscribe({
        next: (data) => {
          this.products = data.list;
          this.total = data.total;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
        },
      });
  }

  // ✅ qty in cart
  getQtyInCart(productId: number): number {
    const item = this.cart.items().find(
      (i) => i.productId === productId && i.variant === 'default'
    );
    return item?.qty ?? 0;
  }

  async addToCartFromPlp(p: Product) {
    if (p.stock <= 0) return;

    await this.cart.addItem({
      productId: p.id,
      title: p.title,
      price: p.price,
      thumbnail: p.thumbnail,
      variant: 'default',
      qty: 1,
      maxStock: p.stock,
    });
  }

  async increaseQty(p: Product) {
    await this.addToCartFromPlp(p);
  }

  async decreaseQty(p: Product) {
    const currentQty = this.getQtyInCart(p.id);

    if (currentQty <= 1) {
      this.cart.removeItem(p.id, 'default');
      return;
    }

    await this.cart.updateQty(p.id, 'default', currentQty - 1);
  }
}
