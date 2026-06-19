"""
tools.py — Mani's function tools (what the LLM can actually *do*).

Each tool is name-based and voice-first: the model refers to products by name
(never database ids), and every tool returns one short, speakable sentence.
The heavy lifting lives in store.py; this layer resolves names, handles the
"not found" / "out of stock" cases, and phrases results for the ear.

Tool inventory (business):
  1. search_products       6. update_quantity      10. select_delivery_slot
  2. check_stock           7. view_cart            11. checkout  (place order)
  3. suggest_substitute    8. get_order_total
  4. add_item              9. list_delivery_slots
  5. remove_item
Frontend-control tools (theme / navigation / logout) live in app_control.py.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from livekit.agents import RunContext, function_tool

import store


@dataclass
class ManiUserData:
    """Per-session state threaded through every tool via RunContext.userdata."""
    user_id: int
    cart_id: int | None = None
    offered_slots: dict[int, int] = field(default_factory=dict)  # spoken# -> slot id
    selected_slot_id: int | None = None
    room: object | None = None  # rtc.Room handle, used by app-control RPC tools


async def _cart(ud: ManiUserData) -> int:
    """Lazily resolve (and cache) the user's active cart id."""
    if ud.cart_id is None:
        ud.cart_id = await store.get_or_create_active_cart(ud.user_id)
    return ud.cart_id


def _price(p) -> str:
    return f"${float(p):.2f}"


def _slot_label(s: dict) -> str:
    start, end = s["window_start"], s["window_end"]
    return f"{start.strftime('%A')} {start.strftime('%-I:%M %p')} to {end.strftime('%-I:%M %p')}"


# ----------------------------------------------------------- discovery ------

@function_tool()
async def search_products(ctx: RunContext[ManiUserData], query: str | None = None,
                          category: str | None = None) -> str:
    """Search the grocery catalog by item name and/or category (produce, dairy,
    bakery, pantry, beverages, frozen, household). Use when the customer asks
    what's available or looks for an item."""
    results = await store.search_products(query=query, category=category)
    if not results:
        return f"I couldn't find anything matching {query or category}."
    parts = []
    for r in results[:5]:
        stock = "in stock" if r["stock_qty"] > 0 else "out of stock"
        parts.append(f"{r['name']} at {_price(r['price'])} per {r['unit']} ({stock})")
    more = "" if len(results) <= 5 else f" …and {len(results) - 5} more."
    return "Here's what I found: " + "; ".join(parts) + "." + more


@function_tool()
async def check_stock(ctx: RunContext[ManiUserData], product_name: str) -> str:
    """Check whether a specific product is in stock and its price."""
    p = await store.find_product(product_name)
    if not p:
        return f"We don't carry {product_name}."
    if p["stock_qty"] <= 0:
        return f"{p['name']} is currently out of stock."
    return f"{p['name']} is in stock at {_price(p['price'])} per {p['unit']}."


@function_tool()
async def suggest_substitute(ctx: RunContext[ManiUserData], product_name: str) -> str:
    """Suggest in-stock alternatives for an item, used especially when the
    requested product is out of stock."""
    p = await store.find_product(product_name)
    if not p:
        return f"We don't carry {product_name}, so I can't suggest a swap."
    subs = await store.suggest_substitutions(p["id"])
    if not subs:
        return f"I don't have a good substitute for {p['name']} right now."
    listed = "; ".join(f"{s['name']} at {_price(s['price'])}" for s in subs)
    return f"Instead of {p['name']}, I can offer: {listed}. Want me to add one?"


# ------------------------------------------------------------- cart ---------

@function_tool()
async def add_item(ctx: RunContext[ManiUserData], product_name: str,
                   quantity: int = 1) -> str:
    """Add a quantity of a product to the customer's cart. If the item is out of
    stock, this returns substitution options instead of adding it."""
    p = await store.find_product(product_name)
    if not p:
        return f"We don't carry {product_name}. Want me to look for something similar?"
    if p["stock_qty"] <= 0:
        subs = await store.suggest_substitutions(p["id"])
        if subs:
            listed = "; ".join(f"{s['name']}" for s in subs)
            return (f"{p['name']} is out of stock. I can swap in {listed} instead — "
                    f"want one of those?")
        return f"{p['name']} is out of stock and I don't have a substitute right now."
    cart = await _cart(ctx.userdata)
    qty = max(1, quantity)
    await store.add_to_cart(cart, p["id"], qty)
    return f"Added {qty} {p['name']} to your cart."


@function_tool()
async def remove_item(ctx: RunContext[ManiUserData], product_name: str) -> str:
    """Remove a product entirely from the cart."""
    p = await store.find_product(product_name)
    if not p:
        return f"I don't see {product_name} to remove."
    cart = await _cart(ctx.userdata)
    await store.remove_from_cart(cart, p["id"])
    return f"Removed {p['name']} from your cart."


@function_tool()
async def update_quantity(ctx: RunContext[ManiUserData], product_name: str,
                          quantity: int) -> str:
    """Set the exact quantity of a product already in the cart (0 removes it)."""
    p = await store.find_product(product_name)
    if not p:
        return f"I don't see {product_name} in the catalog."
    cart = await _cart(ctx.userdata)
    await store.set_quantity(cart, p["id"], quantity)
    if quantity <= 0:
        return f"Removed {p['name']} from your cart."
    return f"Updated {p['name']} to {quantity}."


@function_tool()
async def view_cart(ctx: RunContext[ManiUserData]) -> str:
    """Read back what's currently in the customer's cart."""
    cart = await _cart(ctx.userdata)
    items = await store.get_cart(cart)
    if not items:
        return "Your cart is empty right now."
    listed = "; ".join(f"{i['qty']} {i['name']}" for i in items)
    totals = await store.cart_totals(cart)
    return f"You've got {listed}. Subtotal is {_price(totals['subtotal'])}."


@function_tool()
async def get_order_total(ctx: RunContext[ManiUserData]) -> str:
    """Quote the full price breakdown: subtotal, tax, delivery fee, and total."""
    cart = await _cart(ctx.userdata)
    t = await store.cart_totals(cart)
    if t["item_count"] == 0:
        return "Your cart is empty, so there's nothing to total yet."
    fee = "free delivery" if t["delivery_fee"] == 0 else f"{_price(t['delivery_fee'])} delivery"
    return (f"Subtotal {_price(t['subtotal'])}, tax {_price(t['tax'])}, {fee}, "
            f"for a total of {_price(t['total'])}.")


# -------------------------------------------------------- delivery ----------

@function_tool()
async def list_delivery_slots(ctx: RunContext[ManiUserData]) -> str:
    """List the available delivery time slots for the customer to choose from."""
    slots = await store.available_slots()
    if not slots:
        return "I'm sorry, there are no open delivery slots right now."
    ud = ctx.userdata
    ud.offered_slots = {}
    parts = []
    for i, s in enumerate(slots[:4], start=1):
        ud.offered_slots[i] = s["id"]
        parts.append(f"option {i}: {_slot_label(s)}")
    return "Here are the open delivery slots — " + "; ".join(parts) + ". Which works?"


@function_tool()
async def select_delivery_slot(ctx: RunContext[ManiUserData], option_number: int) -> str:
    """Select a delivery slot by the option number that was just read out."""
    ud = ctx.userdata
    slot_id = ud.offered_slots.get(option_number)
    if slot_id is None:
        return "I didn't catch which slot — want me to list the options again?"
    if not await store.slot_is_open(slot_id):
        return "That slot just filled up — let me read you the open ones again."
    ud.selected_slot_id = slot_id
    return f"Locked in delivery option {option_number}."


@function_tool()
async def checkout(ctx: RunContext[ManiUserData]) -> str:
    """Place the order. Only call this AFTER the customer has confirmed they want
    to check out. Requires a delivery slot to have been selected first."""
    ud = ctx.userdata
    cart = await _cart(ud)
    items = await store.get_cart(cart)
    if not items:
        return "Your cart is empty, so there's nothing to check out."
    if ud.selected_slot_id is None:
        return "Before I place it, which delivery slot would you like? I can list them."
    receipt = await store.place_order(ud.user_id, cart, ud.selected_slot_id)
    # reset session cart state for any follow-up order
    ud.cart_id = None
    ud.selected_slot_id = None
    return (f"All set! Your order {receipt['order_number']} is confirmed for a total "
            f"of {_price(receipt['total'])}. Thanks for shopping with Mani Grocery!")


# Exported so the agent can register them in one place.
BUSINESS_TOOLS = [
    search_products, check_stock, suggest_substitute,
    add_item, remove_item, update_quantity,
    view_cart, get_order_total,
    list_delivery_slots, select_delivery_slot, checkout,
]
