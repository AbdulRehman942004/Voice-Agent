import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  const products = await query(
    "SELECT id, name, category, price::float AS price, unit, stock_qty " +
      "FROM products ORDER BY category, name"
  );
  return NextResponse.json({ products });
}
