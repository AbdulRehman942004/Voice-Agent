"use client";

import { useEffect, useState } from "react";

type Order = {
  id: number;
  order_number: string;
  total: number;
  status: string;
  created_at: string;
  items: { name: string; qty: number }[];
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    const load = () =>
      fetch("/api/orders", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setOrders(d.orders ?? []))
        .catch(() => {});
    load();
    const id = setInterval(load, 2000);
    return () => clearInterval(id);
  }, []);

  const statusColor: Record<string, string> = {
    confirmed: "from-brand/15 to-brand-dark/15 ring-brand/30 text-brand",
    out_for_delivery: "from-amber-400/15 to-amber-600/15 ring-amber-500/30 text-amber-600 dark:text-amber-400",
    delivered: "from-green-500/15 to-green-600/15 ring-green-500/30 text-green-600 dark:text-green-400",
  };

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Hero */}
      <div className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight text-foreground">
          Your <span className="brand-text">Orders</span>
        </h1>
        <p className="text-lg text-muted">
          {orders.length === 0
            ? "No orders yet. Build a cart and ask Mani to check out."
            : `${orders.length} ${orders.length === 1 ? "order" : "orders"}`}
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-3xl p-1.5 ring-1 ring-border/40 bg-gradient-to-br from-surface to-surface-2 shadow-lg">
          <div className="rounded-[calc(1.5rem-0.375rem)] bg-surface dark:bg-surface-2 p-12 text-center space-y-4">
            <div className="text-5xl">🛍️</div>
            <div className="space-y-2">
              <p className="text-base font-semibold text-foreground">No orders yet</p>
              <p className="text-sm text-muted/70">Your orders will appear here after checkout</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {orders.map((o, idx) => {
            const colorClass = statusColor[o.status] || statusColor.confirmed;
            return (
              <div
                key={o.id}
                className="group rounded-2xl p-1 ring-1 ring-border/40 bg-gradient-to-br from-surface to-surface-2 shadow-md hover:shadow-lg hover:scale-[1.02] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] animate-fade-up"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="rounded-[calc(0.5rem-0.25rem)] bg-surface dark:bg-surface-2 p-5 space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground text-sm">{o.order_number}</p>
                      <p className="text-xs text-muted/70 mt-0.5">
                        {new Date(o.created_at).toLocaleDateString()} at{" "}
                        {new Date(o.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ring-1 whitespace-nowrap ${colorClass}`}
                    >
                      {o.status === "confirmed"
                        ? "Confirmed"
                        : o.status === "out_for_delivery"
                          ? "Out for delivery"
                          : "Delivered"}
                    </span>
                  </div>

                  {/* Items */}
                  <div className="space-y-1.5 border-y border-border/40 py-3">
                    {o.items.slice(0, 3).map((item, i) => (
                      <p key={i} className="text-sm text-foreground/80">
                        {item.qty}× <span className="font-medium">{item.name}</span>
                      </p>
                    ))}
                    {o.items.length > 3 && (
                      <p className="text-xs text-muted/70 italic">
                        +{o.items.length - 3} more items
                      </p>
                    )}
                  </div>

                  {/* Total */}
                  <div className="flex justify-between items-center">
                    <p className="text-xs font-medium text-muted">Total</p>
                    <p className="text-lg font-bold brand-text">${o.total.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
