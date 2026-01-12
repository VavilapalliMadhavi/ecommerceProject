import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class AuthService {
  user = signal<{ id: string; name: string } | null>(null);

  login() {
    this.user.set({ id: 'u1', name: 'Madhavi' });
  }

  logout() {
    this.user.set(null);
  }

  isLoggedIn() {
    return !!this.user();
  }
}
