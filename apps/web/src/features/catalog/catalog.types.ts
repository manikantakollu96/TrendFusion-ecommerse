export type Audience = 'MEN' | 'WOMEN' | 'KIDS';

export interface Category {
  id: string;
  name: string;
  slug: string;
  audience: Audience;
  subcategories?: Array<{ id: string; name: string; slug: string }>;
}

export interface ProductVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  stock: number;
  priceMinorUnits: number;
  discountPriceMinorUnits?: number | null;
  isActive: boolean;
  available: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  audience: Audience;
  category: { id: string; name: string; slug: string };
  subcategory: { id: string; name: string; slug: string };
  brand: string;
  images: Array<{ url: string; publicId?: string; altText?: string }>;
  variants: ProductVariant[];
  currency: string;
  approvalStatus?: string;
  status?: string;
  isFeatured?: boolean;
  ratingAverage: number;
  ratingCount: number;
  seller?: { shopName: string; slug: string; shopLogo?: string };
  createdAt: string;
}

export interface Pagination { page: number; limit: number; total: number; totalPages: number }
export interface ProductList { items: Product[]; pagination: Pagination }
export interface CategoryList { categories: Category[] }
export interface ProductReviews {
  items: Array<{ id: string; rating: number; title?: string; body: string; user?: { name: string }; createdAt: string }>;
  ratingAverage: number;
  ratingCount: number;
  pagination: Pagination;
}

export interface ProductQuery {
  page?: number; limit?: number; audience?: Audience; category?: string; subcategory?: string;
  size?: string; color?: string; minPrice?: number; maxPrice?: number; q?: string;
  featured?: boolean;
  rating?: number;
  sort?: 'latest' | 'oldest' | 'price_asc' | 'price_desc' | 'popular' | 'deals';
}
