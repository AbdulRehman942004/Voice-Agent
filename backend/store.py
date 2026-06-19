"""
store.py — Mani's data layer.

Pure async Postgres functions (via asyncpg) that the agent's tools call.
Kept separate from tools.py so the database logic is testable on its own and
the tool layer stays focused on turning results into short, spoken-friendly text.

Money rules (mock business logic):
  - Sales tax        : 8%
  - Delivery fee     : $4.99, waived on orders of $50 or more
"""
from __future__ import annotations

import secrets
from decimal import Decimal, ROUND_HALF_UP

from db import get_pool

TAX_RATE = Decimal("0.08")
DELIVERY_FEE = Decimal("4.99")
FREE_DELIVERY_THRESHOLD = Decimal("50.00")


def _money(d: Decimal) -> float:
    """Round a Decimal to cents and hand back a float for easy formatting."""
    return float(d.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


# ---------------------------------------------------------------- carts -----

async def get_or_create_active_cart(user_id: int) -> int:
    """Return the user's active cart id, creating one if none exists."""
    pool = await get_pool()
    async with pool.acquire() as con:
        row = await con.fetchrow(
            "SELECT id FROM carts WHERE user_id=$1 AND status='active' "
            "ORDER BY id DESC LIMIT 1",
            user_id,
        )
        if row:
            return row["id"]
        row = await con.fetchrow(
            "INSERT INTO carts (user_id, status) VALUES ($1, 'active') RETURNING id",
            user_id,
        )
        return row["id"]


# ------------------------------------------------------------- products -----

async def search_products(query: str | None = None, category: str | None = None,
                          limit: int = 8) -> list[dict]:
    """Search the catalog by name fragment and/or category."""
    pool = await get_pool()
    clauses, args = [], []
    if query:
        args.append(f"%{query.lower()}%")
        clauses.append(f"LOWER(name) LIKE ${len(args)}")
    if category:
        args.append(category.lower())
        clauses.append(f"LOWER(category) = ${len(args)}")
    where = (" WHERE " + " AND ".join(clauses)) if clauses else ""
    args.append(limit)
    sql = (f"SELECT id, name, category, price, unit, stock_qty FROM products"
           f"{where} ORDER BY name LIMIT ${len(args)}")
    async with pool.acquire() as con:
        rows = await con.fetch(sql, *args)
    return [dict(r) for r in rows]


async def find_product(name: str) -> dict | None:
    """Best-effort single-product lookup by (fuzzy) name."""
    results = await search_products(query=name, limit=1)
    return results[0] if results else None


async def suggest_substitutions(product_id: int, limit: int = 2) -> list[dict]:
    """In-stock alternatives in the same category as an out-of-stock item."""
    pool = await get_pool()
    async with pool.acquire() as con:
        rows = await con.fetch(
            "SELECT id, name, category, price, unit, stock_qty FROM products "
            "WHERE category = (SELECT category FROM products WHERE id=$1) "
            "AND id <> $1 AND stock_qty > 0 ORDER BY stock_qty DESC LIMIT $2",
            product_id, limit,
        )
    return [dict(r) for r in rows]


# ---------------------------------------------------------- cart items ------

async def add_to_cart(cart_id: int, product_id: int, qty: int) -> None:
    pool = await get_pool()
    async with pool.acquire() as con:
        await con.execute(
            "INSERT INTO cart_items (cart_id, product_id, qty) VALUES ($1,$2,$3) "
            "ON CONFLICT (cart_id, product_id) "
            "DO UPDATE SET qty = cart_items.qty + EXCLUDED.qty",
            cart_id, product_id, qty,
        )


async def set_quantity(cart_id: int, product_id: int, qty: int) -> None:
    pool = await get_pool()
    async with pool.acquire() as con:
        if qty <= 0:
            await con.execute(
                "DELETE FROM cart_items WHERE cart_id=$1 AND product_id=$2",
                cart_id, product_id,
            )
        else:
            await con.execute(
                "UPDATE cart_items SET qty=$3 WHERE cart_id=$1 AND product_id=$2",
                cart_id, product_id, qty,
            )


async def remove_from_cart(cart_id: int, product_id: int) -> None:
    pool = await get_pool()
    async with pool.acquire() as con:
        await con.execute(
            "DELETE FROM cart_items WHERE cart_id=$1 AND product_id=$2",
            cart_id, product_id,
        )


async def get_cart(cart_id: int) -> list[dict]:
    pool = await get_pool()
    async with pool.acquire() as con:
        rows = await con.fetch(
            "SELECT ci.product_id, p.name, p.unit, ci.qty, p.price, "
            "       (ci.qty * p.price) AS line_total "
            "FROM cart_items ci JOIN products p ON p.id = ci.product_id "
            "WHERE ci.cart_id=$1 ORDER BY p.name",
            cart_id,
        )
    return [dict(r) for r in rows]


async def cart_totals(cart_id: int) -> dict:
    """Subtotal, tax, delivery fee and grand total for the cart."""
    items = await get_cart(cart_id)
    subtotal = sum((Decimal(str(i["price"])) * i["qty"] for i in items), Decimal("0"))
    tax = subtotal * TAX_RATE
    delivery = Decimal("0") if subtotal >= FREE_DELIVERY_THRESHOLD or subtotal == 0 \
        else DELIVERY_FEE
    total = subtotal + tax + delivery
    return {
        "subtotal": _money(subtotal),
        "tax": _money(tax),
        "delivery_fee": _money(delivery),
        "total": _money(total),
        "item_count": sum(i["qty"] for i in items),
    }


# ------------------------------------------------------ delivery slots ------

async def available_slots() -> list[dict]:
    """Delivery slots that still have capacity, soonest first."""
    pool = await get_pool()
    async with pool.acquire() as con:
        rows = await con.fetch(
            "SELECT id, window_start, window_end, capacity, booked "
            "FROM delivery_slots WHERE booked < capacity "
            "AND window_start > now() ORDER BY window_start"
        )
    return [dict(r) for r in rows]


async def slot_is_open(slot_id: int) -> bool:
    pool = await get_pool()
    async with pool.acquire() as con:
        row = await con.fetchrow(
            "SELECT (booked < capacity) AS ok FROM delivery_slots WHERE id=$1",
            slot_id,
        )
    return bool(row and row["ok"])


# ------------------------------------------------------------- orders -------

async def place_order(user_id: int, cart_id: int, slot_id: int | None) -> dict:
    """
    Finalize an order atomically: snapshot line items, decrement stock,
    book the slot, mark the cart ordered, and return the receipt.
    """
    items = await get_cart(cart_id)
    if not items:
        raise ValueError("cart is empty")
    totals = await cart_totals(cart_id)
    order_number = "MANI-" + secrets.token_hex(3).upper()

    pool = await get_pool()
    async with pool.acquire() as con:
        async with con.transaction():
            order = await con.fetchrow(
                "INSERT INTO orders (order_number, user_id, slot_id, subtotal, tax, "
                "delivery_fee, total) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
                order_number, user_id, slot_id, totals["subtotal"], totals["tax"],
                totals["delivery_fee"], totals["total"],
            )
            order_id = order["id"]
            for it in items:
                await con.execute(
                    "INSERT INTO order_items (order_id, product_id, qty, "
                    "price_at_purchase) VALUES ($1,$2,$3,$4)",
                    order_id, it["product_id"], it["qty"], it["price"],
                )
                await con.execute(
                    "UPDATE products SET stock_qty = GREATEST(stock_qty - $2, 0) "
                    "WHERE id=$1", it["product_id"], it["qty"],
                )
            if slot_id is not None:
                await con.execute(
                    "UPDATE delivery_slots SET booked = booked + 1 WHERE id=$1",
                    slot_id,
                )
            await con.execute(
                "UPDATE carts SET status='ordered' WHERE id=$1", cart_id
            )
    return {"order_number": order_number, **totals}
