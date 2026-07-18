import type { CartItem, CartSummary, Look, Order, Review, User } from './types';

const BASE = '/api';

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Ошибка запроса (${res.status})`);
  }
  return res.json();
}

export interface CatalogFilters {
  kind?: string;
  category?: string[];
  season?: string[];
  size?: string[];
  color?: string[];
  minPrice?: number;
  maxPrice?: number;
  sort?: string;
  q?: string;
}

export const api = {
  getLooks(filters: CatalogFilters = {}): Promise<{ count: number; looks: Look[] }> {
    const p = new URLSearchParams();
    if (filters.kind) p.set('kind', filters.kind);
    if (filters.category?.length) p.set('category', filters.category.join(','));
    if (filters.season?.length) p.set('season', filters.season.join(','));
    if (filters.size?.length) p.set('size', filters.size.join(','));
    if (filters.color?.length) p.set('color', filters.color.join(','));
    if (filters.minPrice != null) p.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice != null) p.set('maxPrice', String(filters.maxPrice));
    if (filters.sort) p.set('sort', filters.sort);
    if (filters.q) p.set('q', filters.q);
    return req(`/looks?${p.toString()}`);
  },
  getFeatured(): Promise<{ looks: Look[] }> {
    return req('/looks/featured');
  },
  getLook(id: string): Promise<{ look: Look; reviews: Review[] }> {
    return req(`/looks/${id}`);
  },
  cartSummary(items: CartItem[], shippingMethod?: string, promoCode?: string | null): Promise<CartSummary> {
    return req('/cart/summary', {
      method: 'POST',
      body: JSON.stringify({ items, shippingMethod, promoCode }),
    });
  },
  validatePromo(code: string): Promise<{ valid: boolean; code: string; label: string }> {
    return req('/promo/validate', { method: 'POST', body: JSON.stringify({ code }) });
  },
  createOrder(payload: {
    items: CartItem[];
    customer: { name: string; email: string; phone: string };
    shipping: { method: string; city: string; address: string };
    promoCode?: string | null;
    userEmail?: string | null;
  }): Promise<{ order: Order }> {
    return req('/orders', { method: 'POST', body: JSON.stringify(payload) });
  },
  createPayment(orderId: string): Promise<{ paymentId: string; confirmationUrl: string }> {
    return req('/payment/create', { method: 'POST', body: JSON.stringify({ orderId }) });
  },
  confirmPayment(orderId: string): Promise<{ order: Order }> {
    return req('/payment/confirm', { method: 'POST', body: JSON.stringify({ orderId }) });
  },
  getOrder(id: string): Promise<{ order: Order }> {
    return req(`/orders/${id}`);
  },
  getOrders(email: string): Promise<{ orders: Order[] }> {
    return req(`/orders?email=${encodeURIComponent(email)}`);
  },
  login(email: string, password: string): Promise<{ user: User; token: string }> {
    return req('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  },
  register(name: string, email: string, password: string): Promise<{ user: User; token: string }> {
    return req('/auth/register', { method: 'POST', body: JSON.stringify({ name, email, password }) });
  },
};
