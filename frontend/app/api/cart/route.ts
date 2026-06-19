import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";

const TAX_RATE = 0.08;
const DELIVERY_FEE = 4.99;
const FREE_DELIVERY_THRESHOLD = 50;

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const items = await query<{
    product_id: number; name: string; unit: string; qty: number; price: number; line_total: number;
  }>(
    `SELECT ci.product_id, p.name, p.unit, ci.qty, p.price::float AS price,
            (ci.qty * p.price)::float AS line_total
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     JOIN carts c ON c.id = ci.cart_id
     WHERE c.user_id = $1 AND c.status = 'active'
     ORDER BY p.name`,
    [session.user_id]
  );

  const subtotal = items.reduce((s, i) => s + i.line_total, 0);
  const tax = subtotal * TAX_RATE;
  const delivery_fee = subtotal === 0 || subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  const round = (n: number) => Math.round(n * 100) / 100;

  return NextResponse.json({
    items,
    totals: {
      subtotal: round(subtotal),
      tax: round(tax),
      delivery_fee: round(delivery_fee),
      total: round(subtotal + tax + delivery_fee),
      item_count: items.reduce((s, i) => s + i.qty, 0),
    },
  });
}
