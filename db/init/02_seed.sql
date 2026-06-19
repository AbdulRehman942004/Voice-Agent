-- ============================================================
--  Mani — Seed data (auto-run after 01_schema.sql on first boot)
-- ============================================================

-- Demo user — login: demo@mani.shop / password123
INSERT INTO users (email, password_hash, name) VALUES
  ('demo@mani.shop', '$2b$12$Izy/cFq3twOn2UhZCZ4r4.c0gBvN21oRhgbSnGKaOIRlXRbhX1qoK', 'Demo Shopper');

-- Product catalog. A few items have stock_qty = 0 on purpose so the
-- out-of-stock + substitution flow is demoable (the grocery business problem).
INSERT INTO products (name, category, price, unit, stock_qty) VALUES
  -- produce
  ('Bananas',              'produce',   0.59, 'lb',    120),
  ('Gala Apples',          'produce',   1.29, 'lb',     80),
  ('Avocado',              'produce',   1.49, 'each',    0),   -- OUT OF STOCK
  ('Roma Tomatoes',        'produce',   1.19, 'lb',     60),
  ('Baby Spinach',         'produce',   2.99, 'bag',    25),
  ('Yellow Onions',        'produce',   0.89, 'lb',     90),
  -- dairy
  ('Whole Milk',           'dairy',     3.49, 'gallon', 40),
  ('Almond Milk',          'dairy',     3.99, 'carton', 30),
  ('Large Eggs',           'dairy',     4.29, 'dozen',  50),
  ('Cheddar Cheese',       'dairy',     5.49, 'block',  20),
  ('Greek Yogurt',         'dairy',     1.29, 'cup',     0),   -- OUT OF STOCK
  ('Salted Butter',        'dairy',     4.99, 'lb',     35),
  -- bakery
  ('Whole Wheat Bread',    'bakery',    2.79, 'loaf',   45),
  ('Sourdough Loaf',       'bakery',    4.49, 'loaf',   18),
  ('Bagels',               'bakery',    3.99, 'pack',   22),
  -- pantry
  ('Spaghetti',            'pantry',    1.49, 'box',    70),
  ('Marinara Sauce',       'pantry',    2.99, 'jar',    40),
  ('Jasmine Rice',         'pantry',    6.99, 'bag',    30),
  ('Olive Oil',            'pantry',    8.99, 'bottle', 25),
  ('Peanut Butter',        'pantry',    3.79, 'jar',    33),
  ('Black Beans',          'pantry',    1.09, 'can',    90),
  -- beverages
  ('Orange Juice',         'beverages', 3.99, 'carton', 28),
  ('Sparkling Water',      'beverages', 4.49, 'pack',   40),
  ('Cold Brew Coffee',     'beverages', 5.99, 'bottle',  0),   -- OUT OF STOCK
  ('Green Tea',            'beverages', 3.29, 'box',    24),
  -- frozen
  ('Frozen Blueberries',   'frozen',    4.99, 'bag',    20),
  ('Vanilla Ice Cream',    'frozen',    5.49, 'tub',    15),
  ('Frozen Pizza',         'frozen',    6.49, 'each',   26),
  -- household
  ('Paper Towels',         'household', 7.99, 'pack',   30),
  ('Dish Soap',            'household', 3.49, 'bottle', 38);

-- Delivery slots for today + tomorrow (one is pre-booked-to-full for the
-- "slot unavailable" edge case).
INSERT INTO delivery_slots (window_start, window_end, capacity, booked) VALUES
  (date_trunc('day', now()) + interval '18 hour', date_trunc('day', now()) + interval '20 hour', 5, 5),  -- FULL
  (date_trunc('day', now()) + interval '20 hour', date_trunc('day', now()) + interval '22 hour', 5, 2),
  (date_trunc('day', now()) + interval '1 day 9 hour',  date_trunc('day', now()) + interval '1 day 11 hour', 5, 0),
  (date_trunc('day', now()) + interval '1 day 14 hour', date_trunc('day', now()) + interval '1 day 16 hour', 5, 1),
  (date_trunc('day', now()) + interval '1 day 18 hour', date_trunc('day', now()) + interval '1 day 20 hour', 5, 0);
