export interface Product {
  id: number;
  title: string;
  brand: string;
  description: string;
  price: number;
  stock: number;
  thumbnail: string;
  images: string[];
}

export type SortBy = 'priceAsc' | 'priceDesc' | 'newest';
