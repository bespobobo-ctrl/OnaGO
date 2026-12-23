"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Calendar, Clock, ExternalLink, Plus, X, BookOpen, Heart, Sparkles } from "lucide-react";
import { Article, Product } from "@/lib/types";
import { formatUZS } from "@/lib/api";
import { hapticImpact, hapticSelect, openExternalUrl } from "@/lib/telegram";
import { CommunityPost, loadCommunityState, toggleCommunityPostLike } from "@/lib/communityStore";

interface DevCalendarItem {
  age: string;
  segment: string;
  milestone: string;
  tip: string;
}

interface Props {
  articles: Article[];
  devCalendar: DevCalendarItem[];
  selectedArticle: Article | null;
  onSelectArticle: (a: Article | null) => void;
  onAddToCart: (productId: number) => void;
  onOpenProduct: (p: Product) => void;
}

export function ContentTab({
  articles,
  devCalendar,
  selectedArticle,
  onSelectArticle,
  onAddToCart,
  onOpenProduct,
}: Props) {
  const [subTab, setSubTab] = useState<"articles" | "community" | "calendar">("articles");
  const [category, setCategory] = useState<string>("Barchasi");
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>(() => loadCommunityState().posts);

  useEffect(() => {
    setCommunityPosts(loadCommunityState().posts);
    const sync = () => setCommunityPosts(loadCommunityState().posts);
    window.addEventListener("onalar-community-updated", sync);
    return () => window.removeEventListener("onalar-community-updated", sync);
  }, []);

  const categories = ["Barchasi", ...Array.from(new Set(articles.map((a) => a.category)))];
  const filtered =
    category === "Barchasi" ? articles : articles.filter((a) => a.category === category);

  return (
    <div className="space-y-4 px-4 pb-6 pt-3">
      <div>
        <h1 className="text-xl font-extrabold">Ona va bola markazi</h1>
        <p className="text-xs text-[var(--app-muted)]">
          Mutaxassislar tekshirgan maslahatlar va rivojlanish kalendari
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-full card-surface p-1">
        <button
          type="button"
          onClick={() => {
            hapticSelect();
            setSubTab("articles");
          }}
          className={`flex items-center justify-center gap-1 rounded-full py-2 text-[11px] font-bold transition ${
            subTab === "articles"
              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
              : "text-[var(--app-muted)]"
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" /> Maqola
        </button>
        <button
          type="button"
          onClick={() => {
            hapticSelect();
            setSubTab("community");
          }}
          className={`flex items-center justify-center gap-1 rounded-full py-2 text-[11px] font-bold transition ${
            subTab === "community"
              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
              : "text-[var(--app-muted)]"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" /> Postlar ({communityPosts.length})
        </button>
        <button
          type="button"
          onClick={() => {
            hapticSelect();
            setSubTab("calendar");
          }}
          className={`flex items-center justify-center gap-1 rounded-full py-2 text-[11px] font-bold transition ${
            subTab === "calendar"
              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
              : "text-[var(--app-muted)]"
          }`}
        >
          <Calendar className="w-3.5 h-3.5" /> Kalendar
        </button>
      </div>

      {subTab === "community" ? (
        <div className="space-y-3">
          {communityPosts.map((post) => (
            <article key={post.id} className="card-surface rounded-[24px] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {post.authorPhoto ? (
                    <img
                      src={post.authorPhoto}
                      alt={post.authorName}
                      className="h-9 w-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full blossom-hero text-xs font-extrabold text-white">
                      {post.authorName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{post.authorName}</div>
                    <div className="text-[10px] text-[var(--app-muted)] truncate">
                      {post.authorNick ? `@${post.authorNick} • ` : ""}
                      {new Date(post.createdAt).toLocaleDateString("uz-UZ")}
                    </div>
                  </div>
                </div>
                <span className="rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)] shrink-0">
                  {post.category}
                </span>
              </div>
              <h3 className="text-xs font-extrabold leading-snug">{post.title}</h3>
              <p className="text-[11.5px] leading-relaxed text-[var(--app-muted)] whitespace-pre-line">
                {post.content}
              </p>
              {post.imageUrl && (
                <img
                  src={post.imageUrl}
                  alt={post.title}
                  className="w-full max-h-56 rounded-2xl object-cover"
                />
              )}
              <div className="pt-1 border-t border-[var(--app-border-subtle)]">
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact("light");
                    setCommunityPosts(toggleCommunityPostLike(post.id).posts);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                    post.likedByMe
                      ? "bg-[var(--app-primary)]/15 text-[var(--app-primary)]"
                      : "soft-surface text-[var(--app-muted)]"
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? "fill-current" : ""}`} />
                  <span>Foydali ({post.likes})</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : subTab === "articles" ? (
        <>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setCategory(cat);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  category === cat
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                    : "card-surface text-[var(--app-muted)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filtered.map((article) => (
              <div
                key={article.id}
                onClick={() => onSelectArticle(article)}
                className="card-surface overflow-hidden rounded-[26px] cursor-pointer transition active:scale-[0.99]"
              >
                <img
                  src={article.image_url}
                  alt={article.title}
                  className="h-36 w-full object-cover"
                />
                <div className="p-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <span className="rounded-md soft-surface px-2 py-0.5 font-bold text-[var(--app-primary)]">
                      {article.category}
                    </span>
                    {article.is_expert_verified && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-[var(--app-sage)]">
                        <BadgeCheck className="w-3.5 h-3.5" /> {article.expert_name || "Tasdiqlangan"}
                      </span>
                    )}
                    <span className="ml-auto inline-flex items-center gap-1 text-[var(--app-muted)]">
                      <Clock className="w-3 h-3" /> {article.read_minutes} daq
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-extrabold leading-snug">{article.title}</h3>
                  <p className="mt-1 text-xs text-[var(--app-muted)] line-clamp-2">
                    {article.summary}
                  </p>
                  {article.linked_products.length > 0 && (
                    <div className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-1 text-[10px] font-bold text-[var(--app-primary)]">
                      🛍️ {article.linked_products.length} ta tavsiya etilgan mahsulot biriktirilgan
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {devCalendar.map((item) => (
            <div key={item.age} className="card-surface rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[var(--app-primary)] px-3 py-1 text-xs font-extrabold text-white">
                  {item.age}
                </span>
              </div>
              <h3 className="mt-2.5 text-sm font-bold">{item.milestone}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-muted)]">
                💡 {item.tip}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Article Reader Sheet with Content Commerce */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl card-surface p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="rounded-full soft-surface px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary)]">
                {selectedArticle.category}
              </span>
              <button
                type="button"
                onClick={() => onSelectArticle(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <img
              src={selectedArticle.image_url}
              alt={selectedArticle.title}
              className="aspect-[16/9] w-full rounded-2xl object-cover"
            />

            <h2 className="mt-3 text-lg font-extrabold leading-snug">{selectedArticle.title}</h2>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
              {selectedArticle.is_expert_verified && (
                <span className="inline-flex items-center gap-1 font-bold text-[var(--app-sage)]">
                  <BadgeCheck className="w-3.5 h-3.5" /> {selectedArticle.expert_name}
                </span>
              )}
              <span>• Manba: {selectedArticle.source_name}</span>
              <span>• {new Date(selectedArticle.published_at).toLocaleDateString("uz-UZ")}</span>
            </div>

            <div className="mt-4 whitespace-pre-line text-xs leading-relaxed">
              {selectedArticle.content}
            </div>

            {selectedArticle.source_url && (
              <button
                type="button"
                onClick={() => openExternalUrl(selectedArticle.source_url!)}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[var(--app-primary)]"
              >
                Rasmiy manbani ochish <ExternalLink className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Content Commerce Linked Products */}
            {selectedArticle.linked_products.length > 0 && (
              <div className="mt-5 border-t border-[var(--app-border)] pt-4">
                <h3 className="text-sm font-extrabold mb-2.5">Maqolaga mos foydali mahsulotlar</h3>
                <div className="space-y-2.5">
                  {selectedArticle.linked_products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center gap-3 rounded-2xl soft-surface p-2.5"
                    >
                      <img
                        src={prod.image_url}
                        alt={prod.title}
                        onClick={() => {
                          onSelectArticle(null);
                          onOpenProduct(prod);
                        }}
                        className="h-14 w-14 rounded-xl object-cover cursor-pointer"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold line-clamp-1">{prod.title}</div>
                        <div className="text-xs font-extrabold text-[var(--app-primary)] mt-0.5">
                          {formatUZS(prod.price_uzs)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          hapticImpact("medium");
                          onAddToCart(prod.id);
                        }}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--app-primary)] text-white"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
