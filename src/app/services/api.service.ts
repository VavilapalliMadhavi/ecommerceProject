import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { map } from 'rxjs';
import { Product } from '../models/products.model';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private base = 'https://dummyjson.com/products';

  constructor(private http: HttpClient) {}

  getProducts(skip: number, limit: number) {
    return this.http.get<any>(`${this.base}?limit=${limit}&skip=${skip}`).pipe(
      map(res => ({
        products: res.products as Product[],
        total: res.total as number
      }))
    );
  }


  searchProducts(q: string, skip: number, limit: number) {
    return this.http.get<any>(`${this.base}/search?q=${encodeURIComponent(q)}&limit=${limit}&skip=${skip}`).pipe(
      map(res => ({
        products: res.products as Product[],
        total: res.total as number
      }))
    );
  }

  getProductById(id: number) {
    return this.http.get<Product>(`${this.base}/${id}`);
  }

  getBrands() {
    return this.http.get<any>(`${this.base}?limit=100`).pipe(
      map(res => {
        const brands = [...new Set((res.products as Product[]).map(p => p.brand))];
        return brands.sort();
      })
    );
  }
}
