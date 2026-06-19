import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const orders = await query<{
    id: number; order_number: string; total: number; status: string; created_at: string;
    items: { name: string; qty: number }[];
  }>(
    `SELECT o.id, o.order_number, o.total::float AS total, o.status, o.created_at,
            COALESCE(
              json_agg(json_build_object('name', p.name, 'qty', oi.qty)
                       ORDER BY p.name) FILTER (WHERE oi.id IS NOT NULL), '[]'
            ) AS items
     FROM orders o
     LEFT JOIN order_items oi ON oi.order_id = o.id
     LEFT JOIN products p ON p.id = oi.product_id
     WHERE o.user_id = $1
     GROUP BY o.id
     ORDER BY o.created_at DESC
     LIMIT 20`,
    [session.user_id]
  );

  return NextResponse.json({ orders });
}
