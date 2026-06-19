-- ============================================================
--  Mani — Grocery Delivery Voice Agent · Database Schema
--  Auto-run by docker-compose on first boot (before 02_seed.sql).
--  Single source of truth shared by the Python agent (asyncpg)
--  and the Next.js frontend (Drizzle).
-- ============================================================

-- Users (login + the "logout" tool needs a real session/account)
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name          TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Product catalog
CREATE TABLE products (
    id        SERIAL PRIMARY KEY,
    name      TEXT NOT NULL,
    category  TEXT NOT NULL,          -- produce, dairy, bakery, pantry, beverages, frozen, household
    price     NUMERIC(10,2) NOT NULL, -- price per unit
    unit      TEXT NOT NULL,          -- e.g. "each", "lb", "dozen", "bottle"
    stock_qty INTEGER NOT NULL DEFAULT 0
);

-- One active cart per user (status: active -> ordered)
CREATE TABLE carts (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status     TEXT NOT NULL DEFAULT 'active',  -- active | ordered | abandoned
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cart_items (
    id         SERIAL PRIMARY KEY,
    cart_id    INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    qty        INTEGER NOT NULL CHECK (qty > 0),
    UNIQUE (cart_id, product_id)
);

-- Delivery slots (capacity so "slot full" edge cases are demoable)
CREATE TABLE delivery_slots (
    id           SERIAL PRIMARY KEY,
    window_start TIMESTAMPTZ NOT NULL,
    window_end   TIMESTAMPTZ NOT NULL,
    capacity     INTEGER NOT NULL DEFAULT 5,
    booked       INTEGER NOT NULL DEFAULT 0
);

-- Orders + line items (line items snapshot price at purchase time)
CREATE TABLE orders (
    id           SERIAL PRIMARY KEY,
    order_number TEXT UNIQUE NOT NULL,    -- e.g. "MANI-7F3A21"
    user_id      INTEGER NOT NULL REFERENCES users(id),
    slot_id      INTEGER REFERENCES delivery_slots(id),
    subtotal     NUMERIC(10,2) NOT NULL,
    tax          NUMERIC(10,2) NOT NULL,
    delivery_fee NUMERIC(10,2) NOT NULL,
    total        NUMERIC(10,2) NOT NULL,
    status       TEXT NOT NULL DEFAULT 'confirmed',  -- confirmed | out_for_delivery | delivered
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE order_items (
    id                SERIAL PRIMARY KEY,
    order_id          INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id        INTEGER NOT NULL REFERENCES products(id),
    qty               INTEGER NOT NULL,
    price_at_purchase NUMERIC(10,2) NOT NULL
);

CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_name     ON products(LOWER(name));
CREATE INDEX idx_carts_user        ON carts(user_id);
CREATE INDEX idx_orders_user       ON orders(user_id);
