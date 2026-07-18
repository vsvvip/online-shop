import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, Look, User } from './types';
import type { Lang } from './i18n';

interface Toast {
  id: number;
  message: string;
}

interface State {
  cart: CartItem[];
  favorites: string[];
  user: User | null;
  toasts: Toast[];
  lang: Lang;
  setLang: (l: Lang) => void;

  // Outfit builder: maps a slot (top/bottom/shoes/outer/head/accessory) to a look id.
  outfit: Record<string, string>;
  setOutfitSlot: (slot: string, lookId: string | null) => void;
  clearOutfit: () => void;

  addToCart: (look: Look, size: string, quantity?: number) => void;
  removeFromCart: (lookId: string, size: string) => void;
  setQuantity: (lookId: string, size: string, quantity: number) => void;
  clearCart: () => void;
  cartCount: () => number;

  toggleFavorite: (lookId: string) => void;
  isFavorite: (lookId: string) => boolean;

  setUser: (user: User | null) => void;

  pushToast: (message: string) => void;
  dismissToast: (id: number) => void;
}

let toastId = 0;

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      cart: [],
      favorites: [],
      user: null,
      toasts: [],
      lang: 'ru',
      setLang: (l) => set({ lang: l }),

      outfit: {},
      setOutfitSlot: (slot, lookId) => {
        const outfit = { ...get().outfit };
        if (lookId) outfit[slot] = lookId;
        else delete outfit[slot];
        set({ outfit });
      },
      clearOutfit: () => set({ outfit: {} }),

      addToCart: (look, size, quantity = 1) => {
        const cart = [...get().cart];
        const existing = cart.find((c) => c.lookId === look.id && c.size === size);
        if (existing) {
          existing.quantity += quantity;
        } else {
          cart.push({
            lookId: look.id,
            name: look.name,
            image: look.images[0],
            size,
            price: look.price,
            quantity,
          });
        }
        set({ cart });
        const msg =
          get().lang === 'uz'
            ? `«${look.name}» (${size}) savatga qo‘shildi`
            : `«${look.name}» (${size}) добавлен в корзину`;
        get().pushToast(msg);
      },

      removeFromCart: (lookId, size) =>
        set({ cart: get().cart.filter((c) => !(c.lookId === lookId && c.size === size)) }),

      setQuantity: (lookId, size, quantity) =>
        set({
          cart: get()
            .cart.map((c) =>
              c.lookId === lookId && c.size === size ? { ...c, quantity: Math.max(1, quantity) } : c
            ),
        }),

      clearCart: () => set({ cart: [] }),

      cartCount: () => get().cart.reduce((n, c) => n + c.quantity, 0),

      toggleFavorite: (lookId) => {
        const favorites = get().favorites;
        set({
          favorites: favorites.includes(lookId)
            ? favorites.filter((id) => id !== lookId)
            : [...favorites, lookId],
        });
      },
      isFavorite: (lookId) => get().favorites.includes(lookId),

      setUser: (user) => set({ user }),

      pushToast: (message) => {
        const id = ++toastId;
        set({ toasts: [...get().toasts, { id, message }] });
        setTimeout(() => get().dismissToast(id), 3200);
      },
      dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
    }),
    {
      name: 'jojo-looks',
      partialize: (s) => ({ cart: s.cart, favorites: s.favorites, user: s.user, lang: s.lang, outfit: s.outfit }),
    }
  )
);
