"use client";

import { useState } from "react";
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

export function HomeTab({
  feed,
  onNavigate,
  onAddToCart,
  onToggleFavorite,
  onOpenProduct,
  onOpenArticle,
}: Props) {
  const [copied, setCopied] = useState(false);

  if (!feed) {
    return (
      <div className="space-y-4 p-4 animate-pulse">
        <div className="h-32 rounded-3xl soft-surface" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-20 rounded-2xl soft-surface" />
          <div className="h-20 rounded-2xl soft-surface" />
        </div>
        <div className="h-44 rounded-3xl soft-surface" />
      </div>
    );
  }

  const copyPromo = () => {
    navigator.clipboard?.writeText(feed.promo.code);
    hapticNotify("success");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      {/* Header Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#d94f70] via-[#e46c88] to-[#f09b7c] p-5 text-white shadow-lg shadow-rose-500/20">
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide uppercase backdrop-blur-sm">
            Onalar Do‘koni • Super App
          </span>
        </div>
        <h1 className="mt-2.5 text-xl font-extrabold leading-snug">{feed.greeting}</h1>
        <p className="mt-1 text-xs text-white/90">
          Onalar uchun hamma narsa — bitta Telegram ilovasida
        </p>

        {/* Daily Tip Pill */}
        <div className="mt-4 rounded-2xl bg-white/15 p-3 backdrop-blur-md border border-white/20">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/80">
            Bugungi tavsiya
          </div>
          <p className="mt-1 text-xs font-medium leading-relaxed">{feed.daily_tip}</p>
        </div>
      </section>

      {/* 4 Quick Hub Cards */}
      <section className="grid grid-cols-2 gap-3">
        {[
          {
            tab: "shop" as TabKey,
            title: "Do‘kon",
            sub: "Mahsulotlar va chegirmalar",
            icon: ShoppingBag,
            color: "bg-rose-500/10 text-[#d94f70]",
          },
          {
            tab: "content" as TabKey,
            title: "Maslahatlar",
            sub: "Ona va bola markazi",
            icon: BookOpen,
            color: "bg-emerald-500/10 text-[#248466]",
          },
          {
            tab: "ai" as TabKey,
            title: "AI yordamchi",
            sub: "O‘zbekcha aqlli vositalar",
            icon: Sparkles,
            color: "bg-amber-500/10 text-[#d9822b]",
          },
          {
            tab: "ai" as TabKey,
            title: "Yangiliklar",
            sub: "Tekshirilgan AI xabarlari",
            icon: Newspaper,
            color: "bg-indigo-500/10 text-indigo-500",
          },
        ].map((card) => (
          <button
            key={card.title}
            type="button"
            onClick={() => {
              hapticImpact("light");
              onNavigate(card.tab);
            }}
            className="card-surface flex flex-col items-start rounded-2xl p-3.5 text-left transition active:scale-[0.98]"
          >
            <div className={`rounded-xl p-2 ${card.color}`}>
              <card.icon className="w-4 h-4" />
            </div>
            <div className="mt-2.5 text-sm font-bold">{card.title}</div>
            <div className="text-[11px] text-[var(--app-muted)] leading-tight mt-0.5">{card.sub}</div>
          </button>
        ))}
      </section>

      {/* Promo Code Banner */}
      <section className="card-surface flex items-center justify-between gap-3 rounded-2xl p-3.5">
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-[var(--app-primary)]">{feed.promo.title}</div>
          <p className="text-[11px] text-[var(--app-muted)] mt-0.5">{feed.promo.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={copyPromo}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-xl soft-surface px-3 py-2 text-xs font-extrabold text-[var(--app-primary)] border border-[var(--app-border)]"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          {feed.promo.code}
        </button>
      </section>

      {/* Curated Products */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold">Siz uchun tanlangan</h2>
          <button
            type="button"
            onClick={() => onNavigate("shop")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-primary)]"
          >
            Barchasi <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {feed.featured_products.slice(0, 4).map((product) => (
            <div key={product.id} className="card-surface overflow-hidden rounded-2xl flex flex-col">
              <div className="relative aspect-[4/3] bg-rose-50/50">
                <img
                  src={product.image_url}
                  alt={product.title}
                  onClick={() => onOpenProduct(product)}
                  className="h-full w-full object-cover cursor-pointer"
                />
                {product.discount_percent > 0 && (
                  <span className="absolute left-2 top-2 rounded-lg bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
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
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-rose-500 shadow-sm"
                >
                  <Heart className={`w-3.5 h-3.5 ${product.is_favorite ? "fill-rose-500" : ""}`} />
                </button>
              </div>
              <div className="p-2.5 flex flex-col flex-1 justify-between">
                <button
                  type="button"
                  onClick={() => onOpenProduct(product)}
                  className="text-left text-xs font-bold leading-snug line-clamp-2"
                >
                  {product.title}
                </button>
                <div className="mt-2 flex items-end justify-between gap-1">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--app-primary)]">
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
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--app-primary)] text-white shadow-sm active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Articles (Content Commerce) */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold">Ommabop maslahatlar</h2>
          <button
            type="button"
            onClick={() => onNavigate("content")}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-primary)]"
          >
            Markazga o‘tish <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3">
          {feed.popular_articles.slice(0, 2).map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => onOpenArticle(article)}
              className="card-surface flex w-full gap-3 rounded-2xl p-3 text-left transition active:scale-[0.99]"
            >
              <img
                src={article.image_url}
                alt={article.title}
                className="h-20 w-20 shrink-0 rounded-xl object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-md soft-surface px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary)]">
                    {article.category}
                  </span>
                  {article.is_expert_verified && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--app-sage)]">
                      <BadgeCheck className="w-3 h-3" /> Tasdiqlangan
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-xs font-bold leading-snug line-clamp-2">{article.title}</h3>
                <p className="mt-1 text-[11px] text-[var(--app-muted)] line-clamp-1">
                  {article.read_minutes} daqiqa • {article.source_name}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Verified AI News Preview */}
      {feed.latest_news.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h2 className="text-base font-extrabold">Tekshirilgan AI yangiliklari</h2>
            <button
              type="button"
              onClick={() => onNavigate("ai")}
              className="text-xs font-semibold text-[var(--app-primary)]"
            >
              Barchasi
            </button>
          </div>
          <div className="card-surface rounded-2xl p-3.5 space-y-2.5">
            {feed.latest_news.slice(0, 2).map((item) => (
              <div key={item.id} className="border-b last:border-b-0 border-[var(--app-border)] pb-2.5 last:pb-0">
                <div className="flex items-center justify-between text-[10px] text-[var(--app-muted)]">
                  <span className="font-semibold text-[var(--app-sage)]">✓ {item.source_name}</span>
                  <span>{new Date(item.published_at).toLocaleDateString("uz-UZ")}</span>
                </div>
                <div className="mt-1 text-xs font-bold leading-snug">{item.title_uz}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
