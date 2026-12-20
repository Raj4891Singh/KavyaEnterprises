import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_SETTINGS,
} from '../lib/brandTruth';
import { formatUserFriendlyError } from '../lib/firebase';
import {
  addToWishlist,
  fetchCategories,
  fetchCoupons,
  fetchHomepageContent,
  fetchOffers,
  fetchProducts,
  fetchTestimonials,
  fetchUserWishlist,
  fetchWebsiteSettings,
  removeFromWishlist,
} from '../lib/firestoreService';
import {
  CartItem,
  Category,
  Coupon,
  HomepageContent,
  Offer,
  Product,
  Testimonial,
  WebsiteSettings,
  WishlistItem,
} from '../types';
import { useAuth } from './AuthContext';

interface StoreContextValue {
  categories: Category[];
  products: Product[];
  homepageContent: HomepageContent;
  settings: WebsiteSettings;
  testimonials: Testimonial[];
  coupons: Coupon[];
  offers: Offer[];
  wishlist: WishlistItem[];
  cart: CartItem[];
  cartCount: number;
  loadingStore: boolean;
  storeError: string | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  refreshStorefront: () => Promise<void>;
  addToCart: (product: Product, quantity?: number, selectedColor?: string, notes?: string) => void;
  updateCartQuantity: (productId: string, selectedColor: string | undefined, quantity: number) => void;
  updateCartNotes: (productId: string, selectedColor: string | undefined, notes: string) => void;
  removeFromCart: (productId: string, selectedColor?: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { user, authReady } = useAuth();
  const [categories, setCategories] = useState<Category[]>(
    DEFAULT_CATEGORIES.map((c) => ({ ...c, createdAt: null, updatedAt: null })),
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [homepageContent, setHomepageContent] = useState<HomepageContent>({
    ...DEFAULT_HOMEPAGE_CONTENT,
    updatedAt: null,
  });
  const [settings, setSettings] = useState<WebsiteSettings>({
    ...DEFAULT_SETTINGS,
    updatedAt: null,
  });
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const refreshStorefront = useCallback(async () => {
    setLoadingStore(true);
    setStoreError(null);
    try {
      const [cats, prods, hp, sett, revs, coups, offs] = await Promise.all([
        fetchCategories(false),
        fetchProducts(false),
        fetchHomepageContent(),
        fetchWebsiteSettings(),
        fetchTestimonials(false),
        fetchCoupons(false),
        fetchOffers(false),
      ]);

      if (cats.length > 0) {
        setCategories(cats);
      } else {
        setCategories(DEFAULT_CATEGORIES.map((c) => ({ ...c, createdAt: null, updatedAt: null })));
      }
      setProducts(prods);
      if (hp) setHomepageContent(hp);
      if (sett) setSettings(sett);
      setTestimonials(revs);
      setCoupons(coups);
      setOffers(offs);
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Unable to load storefront catalog');
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  useEffect(() => {
    if (!authReady) return;
    if (!user || !user.emailVerified) {
      setWishlist([]);
      return;
    }
    fetchUserWishlist(user.uid)
      .then(setWishlist)
      .catch(() => setWishlist([]));
  }, [authReady, user]);

  const addToCart = useCallback(
    (product: Product, quantity?: number, selectedColor?: string, notes?: string) => {
      const qty = Math.max(product.moq || 1, quantity || product.moq || 1);
      const color = selectedColor || product.availableColors?.[0] || '';
      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.product.id === product.id && (i.selectedColor || '') === color,
        );
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = {
            ...updated[idx],
            quantity: updated[idx].quantity + qty,
            notes: notes ?? updated[idx].notes,
          };
          return updated;
        }
        return [...prev, { product, quantity: qty, selectedColor: color, notes: notes || '' }];
      });
      showToast(`Added ${qty} × ${product.name} to Enquiry Cart`);
    },
    [showToast],
  );

  const updateCartQuantity = useCallback(
    (productId: string, selectedColor: string | undefined, quantity: number) => {
      const color = selectedColor || '';
      setCart((prev) =>
        prev.map((item) => {
          if (item.product.id === productId && (item.selectedColor || '') === color) {
            return { ...item, quantity: Math.max(1, quantity) };
          }
          return item;
        }),
      );
    },
    [],
  );

  const updateCartNotes = useCallback(
    (productId: string, selectedColor: string | undefined, notes: string) => {
      const color = selectedColor || '';
      setCart((prev) =>
        prev.map((item) => {
          if (item.product.id === productId && (item.selectedColor || '') === color) {
            return { ...item, notes };
          }
          return item;
        }),
      );
    },
    [],
  );

  const removeFromCart = useCallback(
    (productId: string, selectedColor?: string) => {
      const color = selectedColor || '';
      setCart((prev) =>
        prev.filter(
          (item) => !(item.product.id === productId && (item.selectedColor || '') === color),
        ),
      );
    },
    [],
  );

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const isWishlisted = useCallback(
    (productId: string) => wishlist.some((w) => w.productId === productId),
    [wishlist],
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        showToast('Please sign in to save products to your wishlist.');
        return;
      }
      if (!user.emailVerified) {
        showToast('Please verify your email address to save wishlist items.');
        return;
      }
      try {
        const exists = wishlist.some((w) => w.productId === productId);
        if (exists) {
          await removeFromWishlist(user.uid, productId);
          setWishlist((prev) => prev.filter((w) => w.productId !== productId));
          showToast('Removed from Wishlist');
        } else {
          const added = await addToWishlist(user.uid, productId);
          setWishlist((prev) => [...prev, added]);
          showToast('Saved to Wishlist');
        }
      } catch (err) {
        showToast(formatUserFriendlyError(err, 'Unable to update wishlist right now.'));
      }
    },
    [user, wishlist, showToast],
  );

  const cartCount = useMemo(() => cart.length, [cart]);

  return (
    <StoreContext.Provider
      value={{
        categories,
        products,
        homepageContent,
        settings,
        testimonials,
        coupons,
        offers,
        wishlist,
        cart,
        cartCount,
        loadingStore,
        storeError,
        toastMessage,
        showToast,
        refreshStorefront,
        addToCart,
        updateCartQuantity,
        updateCartNotes,
        removeFromCart,
        clearCart,
        toggleWishlist,
        isWishlisted,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
