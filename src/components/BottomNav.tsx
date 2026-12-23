"use client";

import { motion } from "framer-motion";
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
  { key: "ai", label: "OnaAI", icon: Sparkles },
  { key: "profile", label: "Profil", icon: User },
];

export function BottomNav({ activeTab, cartCount, onChange }: Props) {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 px-4 pointer-events-none"
      style={{ paddingBottom: "max(var(--tg-safe-area-inset-bottom, 0px), 12px)" }}
    >
      <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between rounded-[28px] glass-strong p-1.5 shadow-[0_18px_40px_-12px_rgba(164,62,100,0.32)]">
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
              className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] py-2 transition-colors ${
                active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)] hover:text-[var(--app-text)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="active-dock-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-[22px] bg-[var(--app-ink)] shadow-md"
                />
              )}
              <div className="relative z-10">
                <Icon className={`w-[19px] h-[19px] ${active ? "stroke-[2.3]" : "stroke-[1.8]"}`} />
                {key === "shop" && cartCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[9px] font-extrabold text-white ring-2 ring-white">
                    {cartCount}
                  </span>
                )}
              </div>
              <span className={`relative z-10 text-[10px] tracking-tight ${active ? "font-bold" : "font-medium"}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
