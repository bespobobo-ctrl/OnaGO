"use client";

import { useState } from "react";
import {
  ShieldCheck,
  BadgeCheck,
  Truck,
  Share2,
  MessageCircleHeart,
  ArrowUp,
  X,
  Heart,
} from "lucide-react";
import { hapticImpact, hapticSelect, openExternalUrl } from "@/lib/telegram";
import { OnaAiLogo } from "./FeminineIcons";
import { TabKey } from "./BottomNav";

interface Props {
  onNavigate: (tab: TabKey) => void;
  onOpenPlanner: () => void;
}

export function AppFooter({ onNavigate, onOpenPlanner }: Props) {
  const [infoModal, setInfoModal] = useState<"privacy" | "delivery" | null>(null);

  const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME || "OnaGo_bot";

  const handleShare = () => {
    hapticImpact("light");
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(
      `https://t.me/${botUsername}`
    )}&text=${encodeURIComponent(
      "Onalar Do‘koni — Super App: Do‘kon, Haftanoma, Dietolog, Psixolog va OnaAI hammasi bitta Telegram ilovasida! 🌷"
    )}`;
    openExternalUrl(shareUrl);
  };

  const scrollToTop = () => {
    hapticSelect();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="pt-3 pb-4 space-y-4">
      {/* Subtle luminous divider */}
      <div className="h-px w-full bg-gradient-to-r from-transparent via-[var(--app-border-subtle)] to-transparent" />

      {/* 3 Trust Pillars */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          { icon: ShieldCheck, label: "100% Maxfiy" },
          { icon: BadgeCheck, label: "Tasdiqlangan" },
          { icon: Truck, label: "Tez yetkazish" },
        ].map((item) => (
          <div
            key={item.label}
            className="soft-surface flex flex-col items-center gap-1 rounded-[20px] py-2.5 px-2"
          >
            <item.icon className="w-4 h-4 text-[var(--app-primary)]" />
            <span className="text-[10px] font-bold text-[var(--app-muted)]">{item.label}</span>
          </div>
        ))}
      </div>

      {/* Share & Support Action Card */}
      <div className="card-surface rounded-[28px] p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <OnaAiLogo />
            <div className="min-w-0">
              <div className="text-sm font-extrabold tracking-tight">OnaGo • Super App</div>
              <div className="text-[11px] text-[var(--app-muted)] truncate">
                Onalar uchun hamma narsa bitta joyda
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Yuqoriga qaytish"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full soft-surface text-[var(--app-text)] active:scale-90 transition"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center justify-center gap-1.5 rounded-full ink-button py-2.5 px-3 text-[11px] font-extrabold active:scale-95 transition"
          >
            <Share2 className="w-3.5 h-3.5" /> Dugonaga ulashish
          </button>
          <button
            type="button"
            onClick={() => {
              hapticImpact("light");
              openExternalUrl(`https://t.me/${botUsername}`);
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full soft-surface py-2.5 px-3 text-[11px] font-extrabold text-[var(--app-text)] active:scale-95 transition"
          >
            <MessageCircleHeart className="w-3.5 h-3.5 text-[var(--app-primary)]" /> Operator yordami
          </button>
        </div>

        {/* Quick Navigation & Legal Links */}
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 pt-2 border-t border-[var(--app-border-subtle)] text-[11px] font-semibold text-[var(--app-muted)]">
          <button type="button" onClick={() => onNavigate("shop")} className="hover:text-[var(--app-text)]">
            Do‘kon
          </button>
          <button type="button" onClick={onOpenPlanner} className="hover:text-[var(--app-text)]">
            Haftanoma
          </button>
          <button type="button" onClick={() => onNavigate("ai")} className="hover:text-[var(--app-text)]">
            OnaAI
          </button>
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setInfoModal("delivery");
            }}
            className="hover:text-[var(--app-text)]"
          >
            Yetkazish shartlari
          </button>
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setInfoModal("privacy");
            }}
            className="hover:text-[var(--app-text)]"
          >
            Maxfiylik
          </button>
        </div>

        {/* Signature Copyright */}
        <div className="pt-1 text-center space-y-1">
          <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--app-muted)]">
            O‘zbekiston onalari uchun <Heart className="w-3 h-3 fill-[var(--app-primary)] text-[var(--app-primary)]" /> bilan yaratildi
          </div>
          <div className="text-[10px] text-[var(--app-muted)]/75">
            © 2026 OnaGo • Telegram Mini App • v1.0
          </div>
        </div>
      </div>

      {/* Clean Info Modal for Privacy & Delivery Policy */}
      {infoModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#171015]/60 backdrop-blur-md p-3">
          <div className="w-full max-w-md rounded-[30px] glass-strong p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                {infoModal === "privacy" ? "Maxfiylik siyosati" : "Yetkazib berish va qaytarish"}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModal(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {infoModal === "privacy" ? (
              <p className="text-xs leading-relaxed text-[var(--app-muted)]">
                OnaGo sizning shaxsiy ma&apos;lumotlaringizni qat&apos;iy himoya qiladi. Bolaning ismi yoki
                tug&apos;ilgan sanasi majburiy so&apos;ralmaydi. Psixolog, Dietolog va Muolaja anketalari
                uchinchi shaxslarga berilmaydi va faqat sizga mos tavsiyalar berish uchun ishlatiladi.
              </p>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--app-muted)]">
                Toshkent shahri bo&apos;ylab yetkazib berish 24 soat ichida (300 000 so&apos;mdan yuqori
                xaridlarga bepul). Viloyatlarga 2–3 ish kunida yetkaziladi. Barcha mahsulotlar uchun
                7 kun ichida sifat tekshiruvi bilan qaytarish kafolati amal qiladi.
              </p>
            )}
            <button
              type="button"
              onClick={() => setInfoModal(null)}
              className="w-full rounded-full ink-button py-3 text-xs font-extrabold"
            >
              Tushunarli
            </button>
          </div>
        </div>
      )}
    </footer>
  );
}
