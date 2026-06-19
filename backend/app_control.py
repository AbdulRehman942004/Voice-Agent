"""
app_control.py — Mani's "drive the app by voice" tools.

These don't touch the database. Instead they reach back into the customer's
*browser* over LiveKit RPC: the Next.js client registers RPC handlers
(set_theme / navigate / logout) and these tools invoke them. That lets Mani
flip the theme, switch pages, or sign the user out purely by voice.

If no browser is connected (e.g. talking to Mani from the LiveKit console),
the tools degrade gracefully and just tell the user the action isn't available.
"""
from __future__ import annotations

from livekit.agents import RunContext, function_tool

from tools import ManiUserData

# Spoken page names -> the route keyword the frontend understands.
PAGE_ALIASES = {
    "home": "shop", "shop": "shop", "store": "shop", "products": "shop",
    "catalog": "shop", "browse": "shop",
    "cart": "cart", "basket": "cart",
    "orders": "orders", "order history": "orders", "history": "orders",
}

# Spoken category words -> canonical category slug used in the DB + frontend.
CATEGORY_ALIASES: dict[str, str] = {
    # all / reset
    "all": "all", "everything": "all", "any": "all", "show all": "all",
    # produce
    "produce": "produce", "vegetables": "produce", "veggies": "produce",
    "fruits": "produce", "fresh produce": "produce", "fresh": "produce",
    # dairy
    "dairy": "dairy", "milk products": "dairy", "fridge": "dairy",
    # bakery
    "bakery": "bakery", "bread": "bakery", "baked goods": "bakery", "baked": "bakery",
    # pantry
    "pantry": "pantry", "canned": "pantry", "canned goods": "pantry",
    "dry goods": "pantry", "staples": "pantry",
    # beverages
    "beverages": "beverages", "drinks": "beverages", "drink": "beverages",
    "liquids": "beverages",
    # frozen
    "frozen": "frozen", "freezer": "frozen", "frozen foods": "frozen",
    # household
    "household": "household", "cleaning": "household", "home supplies": "household",
    "supplies": "household",
}

VALID_CATEGORIES = {"all", "produce", "dairy", "bakery", "pantry", "beverages", "frozen", "household"}


async def _rpc(ud: ManiUserData, method: str, payload: str = "") -> bool:
    """Invoke an RPC method on the first connected browser participant."""
    room = ud.room
    if room is None:
        return False
    targets = list(room.remote_participants.values())
    if not targets:
        return False
    try:
        await room.local_participant.perform_rpc(
            destination_identity=targets[0].identity,
            method=method,
            payload=payload,
            response_timeout=5.0,
        )
        return True
    except Exception:
        return False


@function_tool()
async def change_theme(ctx: RunContext[ManiUserData], mode: str) -> str:
    """Switch the app's color theme. `mode` should be 'light', 'dark', or
    'toggle'. Use when the customer asks to change the theme or turn on/off dark
    mode."""
    m = mode.strip().lower()
    if m not in ("light", "dark", "toggle"):
        m = "toggle"
    ok = await _rpc(ctx.userdata, "set_theme", m)
    if not ok:
        return "I can only change the theme when you're using the Mani app in a browser."
    return f"Done — switched to {m} mode." if m != "toggle" else "Done — theme switched."


@function_tool()
async def navigate_to(ctx: RunContext[ManiUserData], page: str) -> str:
    """Navigate the app to a different page. Supported pages: the shop/home,
    the cart, and order history. Use when the customer asks to go somewhere in
    the app."""
    key = PAGE_ALIASES.get(page.strip().lower())
    if key is None:
        return "I can take you to the shop, your cart, or your orders — which one?"
    ok = await _rpc(ctx.userdata, "navigate", key)
    if not ok:
        return "I can only move around the app when you're using it in a browser."
    nice = {"shop": "the shop", "cart": "your cart", "orders": "your orders"}[key]
    return f"Taking you to {nice}."


@function_tool()
async def logout(ctx: RunContext[ManiUserData]) -> str:
    """Sign the customer out of the Mani app. Confirm intent before calling."""
    ok = await _rpc(ctx.userdata, "logout", "")
    if not ok:
        return "I can only sign you out from the Mani app in a browser."
    return "You're signed out. Thanks for shopping with Mani Grocery!"


@function_tool()
async def switch_category(ctx: RunContext[ManiUserData], category: str) -> str:
    """Filter the shop to show a specific product category. Call this when the
    customer wants to browse a section like dairy, bakery, produce, beverages,
    frozen, pantry, or household. Use 'all' to remove the filter and show
    everything. Valid values: all, produce, dairy, bakery, pantry, beverages,
    frozen, household."""
    normalized = CATEGORY_ALIASES.get(category.strip().lower(), category.strip().lower())
    if normalized not in VALID_CATEGORIES:
        options = ", ".join(sorted(VALID_CATEGORIES - {"all"}))
        return (
            f"I don't have a '{category}' section. "
            f"I can show: all products, or just {options}."
        )
    ok = await _rpc(ctx.userdata, "set_category", normalized)
    if not ok:
        return "I can only switch sections when you're in the Mani app."
    if normalized == "all":
        return "Showing all products now."
    return f"Switched to the {normalized} section."


APP_CONTROL_TOOLS = [change_theme, navigate_to, switch_category, logout]
