"use client";

import { useCart } from "@/components/CartProvider";

const money = (n: number) => `$${n.toFixed(2)}`;

export default function CartPage() {
  const { cart } = useCart();
  const items = cart?.items ?? [];
  const totals = cart?.totals;

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Hero */}
      <div className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight text-foreground">
          Your <span className="brand-text">Cart</span>
        </h1>
        <p className="text-lg text-muted">
          {items.length === 0
            ? "Nothing here yet. Ask Mani to add items."
            : `${items.length} ${items.length === 1 ? "item" : "items"} ready to order`}
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-3xl p-1.5 ring-1 ring-border/40 bg-gradient-to-br from-surface to-surface-2 shadow-lg">
          <div className="rounded-[calc(1.5rem-0.375rem)] bg-surface dark:bg-surface-2 p-12 text-center space-y-4">
            <div className="text-5xl">📦</div>
            <div className="space-y-2">
              <p className="text-base font-semibold text-foreground">Cart is empty</p>
              <p className="text-sm text-muted/70">Say "add two gallons of milk" to get started</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Items table */}
          <div className="rounded-3xl p-1.5 ring-1 ring-border/40 bg-gradient-to-br from-surface to-surface-2 shadow-lg overflow-hidden">
            <div className="rounded-[calc(1.5rem-0.375rem)] bg-surface dark:bg-surface-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/40 bg-black/3 dark:bg-white/3">
                    <th className="px-6 py-4 text-left font-bold text-foreground">Item</th>
                    <th className="px-6 py-4 text-center font-bold text-foreground">Qty</th>
                    <th className="px-6 py-4 text-right font-bold text-foreground">Price</th>
                    <th className="px-6 py-4 text-right font-bold text-foreground">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {items.map((i) => (
                    <tr key={i.product_id} className="hover:bg-black/3 dark:hover:bg-white/3 transition-colors duration-300">
                      <td className="px-6 py-4 font-medium text-foreground">{i.name}</td>
                      <td className="px-6 py-4 text-center text-muted/80">{i.qty}</td>
                      <td className="px-6 py-4 text-right text-muted/80">{money(i.price)}</td>
                      <td className="px-6 py-4 text-right font-semibold text-foreground">{money(i.line_total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals card */}
          {totals && (
            <div className="rounded-3xl p-1.5 ring-1 ring-border/40 bg-gradient-to-br from-brand-light/10 to-brand-dark/10 shadow-lg">
              <div className="rounded-[calc(1.5rem-0.375rem)] bg-surface dark:bg-surface-2 p-6 space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <Row label="Subtotal" value={money(totals.subtotal)} />
                  <Row label="Tax (8%)" value={money(totals.tax)} />
                  <Row
                    label="Delivery"
                    value={totals.delivery_fee === 0 ? "Free" : money(totals.delivery_fee)}
                  />
                  <Row label="Items" value={`${totals.item_count}`} muted />
                </div>
                <div className="border-t border-border/40 pt-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-bold text-foreground">Total</span>
                    <span className="text-3xl font-bold brand-text">{money(totals.total)}</span>
                  </div>
                </div>
                <p className="text-xs text-muted/70 italic text-center pt-2">
                  Say "place my order" to checkout with delivery
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  muted,
}: {
  label: string;
  value: string;
  muted?: boolean;
}) {
  return (
    <div className={muted ? "text-xs text-muted/60" : "text-sm"}>
      <p className={muted ? "" : "text-muted/80"}>{label}</p>
      <p className={`font-semibold ${muted ? "text-muted/70" : "text-foreground"}`}>{value}</p>
    </div>
  );
}
