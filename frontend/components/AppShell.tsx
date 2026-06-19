"use client";

import "@livekit/components-styles";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import { Room } from "livekit-client";
import { RoomContext, RoomAudioRenderer, StartAudio } from "@livekit/components-react";

import type { Session } from "@/lib/auth";
import { CartProvider } from "@/components/CartProvider";
import { VoicePanel } from "@/components/VoicePanel";
import { CartSidebar } from "@/components/CartSidebar";
import { CategoryContext } from "@/components/CategoryContext";

const NAV = [
  { href: "/shop",   label: "Shop",   icon: "🛒" },
  { href: "/cart",   label: "Cart",   icon: "📦" },
  { href: "/orders", label: "Orders", icon: "✓" },
];

export function AppShell({ session, children }: { session: Session; children: React.ReactNode }) {
  const router   = useRouter();
  const pathname = usePathname();
  const { setTheme, resolvedTheme } = useTheme();
  const [room]           = useState(() => new Room());
  const [connected, setConnected]     = useState(false);
  const [shopCategory, setShopCategory] = useState("all");

  const themeRef    = useRef({ setTheme, resolvedTheme });
  themeRef.current  = { setTheme, resolvedTheme };

  const categoryRef = useRef({ setShopCategory, pathname });
  categoryRef.current = { setShopCategory, pathname };

  useEffect(() => {
    let cancelled = false;
    const lp = room.localParticipant;

    const handlers: Record<string, Parameters<typeof lp.registerRpcMethod>[1]> = {
      set_theme: async (data) => {
        const mode = data.payload || "toggle";
        const { setTheme, resolvedTheme } = themeRef.current;
        if (mode === "toggle") setTheme(resolvedTheme === "dark" ? "light" : "dark");
        else setTheme(mode);
        return "ok";
      },
      navigate: async (data) => {
        router.push(`/${data.payload}`);
        return "ok";
      },
      set_category: async (data) => {
        const cat = (data.payload || "all").toLowerCase().trim();
        const { setShopCategory, pathname } = categoryRef.current;
        setShopCategory(cat);
        if (pathname !== "/shop") router.push("/shop");
        return "ok";
      },
      logout: async () => {
        await fetch("/api/logout", { method: "POST" });
        room.disconnect();
        router.push("/login");
        router.refresh();
        return "ok";
      },
    };

    for (const [method, handler] of Object.entries(handlers)) {
      try { lp.unregisterRpcMethod(method); } catch {}
      lp.registerRpcMethod(method, handler);
    }

    (async () => {
      try {
        if (room.state === "disconnected") {
          const res = await fetch("/api/token", { cache: "no-store" });
          if (!res.ok) return;
          const { token, url } = await res.json();
          await room.connect(url, token);
          await room.localParticipant.setMicrophoneEnabled(true);
        }
        if (!cancelled) setConnected(true);
      } catch {}
    })();

    return () => {
      cancelled = true;
      for (const method of Object.keys(handlers)) {
        try { lp.unregisterRpcMethod(method); } catch {}
      }
      room.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  return (
    <RoomContext.Provider value={room}>
      <CartProvider>
        <CategoryContext.Provider value={{ category: shopCategory, setCategory: setShopCategory }}>
        <div className="relative min-h-screen bg-background">
          {/* Floating nav pill */}
          <nav className="fixed top-5 left-1/2 -translate-x-1/2 z-40 animate-fade-up">
            <div className="flex items-center gap-0.5 rounded-full border border-border bg-white/90 dark:bg-surface/90 backdrop-blur-xl shadow-lg shadow-black/5 px-1.5 py-1.5">
              {NAV.map((n) => {
                const isActive = pathname === n.href;
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-brand text-white shadow-sm"
                        : "text-foreground/60 hover:text-foreground hover:bg-black/5 dark:hover:bg-white/8"
                    }`}
                  >
                    <span className="text-sm">{n.icon}</span>
                    <span>{n.label}</span>
                  </Link>
                );
              })}

              <div className="w-px h-5 bg-border mx-1" />

              <button
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                className="w-9 h-9 rounded-full flex items-center justify-center text-base text-foreground/60 hover:text-foreground hover:bg-black/5 dark:hover:bg-white/8 transition-all duration-200"
                aria-label="Toggle theme"
              >
                {resolvedTheme === "dark" ? "☀️" : "🌙"}
              </button>

              <button
                onClick={async () => {
                  await fetch("/api/logout", { method: "POST" });
                  room.disconnect();
                  router.push("/login");
                }}
                className="w-9 h-9 rounded-full flex items-center justify-center text-sm text-red-500/60 hover:text-red-500 hover:bg-red-500/8 transition-all duration-200"
                aria-label="Logout"
              >
                ↪
              </button>
            </div>
          </nav>

          {/* Page body */}
          <div className="w-full px-5 sm:px-8 lg:px-10 pt-24 pb-8 lg:pb-12 grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
            {/* Main content */}
            <main className="min-w-0 animate-fade-up">{children}</main>

            {/* Sidebar: voice + cart (sticky on lg) */}
            <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:h-[calc(100vh-6.5rem)]">
              <div className="min-h-0 flex-1">
                <VoicePanel localIdentity={session.email} />
              </div>
              <div className="shrink-0">
                <CartSidebar />
              </div>
            </aside>
          </div>
        </div>

        </CategoryContext.Provider>
        <RoomAudioRenderer />
        <StartAudio label="Click to enable Mani's voice" />

        {!connected && (
          <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/75 backdrop-blur-sm px-4 py-1.5 text-xs text-white shadow-lg animate-fade-up">
            Connecting to Mani…
          </div>
        )}
      </CartProvider>
    </RoomContext.Provider>
  );
}
