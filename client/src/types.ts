import type { Loc } from './i18n';

export interface LookItem {
  name: Loc;
  type: string;
  color: string;
}

export interface Look {
  id: string;
  kind: 'look' | 'item'; // "look" = готовый комплект, "item" = отдельная вещь
  name: string;
  price: number;
  originalPrice: number;
  discount: number;
  category: string;
  season: string;
  sizes: string[];
  colors: string[];
  rating: number;
  reviewsCount: number;
  stock: number;
  inStock: boolean;
  images: string[];
  description: Loc;
  stylistNote: Loc;
  materials: Loc;
  care: Loc;
  items: LookItem[];
  slot?: string; // для отдельных вещей: слот примерочной (top/bottom/shoes/outer/head/accessory)
  tags: string[];
  createdAt: string;
  popularity: number;
}

export interface Review {
  id: string;
  author: string;
  rating: number;
  text: Loc;
  photo: string | null;
  date: string;
}

export interface CartItem {
  lookId: string;
  name: string;
  image: string;
  size: string;
  price: number;
  quantity: number;
}

export interface CartSummary {
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  promo: { code: string; type: string; value: number; label: string } | null;
}

export interface Order {
  id: string;
  userEmail: string | null;
  items: CartItem[];
  subtotal: number;
  discount: number;
  shipping: {
    method: string;
    label: string;
    days: string;
    price: number;
    trackNumber: string | null;
    address: string | null;
    city: string | null;
  };
  total: number;
  status: 'processing' | 'shipped' | 'delivered' | 'cancelled';
  customer: { name: string; email: string; phone: string };
  payment: { method: string; status: string; paidAt: string | null };
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
}
