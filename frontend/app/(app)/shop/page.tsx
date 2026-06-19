"use client";

import { useEffect, useState } from "react";
import { useCategory } from "@/components/CategoryContext";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  unit: string;
  stock_qty: number;
};

// All photo IDs verified via curl (HTTP 200) before use
const BASE = "https://images.unsplash.com/photo-";
const Q = "?w=400&h=280&fit=crop&auto=format&q=75";
const img = (id: string) => `${BASE}${id}${Q}`;

const PRODUCT_IMAGES: Record<string, string> = {
  // Produce
  Avocado:           img("1523049673857-eb18f1d7b578"),  // sliced avocado halves
  Bananas:           img("1571771894821-ce9b6c11b08e"),  // bunch of yellow bananas
  Broccoli:          img("1628773822503-930a7eaecf80"),  // fresh broccoli florets
  "Cherry Tomatoes": img("1546094096-0df4bcaaa337"),     // three cherry tomatoes
  Lemons:            img("1590502160462-58b41354f588"),  // yellow lemons
  Spinach:           img("1576045057995-568f588f82fb"),  // leafy spinach
  Strawberries:      img("1464965911861-746a04b4bca6"),  // fresh strawberries
  // Dairy
  "Almond Milk":     img("1550583724-b2692b85b150"),     // milk carton / almond milk
  "Cheddar Cheese":  img("1486297678162-eb2a19b0a32d"),  // wedge of cheese
  "Greek Yogurt":    img("1633893215271-f7e1fca081ad"),  // creamy yogurt in glass bowl
  "Large Eggs":      img("1707729509134-fe9ad5f6a5b6"),  // egg display at grocery store
  "Salted Butter":   img("1589985270826-4b7bb135bc9d"),  // butter slices on glass plate
  "Whole Milk":      img("1563636619-e9143da7973b"),     // glass of milk
  // Bakery
  Bagels:            img("1509440159596-0249088772ff"),  // fresh bagels
  "Sourdough Loaf":  img("1586444248902-2f64eddc13df"),  // artisan sourdough bread
  "Whole Wheat Bread": img("1549931319-a545dcf3bc73"),   // sliced wheat bread loaf
  // Beverages
  "Cold Brew Coffee": img("1517701550927-30cf4ba1dba5"), // cold coffee in glass
  "Green Tea":       img("1556679343-c7306c1976bc"),     // green tea with leaves
  "Orange Juice":    img("1600271886742-f049cd451bba"),  // fresh orange juice glass
  "Sparkling Water": img("1637905351378-67232a5f0c9b"),  // sparkling water bottle splash
  // Pantry
  "Basmati Rice":    img("1536304929831-ee1ca9d44906"),  // raw white rice grains
  "Jasmine Rice":    img("1519996409144-56c88c9aa612"),  // cooked rice in wooden bowl
  "Canned Chickpeas": img("1551462147-37885acc36f1"),    // chickpeas / legumes
  "Canned Tomatoes": img("1584663639452-b79f2cfecb0f"),  // diced tomatoes can
  "Chicken Broth":   img("1547592166-23ac45744acd"),     // broth / soup stock
  Granola:           img("1641536885341-301aeb52f1c0"),  // granola bowl with spoon
  "Olive Oil":       img("1474979266404-7eaacbcd87c5"),  // olive oil bottle
  Pasta:             img("1576698961137-6832c546e321"),  // dried pasta
  "Peanut Butter":   img("1561043433-aaf687c4cf04"),     // peanut butter jar
  "Rice Crackers":   img("1741004419722-0faed16ccfcb"),  // rice cakes / Asian snacks
  // Frozen
  "Frozen Berries":  img("1484557052118-f32bd25b45b5"),  // mixed frozen berries
  "Ice Cream Sandwich": img("1563805042-7684c019e1cb"), // ice cream dessert
  "Stir Fry Vegetables": img("1512621776951-a57141f2eefd"), // fresh stir fry vegetables
  // Household
  "Dish Soap":       img("1590610994353-7b0e7546e681"),  // person with soap pump at sink
  "Laundry Pods":    img("1582735689369-4fe89db7114c"),  // laundry pods / detergent
  "Paper Towels":    img("1563453392212-326f5e854473"),  // roll of paper towels
  "Trash Bags":      img("1606787366850-de6330128bfc"),  // trash / bin bags
};

const CATEGORY_BG: Record<string, string> = {
  produce: "from-green-50 to-emerald-100 dark:from-green-950/50 dark:to-emerald-900/30",
  dairy: "from-sky-50 to-blue-100 dark:from-sky-950/50 dark:to-blue-900/30",
  bakery: "from-amber-50 to-yellow-100 dark:from-amber-950/50 dark:to-yellow-900/30",
  pantry: "from-orange-50 to-amber-100 dark:from-orange-950/50 dark:to-amber-900/30",
  beverages: "from-cyan-50 to-teal-100 dark:from-cyan-950/50 dark:to-teal-900/30",
  frozen: "from-blue-50 to-indigo-100 dark:from-blue-950/50 dark:to-indigo-900/30",
  household: "from-violet-50 to-purple-100 dark:from-violet-950/50 dark:to-purple-900/30",
};

const CATEGORY_EMOJI: Record<string, string> = {
  produce: "🥬",
  dairy: "🥛",
  bakery: "🍞",
  pantry: "🥫",
  beverages: "🧃",
  frozen: "🧊",
  household: "🧻",
};

export default function ShopPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const { category, setCategory } = useCategory();

  useEffect(() => {
    const load = () =>
      fetch("/api/products", { cache: "no-store" })
        .then((r) => r.json())
        .then((d) => setProducts(d.products ?? []))
        .catch(() => {});
    load();
    const id = setInterval(load, 3000);
    return () => clearInterval(id);
  }, []);

  const categories = ["all", ...Array.from(new Set(products.map((p) => p.category)))];
  const shown = category === "all" ? products : products.filter((p) => p.category === category);

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Fresh Groceries <span className="brand-text">Right Now</span>
        </h1>
        <p className="text-sm text-muted max-w-sm">
          Browse our catalog or tell Mani what you need.
        </p>
      </div>

      {/* Category filter */}
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold capitalize transition-all duration-200 ${
              category === c
                ? "bg-brand text-white shadow-sm"
                : "bg-white dark:bg-surface border border-border text-foreground/70 hover:text-foreground hover:border-brand/40"
            }`}
          >
            {c !== "all" && <span>{CATEGORY_EMOJI[c]}</span>}
            {c === "all" ? "All" : c}
          </button>
        ))}
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {shown.map((p, idx) => {
          const out = p.stock_qty <= 0;
          const imgSrc = PRODUCT_IMAGES[p.name];
          const bgClass = CATEGORY_BG[p.category] ?? "from-gray-50 to-gray-100";

          return (
            <div
              key={p.id}
              className={`group rounded-xl overflow-hidden bg-white dark:bg-surface border border-border shadow-sm transition-all duration-300 animate-fade-up ${
                out ? "opacity-60" : "hover:shadow-md hover:-translate-y-0.5 hover:border-brand/20"
              }`}
              style={{ animationDelay: `${Math.min(idx * 20, 400)}ms` }}
            >
              {/* Image */}
              <div className={`relative aspect-[4/3] bg-gradient-to-br ${bgClass} overflow-hidden`}>
                <span className="absolute inset-0 flex items-center justify-center text-5xl opacity-15 select-none pointer-events-none">
                  {CATEGORY_EMOJI[p.category] ?? "🛒"}
                </span>
                {imgSrc && (
                  <img
                    src={imgSrc}
                    alt={p.name}
                    loading="lazy"
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                )}
                <div className="absolute top-2 left-2">
                  <span className="text-[9px] font-bold uppercase tracking-wider bg-white/90 dark:bg-black/60 text-foreground/60 px-2 py-0.5 rounded-full backdrop-blur-sm capitalize">
                    {p.category}
                  </span>
                </div>
                {out && (
                  <div className="absolute inset-0 bg-black/35 flex items-center justify-center backdrop-blur-[1px]">
                    <span className="text-white font-semibold text-xs px-3 py-1.5 rounded-full bg-black/50">
                      Out of stock
                    </span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-3 space-y-1">
                <h3 className="font-semibold text-foreground text-sm leading-snug line-clamp-2">
                  {p.name}
                </h3>
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-base font-bold text-foreground">${p.price.toFixed(2)}</span>
                  <span className="text-[11px] text-muted">/ {p.unit}</span>
                </div>
                {!out && (
                  <p className="text-[11px] font-medium text-brand">{p.stock_qty} in stock</p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {shown.length === 0 && (
        <div className="rounded-xl border border-border bg-white dark:bg-surface p-10 text-center space-y-1.5">
          <p className="text-sm font-semibold text-foreground">No items found</p>
          <p className="text-xs text-muted">Try a different category or ask Mani</p>
        </div>
      )}
    </div>
  );
}
