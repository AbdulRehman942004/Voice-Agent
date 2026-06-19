"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type CartItem = {
  product_id: number;
  name: string;
  unit: string;
  qty: number;
  price: number;
  line_total: number;
};
export type Totals = {
  subtotal: number;
  tax: number;
  delivery_fee: number;
  total: number;
  item_count: number;
};
type Cart = { items: CartItem[]; totals: Totals };

const CartContext = createContext<{ cart: Cart | null; refresh: () => void }>({
  cart: null,
  refresh: () => {},
});

/**
 * Polls the cart every ~1.2s so the UI reflects what Mani does by voice in
 * near real-time (add an item, change a quantity, check out) without any manual
 * refresh. Simple and rock-solid for a live demo.
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<Cart | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.ok) setCart(await res.json());
    } catch {
      /* ignore transient errors during polling */
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, 1200);
    return () => clearInterval(id);
  }, [refresh]);

  return <CartContext.Provider value={{ cart, refresh }}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
