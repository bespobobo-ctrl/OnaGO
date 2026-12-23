"use client";

import { Home, ShoppingBag, BookOpen, Sparkles, User } from "lucide-react";
import { hapticSelect } from "@/lib/telegram";

export type TabKey = "home" | "shop" | "content" | "ai" | "profile";

interface Props {
  activeTab: TabKey;
  cartCount: number;
  onChange: (tab: TabKey) => void;
}

const NAV_ITEMS: { key: TabKey; label: string; icon: typeof Home }[] = [
  { key: "home", label: "Asosiy", icon: Home },
  { key: "shop", label: "Do‘kon", icon: ShoppingBag },
  { key: "content", label: "Maslahat", icon: BookOpen },
  { key: "ai", label: "AI", icon: Sparkles },
  { key: "profile", label: "Profil", icon: User },
];

export function BottomNav({ activeTab, cartCount, onChange }: Props) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--app-border)] bg-[var(--app-surface)]/95 backdrop-blur-md"
      style={{ paddingBottom: "max(var(--tg-safe-area-inset-bottom, 0px), 8px)" }}
    >
      <div className="mx-auto flex max-w-md items-center justify-around px-2 pt-2">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                hapticSelect();
                onChange(key);
              }}
              className={`relative flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 transition ${
                active ? "text-[var(--app-primary)]" : "text-[var(--app-muted)]"
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${active ? "stroke-[2.4]" : "stroke-[1.8]"}`} />
                {key === "shop" && cartCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[10px] font-bold text-white">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className={`text-[10px] ${active ? "font-bold" : "font-medium"}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
