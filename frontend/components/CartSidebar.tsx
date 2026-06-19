"use client";

import { useCart } from "@/components/CartProvider";

const money = (n: number) => `$${n.toFixed(2)}`;

export function CartSidebar() {
  const { cart } = useCart();
  const items = cart?.items ?? [];
  const totals = cart?.totals;

  return (
    <div className="rounded-2xl bg-white dark:bg-surface border border-border shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <h2 className="text-sm font-semibold text-foreground">Your Cart</h2>
        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-brand/10 text-brand">
          {totals?.item_count ?? 0}
        </span>
      </div>

      {/* Items */}
      {items.length === 0 ? (
        <div className="px-4 py-6 text-center">
          <p className="text-xs text-muted">Ask Mani to add items</p>
        </div>
      ) : (
        <ul className="max-h-40 overflow-y-auto divide-y divide-border">
          {items.map((i) => (
            <li key={i.product_id} className="flex items-center justify-between gap-2 px-4 py-2.5">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground truncate">{i.name}</p>
                <p className="text-[11px] text-muted">{i.qty}× {i.unit}</p>
              </div>
              <p className="text-xs font-semibold text-foreground shrink-0">{money(i.line_total)}</p>
            </li>
          ))}
        </ul>
      )}

      {/* Totals */}
      {totals && totals.item_count > 0 && (
        <div className="px-4 py-3 border-t border-border space-y-1.5 bg-surface-2/50 dark:bg-white/3">
          <TotalsRow label="Subtotal" value={money(totals.subtotal)} />
          <TotalsRow label="Tax (8%)" value={money(totals.tax)} />
          <TotalsRow
            label="Delivery"
            value={totals.delivery_fee === 0 ? "Free" : money(totals.delivery_fee)}
          />
          <div className="flex items-center justify-between pt-1.5 border-t border-border">
            <span className="text-sm font-bold text-foreground">Total</span>
            <span className="text-base font-bold brand-text">{money(totals.total)}</span>
          </div>
          <p className="text-[11px] text-muted italic text-center pt-1">
            Say "check out" to place your order
          </p>
        </div>
      )}
    </div>
  );
}

function TotalsRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center text-xs">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}
