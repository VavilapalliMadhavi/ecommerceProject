import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterModule, RouterOutlet } from '@angular/router';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from './services/auth.service';
import { CartService } from './services/cart.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterModule, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
})
export class AppComponent {
  auth = inject(AuthService);
  cart = inject(CartService);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private destroyRef = inject(DestroyRef);

  // ✅ Search stream for debounce
  private search$ = new Subject<string>();

  constructor() {
    this.search$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((value) => {
        // ✅ always go to /products while searching
        this.router.navigate(['/products'], {
          queryParams: {
            search: value || null,
            page: 1,
          },
          queryParamsHandling: 'merge',
        });
      });
  }

  onSearchInput(value: string) {
    this.search$.next(value.trim());
  }

  get cartCount() {
    return this.cart.items().reduce((sum, i) => sum + i.qty, 0);
  }

  async login() {
    this.auth.login();
    await this.cart.mergeGuestCartToBackend();
  }

  logout() {
    this.auth.logout();
  }
}
