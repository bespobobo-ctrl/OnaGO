"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ShoppingBag,
  BookOpen,
  Sparkles,
  Newspaper,
  Heart,
  Plus,
  Check,
  Copy,
  BadgeCheck,
  ArrowRight,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { Article, HomeFeed, Product } from "@/lib/types";
import { formatUZS } from "@/lib/api";
import { hapticImpact, hapticNotify } from "@/lib/telegram";
import { TabKey } from "./BottomNav";

interface Props {
  feed: HomeFeed | null;
  onNavigate: (tab: TabKey) => void;
  onAddToCart: (productId: number) => void;
  onToggleFavorite: (productId: number) => void;
  onOpenProduct: (product: Product) => void;
  onOpenArticle: (article: Article) => void;
}

const DEFAULT_CHECKLIST = [
  { id: "water", label: "Ko‘proq toza suv ichish" },
  { id: "read", label: "Farzand bilan 15 daq kitob o‘qish" },
  { id: "walk", label: "20 daqiqa toza havoda sayr" },
  { id: "self", label: "O‘zingizga 15 daq dam berish" },
];

export function HomeTab({
  feed,
  onNavigate,
  onAddToCart,
  onToggleFavorite,
  onOpenProduct,
  onOpenArticle,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>(["water"]);

  useEffect(() => {
    const todayKey = `onalar_checklist_${new Date().toISOString().slice(0, 10)}`;
    const saved = localStorage.getItem(todayKey);
    if (saved) {
      try {
        setCheckedIds(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
  }, []);

  if (!feed) {
    return (
      <div className="space-y-4 p-4 animate-pulse">
        <div className="h-44 rounded-[32px] card-surface" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-32 rounded-[26px] card-surface" />
          <div className="h-32 rounded-[26px] card-surface" />
        </div>
        <div className="h-48 rounded-[32px] card-surface" />
      </div>
    );
  }

  const copyPromo = () => {
    navigator.clipboard?.writeText(feed.promo.code);
    hapticNotify("success");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const toggleCheck = (id: string) => {
    hapticImpact("light");
    setCheckedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      const todayKey = `onalar_checklist_${new Date().toISOString().slice(0, 10)}`;
      localStorage.setItem(todayKey, JSON.stringify(next));
      if (next.length === DEFAULT_CHECKLIST.length) hapticNotify("success");
      return next;
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
      className="space-y-5 px-4 pb-6 pt-3"
    >
      {/* Editorial Dreamy Blossom Hero */}
      <section className="relative overflow-hidden rounded-[32px] blossom-hero p-5 text-white">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/25 blur-2xl" />
        <div className="pointer-events-none absolute -left-8 bottom-0 h-28 w-28 rounded-full bg-pink-200/30 blur-2xl" />

        <div className="relative flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/22 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] backdrop-blur-md">
            <Sparkles className="w-3 h-3" /> OnaGo • Super App
          </span>
          <button
            type="button"
            onClick={() => onNavigate("ai")}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1f161a]/80 text-white backdrop-blur-md active:scale-95 transition"
            aria-label="OnaAI Yordamchi"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </div>

        <h1 className="relative mt-3.5 text-[22px] font-extrabold tracking-tight leading-tight">
          {feed.greeting}
        </h1>
        <p className="relative mt-1.5 text-xs leading-relaxed text-white/90 max-w-[90%]">
          {feed.daily_tip}
        </p>

        <div className="relative mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              hapticImpact("medium");
              onNavigate("shop");
            }}
            className="pill-pearl inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-extrabold active:scale-95 transition"
          >
            Do‘konga o‘tish <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={copyPromo}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3.5 py-2.5 text-xs font-bold text-white backdrop-blur-md border border-white/30 active:scale-95 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {feed.promo.code} (-10%)
          </button>
        </div>
      </section>

      {/* Reference-inspired Weekly Cards: "Bugungi reja" + "Haftalik chegirma" */}
      <section className="grid grid-cols-2 gap-3 items-stretch">
        <div className="card-surface rounded-[26px] p-3.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-[var(--app-primary)]">
                Bugungi cheklist
              </span>
              <span className="text-[10px] font-bold text-[var(--app-muted)]">
                {checkedIds.length}/{DEFAULT_CHECKLIST.length}
              </span>
            </div>
            <div className="mt-2.5 space-y-2">
              {DEFAULT_CHECKLIST.map((item) => {
                const done = checkedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCheck(item.id)}
                    className="flex w-full items-start gap-1.5 text-left text-[11px] leading-tight"
                  >
                    {done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[var(--app-primary)] mt-0.5" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 shrink-0 text-[var(--app-muted)]/60 mt-0.5" />
                    )}
                    <span className={done ? "line-through text-[var(--app-muted)]" : "font-medium"}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {[
            {
              tab: "ai" as TabKey,
              title: "OnaAI Chat",
              sub: "O‘zbekcha yordamchi",
              icon: Sparkles,
            },
            {
              tab: "content" as TabKey,
              title: "Ona va bola",
              sub: "Tekshirilgan maslahatlar",
              icon: BookOpen,
            },
            {
              tab: "ai" as TabKey,
              title: "AI Yangiliklar",
              sub: "24 soatlik saralangan",
              icon: Newspaper,
            },
          ].map((tile) => (
            <button
              key={tile.title}
              type="button"
              onClick={() => {
                hapticImpact("light");
                onNavigate(tile.tab);
              }}
              className="card-surface flex items-center gap-2.5 rounded-[20px] p-2.5 text-left active:scale-[0.98] transition"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ink-button">
                <tile.icon className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold truncate">{tile.title}</div>
                <div className="text-[10px] text-[var(--app-muted)] truncate">{tile.sub}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Curated Products */}
      <section>
        <div className="flex items-center justify-between mb-3 px-0.5">
          <div>
            <h2 className="text-base font-extrabold tracking-tight">Siz uchun tanlangan</h2>
            <p className="text-[11px] text-[var(--app-muted)]">300 000 so‘mdan bepul yetkazish</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("shop")}
            className="inline-flex items-center gap-1 rounded-full card-surface px-3 py-1.5 text-[11px] font-bold text-[var(--app-text)]"
          >
            Barchasi <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {feed.featured_products.slice(0, 4).map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card-surface overflow-hidden rounded-[26px] flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  src={product.image_url}
                  alt={product.title}
                  onClick={() => onOpenProduct(product)}
                  className="h-full w-full object-cover cursor-pointer transition duration-300 hover:scale-105"
                />
                {product.discount_percent > 0 && (
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1f161a]/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                    -{product.discount_percent}%
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Sevimlilarga qo'shish"
                  onClick={() => {
                    hapticImpact("light");
                    onToggleFavorite(product.id);
                  }}
                  className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[var(--app-primary)] backdrop-blur-md shadow-sm"
                >
                  <Heart className={`w-3.5 h-3.5 ${product.is_favorite ? "fill-current" : ""}`} />
                </button>
              </div>
              <div className="p-3 flex flex-col flex-1 justify-between">
                <button
                  type="button"
                  onClick={() => onOpenProduct(product)}
                  className="text-left text-xs font-bold leading-snug line-clamp-2"
                >
                  {product.title}
                </button>
                <div className="mt-2.5 flex items-end justify-between gap-1">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--app-text)]">
                      {formatUZS(product.price_uzs)}
                    </div>
                    {product.old_price_uzs && (
                      <div className="text-[10px] text-[var(--app-muted)] line-through">
                        {formatUZS(product.old_price_uzs)}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Savatchaga qo'shish"
                    onClick={() => {
                      hapticImpact("medium");
                      onAddToCart(product.id);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full ink-button active:scale-90 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Popular Articles (Content Commerce) */}
      <section>
        <div className="flex items-center justify-between mb-3 px-0.5">
          <h2 className="text-base font-extrabold tracking-tight">Ona va bola markazi</h2>
          <button
            type="button"
            onClick={() => onNavigate("content")}
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--app-primary)]"
          >
            Barchasi <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3">
          {feed.popular_articles.slice(0, 2).map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => onOpenArticle(article)}
              className="card-surface flex w-full gap-3 rounded-[26px] p-3 text-left transition active:scale-[0.99]"
            >
              <img
                src={article.image_url}
                alt={article.title}
                className="h-20 w-20 shrink-0 rounded-[18px] object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full soft-surface px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                    {article.category}
                  </span>
                  {article.is_expert_verified && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--app-sage)]">
                      <BadgeCheck className="w-3 h-3" /> Tasdiqlangan
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-xs font-extrabold leading-snug line-clamp-2">
                  {article.title}
                </h3>
                <p className="mt-1 text-[10px] text-[var(--app-muted)] line-clamp-1">
                  {article.read_minutes} daqiqa • {article.source_name}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Verified AI News */}
      {feed.latest_news.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="text-base font-extrabold tracking-tight">Tekshirilgan AI yangiliklari</h2>
            <button
              type="button"
              onClick={() => onNavigate("ai")}
              className="text-xs font-bold text-[var(--app-primary)]"
            >
              Barchasi
            </button>
          </div>
          <div className="card-surface rounded-[26px] p-4 space-y-3">
            {feed.latest_news.slice(0, 2).map((item) => (
              <div
                key={item.id}
                className="border-b last:border-b-0 border-[var(--app-border-subtle)] pb-3 last:pb-0"
              >
                <div className="flex items-center justify-between text-[10px] text-[var(--app-muted)]">
                  <span className="font-bold text-[var(--app-sage)]">✓ {item.source_name}</span>
                  <span>{new Date(item.published_at).toLocaleDateString("uz-UZ")}</span>
                </div>
                <div className="mt-1 text-xs font-bold leading-snug">{item.title_uz}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </motion.div>
  );
}
