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
  inStock?: boolean;
}

export const api = {
  getLooks(filters: CatalogFilters = {}): Promise<{ count: number; looks: Look[]; priceRange: { min: number; max: number } }> {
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
    if (filters.inStock) p.set('inStock', '1');
    return req(`/looks?${p.toString()}`);
  },
  getFeatured(): Promise<{ looks: Look[] }> {
    return req('/looks/featured');
  },
  getLook(id: string): Promise<{ look: Look; reviews: Review[] }> {
    return req(`/looks/${id}`);
  },
  cartSummary(
    items: CartItem[],
    shippingMethod?: string,
    opts?: { code?: string | null; userPhone?: string | null }
  ): Promise<CartSummary> {
    return req('/cart/summary', {
      method: 'POST',
      body: JSON.stringify({ items, shippingMethod, ...opts }),
    });
  },
  validateReferral(code: string): Promise<{ valid: boolean; code: string; blogger: string; discountPercent: number }> {
    return req(`/referral/${encodeURIComponent(code)}`);
  },
  getLoyalty(phone: string): Promise<{
    level: number; percent: number; count: number; baseLevel: number;
    ordersToNext: number; nextPercent: number | null; daysInactive: number;
  }> {
    return req(`/loyalty?phone=${encodeURIComponent(phone)}`);
  },
  partnerLogin(login: string, password: string): Promise<{
    code: string; blogger: string; discountPercent: number; commissionPercent: number;
    stats: { uses: number; salesTotal: number; commissionTotal: number; commissionConfirmed: number };
    orders: { id: string; createdAt: string; total: number; status: string; paymentStatus: string; commission: number }[];
  }> {
    return req('/partner/login', { method: 'POST', body: JSON.stringify({ login, password }) });
  },
  validatePromo(code: string): Promise<{ valid: boolean; code: string; label: string }> {
    return req('/promo/validate', { method: 'POST', body: JSON.stringify({ code }) });
  },
  createOrder(payload: {
    items: CartItem[];
    customer: { name: string; email: string; phone: string };
    shipping: { method: string; city: string; address: string; geo?: { lat: number; lng: number } | null };
    paymentMethod?: string;
    code?: string | null;
    userPhone?: string | null;
  }): Promise<{ order: Order }> {
    return req('/orders', { method: 'POST', body: JSON.stringify(payload) });
  },
  getCard(): Promise<{ number: string; holder: string; bank: string }> {
    return req('/payment/card');
  },
  support(payload: { name: string; phone: string; text: string }): Promise<{ ok: boolean }> {
    return req('/support', { method: 'POST', body: JSON.stringify(payload) });
  },
  notifyRestock(payload: { lookId: string; size: string; color?: string; phone: string }): Promise<{ ok: boolean; already?: boolean }> {
    return req('/notify', { method: 'POST', body: JSON.stringify(payload) });
  },
  getOrder(id: string): Promise<{ order: Order }> {
    return req(`/orders/${id}`);
  },
  getOrders(phone: string): Promise<{ orders: Order[] }> {
    return req(`/orders?phone=${encodeURIComponent(phone)}`);
  },
  login(phone: string, password: string): Promise<{ user: User; token: string }> {
    return req('/auth/login', { method: 'POST', body: JSON.stringify({ phone, password }) });
  },
  register(name: string, phone: string, password: string): Promise<{ user: User; token: string }> {
    return req('/auth/register', { method: 'POST', body: JSON.stringify({ name, phone, password }) });
  },
};
