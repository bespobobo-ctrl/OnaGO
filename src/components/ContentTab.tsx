"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  BadgeCheck,
  Calendar,
  Clock,
  ExternalLink,
  Plus,
  X,
  BookOpen,
  Heart,
  Sparkles,
  Search,
  Bookmark,
  Share2,
  CheckCircle2,
  Snowflake,
  ShieldAlert,
  Globe,
  Check,
  Type,
} from "lucide-react";
import { Article, Product } from "@/lib/types";
import { formatUZS } from "@/lib/api";
import { hapticImpact, hapticNotify, hapticSelect, openExternalUrl } from "@/lib/telegram";
import {
  COMMUNITY_CATEGORIES,
  CommunityPost,
  loadCommunityState,
  toggleCommunityPostLike,
} from "@/lib/communityStore";
import { awardCustomSnowflakes } from "@/lib/snowflakeStore";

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

const SAVED_ARTICLES_KEY = "onago_saved_articles_v1";
const READ_ARTICLES_KEY = "onago_read_articles_v1";
const MILESTONES_KEY = "onago_dev_milestones_v1";

const USEFUL_SERVICES = [
  {
    id: "mygov-birth",
    icon: "👶",
    tag: "Davlat xizmati",
    title: "Suyunchi puli va tug‘ilish guvohnomasi",
    desc: "My.gov.uz orqali onlayn ariza topshirish va holatini tekshirish",
    url: "https://my.gov.uz",
  },
  {
    id: "bogcha",
    icon: "🏫",
    tag: "Ta’lim",
    title: "Davlat bog‘chasiga navbatga qo‘yish",
    desc: "Farzandingizni maktabgacha ta’lim muassasasiga onlayn ro‘yxatga olish",
    url: "https://my.gov.uz/oz/service/285",
  },
  {
    id: "nafaqa",
    icon: "💳",
    tag: "Ijtimoiy yordam",
    title: "Bolalar nafaqasi va moddiy yordam",
    desc: "Yagona reyestr orqali nafaqa tayinlash va tekshirish xizmati",
    url: "https://my.gov.uz/oz/service/467",
  },
  {
    id: "emaktab",
    icon: "📚",
    tag: "Maktab",
    title: "eMaktab — Elektron kundalik",
    desc: "Farzandingiz baholari, uy vazifalari va dars jadvalini kuzatish",
    url: "https://emaktab.uz",
  },
  {
    id: "ssv",
    icon: "🩺",
    tag: "Salomatlik",
    title: "Sog‘liqni saqlash va emlash taqvimi",
    desc: "O‘zbekiston Sog‘liqni saqlash vazirligining rasmiy portali",
    url: "https://ssv.uz",
  },
  {
    id: "women",
    icon: "🌷",
    tag: "Ayollar qo‘llab-quvvatlash",
    title: "Ayollar daftari va imtiyozli imkoniyatlar",
    desc: "Kasb-hunar o‘rganish, subsidiya va tadbirkorlik dasturlari",
    url: "https://xotin-qizlar.uz",
  },
];

function loadNumberSet(key: string): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(raw) ? raw.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

function loadStringSet(key: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(raw) ? raw.map(String) : [];
  } catch {
    return [];
  }
}

export function ContentTab({
  articles,
  devCalendar,
  selectedArticle,
  onSelectArticle,
  onAddToCart,
  onOpenProduct,
}: Props) {
  const [subTab, setSubTab] = useState<"articles" | "community" | "calendar" | "services">(
    "articles"
  );
  const [category, setCategory] = useState<string>("Barchasi");
  const [searchQuery, setSearchQuery] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedArticleIds, setSavedArticleIds] = useState<number[]>(() =>
    loadNumberSet(SAVED_ARTICLES_KEY)
  );
  const [readArticleIds, setReadArticleIds] = useState<number[]>(() =>
    loadNumberSet(READ_ARTICLES_KEY)
  );
  const [doneMilestones, setDoneMilestones] = useState<string[]>(() =>
    loadStringSet(MILESTONES_KEY)
  );
  const [calendarSegFilter, setCalendarSegFilter] = useState<string>("Barchasi");

  // Community posts
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>(
    () => loadCommunityState().posts
  );
  const [postCatFilter, setPostCatFilter] = useState<string>("Barchasi");
  const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string } | null>(null);

  // Article reader UX
  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const [readProgress, setReadProgress] = useState(0);
  const [fontScale, setFontScale] = useState<0 | 1 | 2>(1);
  const [rewardToast, setRewardToast] = useState("");

  useEffect(() => {
    setCommunityPosts(loadCommunityState().posts);
    const sync = () => setCommunityPosts(loadCommunityState().posts);
    window.addEventListener("onalar-community-updated", sync);
    return () => window.removeEventListener("onalar-community-updated", sync);
  }, []);

  useEffect(() => {
    setReadProgress(0);
  }, [selectedArticle?.id]);

  const categories = useMemo(
    () => ["Barchasi", ...Array.from(new Set(articles.map((a) => a.category)))],
    [articles]
  );

  const filteredArticles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      if (savedOnly && !savedArticleIds.includes(a.id)) return false;
      if (category !== "Barchasi" && a.category !== category) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
      );
    });
  }, [articles, category, searchQuery, savedOnly, savedArticleIds]);

  const featuredArticle = !searchQuery.trim() && !savedOnly && category === "Barchasi"
    ? filteredArticles[0] || null
    : null;
  const listArticles = featuredArticle ? filteredArticles.slice(1) : filteredArticles;

  const filteredPosts = useMemo(
    () =>
      postCatFilter === "Barchasi"
        ? communityPosts
        : communityPosts.filter((p) => p.category === postCatFilter),
    [communityPosts, postCatFilter]
  );

  const calendarSegments = useMemo(
    () => ["Barchasi", ...Array.from(new Set(devCalendar.map((d) => d.segment)))],
    [devCalendar]
  );

  const filteredCalendar = useMemo(
    () =>
      calendarSegFilter === "Barchasi"
        ? devCalendar
        : devCalendar.filter((d) => d.segment === calendarSegFilter),
    [devCalendar, calendarSegFilter]
  );

  const milestonePercent = devCalendar.length
    ? Math.round((doneMilestones.length / devCalendar.length) * 100)
    : 0;

  const toggleSaveArticle = (id: number) => {
    hapticImpact("light");
    setSavedArticleIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(SAVED_ARTICLES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleMarkArticleRead = (article: Article) => {
    if (readArticleIds.includes(article.id)) return;
    const next = [...readArticleIds, article.id];
    setReadArticleIds(next);
    localStorage.setItem(READ_ARTICLES_KEY, JSON.stringify(next));
    awardCustomSnowflakes(5, `Maqola o‘qildi: ${article.title.slice(0, 32)}...`);
    hapticNotify("success");
    setRewardToast("+5 ❄️ Qor parcha (500 so‘m) hamyoningizga qo‘shildi!");
    setTimeout(() => setRewardToast(""), 3200);
  };

  const handleShareArticle = (article: Article) => {
    hapticImpact("light");
    const bot = process.env.NEXT_PUBLIC_BOT_USERNAME || "OnaGo_bot";
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(
      `https://t.me/${bot}?startapp=article_${article.id}`
    )}&text=${encodeURIComponent(`🌷 Foydali maqola: ${article.title} — OnaGo ilovasida o‘qing!`)}`;
    openExternalUrl(shareUrl);
  };

  const toggleMilestone = (ageKey: string) => {
    hapticImpact("light");
    setDoneMilestones((prev) => {
      const next = prev.includes(ageKey) ? prev.filter((x) => x !== ageKey) : [...prev, ageKey];
      localStorage.setItem(MILESTONES_KEY, JSON.stringify(next));
      return next;
    });
  };

  const readerFontClass =
    fontScale === 0 ? "text-[12px]" : fontScale === 2 ? "text-[15px]" : "text-[13.5px]";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 px-4 pb-16 pt-3"
    >
      {/* EDITORIAL HEADER */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Bilim va Tajriba Markazi</span>
          </div>
          <h1 className="text-[21px] font-extrabold tracking-tight leading-tight">
            Ona va bola markazi
          </h1>
          <p className="text-[11.5px] text-[var(--app-muted)]">
            Mutaxassislar tekshirgan maqolalar, kalendar va foydali xizmatlar
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            hapticSelect();
            setSubTab("articles");
            setSavedOnly((v) => !v);
          }}
          aria-label="Saqlangan maqolalar"
          className={`flex h-10 items-center gap-1 rounded-full px-3 text-xs font-extrabold transition shrink-0 ${
            savedOnly
              ? "blossom-hero text-white shadow-md"
              : "card-surface text-[var(--app-primary)]"
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${savedOnly ? "fill-white" : ""}`} />
          <span>{savedArticleIds.length}</span>
        </button>
      </div>

      {/* 2026 SPRING 4-WAY SEGMENTED TABS */}
      <div className="grid grid-cols-4 gap-1 rounded-full card-surface p-1.5">
        {(
          [
            { id: "articles", label: "Maqola", icon: BookOpen },
            { id: "community", label: `Post (${communityPosts.length})`, icon: Sparkles },
            { id: "calendar", label: "Kalendar", icon: Calendar },
            { id: "services", label: "Xizmat", icon: Globe },
          ] as const
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                hapticSelect();
                setSubTab(t.id);
              }}
              className={`relative flex items-center justify-center gap-1 rounded-full py-2 text-[10.5px] font-extrabold transition-colors ${
                active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="contentSubTabPill"
                  transition={{ type: "spring", stiffness: 430, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[var(--app-ink)] shadow-md"
                />
              )}
              <t.icon className="relative z-10 w-3 h-3 shrink-0" />
              <span className="relative z-10 truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: ARTICLES (SEARCH + FEATURED HERO + BOOKMARKS + CONTENT SHOP) */}
      {/* =================================================================== */}
      {subTab === "articles" && (
        <div className="space-y-3.5">
          {/* Search Bar */}
          <div className="relative card-surface rounded-2xl">
            <Search className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Mavzu qidiring (uyqu, tarbiya, daromad...)"
              className="w-full bg-transparent pl-10 pr-9 py-2.5 text-xs font-semibold outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--app-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setCategory(cat);
                }}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  category === cat
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                    : "card-surface text-[var(--app-muted)]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Featured Editorial Hero Card */}
          {featuredArticle && (
            <motion.article
              whileTap={{ scale: 0.985 }}
              onClick={() => {
                hapticSelect();
                onSelectArticle(featuredArticle);
              }}
              className="relative overflow-hidden rounded-[28px] cursor-pointer shadow-lg"
            >
              <img
                src={featuredArticle.image_url}
                alt={featuredArticle.title}
                className="h-52 w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1a0e14]/95 via-[#1a0e14]/45 to-transparent" />

              <div className="absolute left-3.5 right-3.5 top-3.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                  <Sparkles className="w-3 h-3 text-amber-200" />
                  <span>Kun maqolasi</span>
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSaveArticle(featuredArticle.id);
                  }}
                  aria-label="Saqlash"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-md"
                >
                  <Bookmark
                    className={`w-4 h-4 ${
                      savedArticleIds.includes(featuredArticle.id)
                        ? "fill-amber-300 text-amber-300"
                        : ""
                    }`}
                  />
                </button>
              </div>

              <div className="absolute inset-x-4 bottom-4 text-white space-y-1.5">
                <div className="flex items-center gap-2 text-[10px] font-bold text-white/85">
                  <span className="rounded-full bg-[var(--app-primary)] px-2 py-0.5 text-white">
                    {featuredArticle.category}
                  </span>
                  {featuredArticle.is_expert_verified && (
                    <span className="inline-flex items-center gap-0.5 text-emerald-300">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      {featuredArticle.expert_name || "Mutaxassis"}
                    </span>
                  )}
                  <span className="ml-auto inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {featuredArticle.read_minutes} daq
                  </span>
                </div>
                <h2 className="text-[15px] font-extrabold leading-snug line-clamp-2">
                  {featuredArticle.title}
                </h2>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[10.5px] font-bold text-amber-200">
                    {readArticleIds.includes(featuredArticle.id)
                      ? "✓ O‘qilgan"
                      : "O‘qib +5 ❄️ oling"}
                  </span>
                  <span className="rounded-full bg-white/92 px-3 py-1 text-[10.5px] font-extrabold text-[#1f161a]">
                    O‘qish →
                  </span>
                </div>
              </div>
            </motion.article>
          )}

          {/* Remaining Articles List */}
          {filteredArticles.length === 0 ? (
            <div className="card-surface rounded-[26px] p-6 text-center space-y-2">
              <div className="text-3xl">📖</div>
              <div className="text-sm font-extrabold">Maqolalar topilmadi</div>
              <p className="text-xs text-[var(--app-muted)]">
                {savedOnly
                  ? "Hali saqlangan maqolalar yo‘q — yoqqan maqolada 🔖 belgisini bosing."
                  : "Boshqa kalit so‘z yoki bo‘limni tanlab ko‘ring."}
              </p>
              {savedOnly && (
                <button
                  type="button"
                  onClick={() => setSavedOnly(false)}
                  className="rounded-full blossom-hero px-4 py-2 text-xs font-extrabold text-white"
                >
                  Barcha maqolalar
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {listArticles.map((article) => {
                const isSaved = savedArticleIds.includes(article.id);
                const isRead = readArticleIds.includes(article.id);
                return (
                  <motion.article
                    key={article.id}
                    whileTap={{ scale: 0.985 }}
                    onClick={() => {
                      hapticSelect();
                      onSelectArticle(article);
                    }}
                    className="card-surface overflow-hidden rounded-[26px] cursor-pointer"
                  >
                    <div className="relative">
                      <img
                        src={article.image_url}
                        alt={article.title}
                        className="h-36 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSaveArticle(article.id);
                        }}
                        aria-label="Saqlash"
                        className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-md"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${isSaved ? "fill-amber-300 text-amber-300" : ""}`}
                        />
                      </button>
                      {isRead && (
                        <span className="absolute left-3 top-3 rounded-full bg-emerald-500/90 px-2.5 py-0.5 text-[10px] font-extrabold text-white">
                          ✓ O‘qilgan
                        </span>
                      )}
                    </div>

                    <div className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-[10.5px]">
                        <span className="rounded-full bg-[var(--app-primary)]/14 px-2.5 py-0.5 font-extrabold text-[var(--app-primary)]">
                          {article.category}
                        </span>
                        {article.is_expert_verified && (
                          <span className="inline-flex items-center gap-0.5 font-bold text-[var(--app-sage)]">
                            <BadgeCheck className="w-3.5 h-3.5" />{" "}
                            {article.expert_name || "Tasdiqlangan"}
                          </span>
                        )}
                        <span className="ml-auto inline-flex items-center gap-1 text-[var(--app-muted)]">
                          <Clock className="w-3 h-3" /> {article.read_minutes} daq
                        </span>
                      </div>

                      <h3 className="text-[14px] font-extrabold leading-snug">{article.title}</h3>
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed line-clamp-2">
                        {article.summary}
                      </p>

                      {article.linked_products.length > 0 && (
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-primary)]/12 px-3 py-1 text-[10.5px] font-extrabold text-[var(--app-primary)]">
                          🛍️ {article.linked_products.length} ta tavsiya etilgan mahsulot
                        </div>
                      )}
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: COMMUNITY POSTS (CATEGORY FILTER + LIGHTBOX ZOOM)            */}
      {/* =================================================================== */}
      {subTab === "community" && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {["Barchasi", ...COMMUNITY_CATEGORIES].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setPostCatFilter(c);
                }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                  postCatFilter === c
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                    : "card-surface text-[var(--app-muted)]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          {filteredPosts.length === 0 ? (
            <div className="card-surface rounded-[26px] p-6 text-center space-y-1.5">
              <div className="text-2xl">🌷</div>
              <div className="text-xs font-extrabold">Bu bo‘limda hali postlar yo‘q</div>
              <p className="text-[11px] text-[var(--app-muted)]">
                Profil → Foydali bo‘limidan ilk maslahat postini yozib +25 ❄️ oling!
              </p>
            </div>
          ) : (
            filteredPosts.map((post) => (
              <article
                key={post.id}
                className="relative overflow-hidden card-surface rounded-[26px] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {post.authorPhoto ? (
                      <img
                        src={post.authorPhoto}
                        alt={post.authorName}
                        className="h-9 w-9 rounded-full object-cover ring-2 ring-[var(--app-primary)]/25 shrink-0"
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
                  <span className="rounded-full bg-[var(--app-primary)]/14 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary)] shrink-0">
                    {post.category}
                  </span>
                </div>

                <h3 className="text-[13px] font-extrabold leading-snug">{post.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--app-muted)] whitespace-pre-line">
                  {post.content}
                </p>

                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    onClick={() => setZoomedImage({ url: post.imageUrl!, title: post.title })}
                    className="w-full max-h-56 rounded-2xl object-cover cursor-zoom-in"
                  />
                )}

                <div className="pt-2 border-t border-[var(--app-border-subtle)] flex items-center justify-between">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      hapticImpact("light");
                      setCommunityPosts(toggleCommunityPostLike(post.id).posts);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                      post.likedByMe
                        ? "bg-[var(--app-primary)]/18 text-[var(--app-primary)]"
                        : "soft-surface text-[var(--app-muted)]"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? "fill-current" : ""}`} />
                    <span>Foydali ({post.likes})</span>
                  </motion.button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: INTERACTIVE CHILD DEVELOPMENT CALENDAR                       */}
      {/* =================================================================== */}
      {subTab === "calendar" && (
        <div className="space-y-3.5">
          {/* Interactive Milestone Progress Card */}
          <div className="rounded-[26px] blossom-hero specular-rim p-4 text-white space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                  Rivojlanish kundaligi
                </div>
                <div className="text-base font-extrabold">
                  {doneMilestones.length} / {devCalendar.length} bosqich bajarildi
                </div>
              </div>
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold backdrop-blur-md">
                {milestonePercent}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/20">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(4, milestonePercent)}%` }}
                transition={{ duration: 0.6 }}
                className="h-full rounded-full bg-white"
              />
            </div>
          </div>

          {/* Segment Filter Pills */}
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {calendarSegments.map((seg) => (
              <button
                key={seg}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setCalendarSegFilter(seg);
                }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                  calendarSegFilter === seg
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                    : "card-surface text-[var(--app-muted)]"
                }`}
              >
                {seg === "Barchasi" ? "Barcha yoshlar" : seg}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredCalendar.map((item) => {
              const checked = doneMilestones.includes(item.age);
              return (
                <div
                  key={item.age}
                  className={`card-surface rounded-[24px] p-4 space-y-2.5 transition ${
                    checked ? "ring-1 ring-[var(--app-sage)]/50" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full blossom-hero px-3 py-1 text-[11px] font-extrabold text-white">
                      {item.age}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleMilestone(item.age)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                        checked
                          ? "bg-[var(--app-sage)]/20 text-[var(--app-sage)]"
                          : "soft-surface text-[var(--app-muted)]"
                      }`}
                    >
                      {checked ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      <span>{checked ? "Bajarildi" : "Belgilash"}</span>
                    </button>
                  </div>
                  <h3 className="text-[13.5px] font-extrabold leading-snug">{item.milestone}</h3>
                  <p className="text-xs leading-relaxed text-[var(--app-muted)]">
                    💡 {item.tip}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: VERIFIED UZBEKISTAN MOTHERS' SERVICES & PORTALS              */}
      {/* =================================================================== */}
      {subTab === "services" && (
        <div className="space-y-3">
          <div className="card-surface rounded-[24px] p-3.5 flex items-center gap-2.5 text-xs">
            <Globe className="w-5 h-5 shrink-0 text-[var(--app-primary)]" />
            <span className="text-[var(--app-muted)] leading-snug">
              O‘zbekiston onalari uchun eng zarur rasmiy davlat va ta’lim portallari — 1 bosishda ochiladi.
            </span>
          </div>

          <div className="space-y-2.5">
            {USEFUL_SERVICES.map((srv) => (
              <motion.button
                key={srv.id}
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  hapticImpact("light");
                  openExternalUrl(srv.url);
                }}
                className="w-full card-surface rounded-[24px] p-4 flex items-center gap-3.5 text-left"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl soft-surface text-2xl">
                  {srv.icon}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <span className="inline-block rounded-full bg-[var(--app-primary)]/14 px-2 py-0.5 text-[9.5px] font-extrabold text-[var(--app-primary)]">
                    {srv.tag}
                  </span>
                  <div className="text-[13px] font-extrabold leading-snug">{srv.title}</div>
                  <div className="text-[11px] text-[var(--app-muted)] line-clamp-2">
                    {srv.desc}
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 shrink-0 text-[var(--app-primary)]" />
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* PRO ARTICLE READER SHEET (PROGRESS + FONT SIZE + +5 ❄️ + COMMERCE)  */}
      {/* =================================================================== */}
      <AnimatePresence>
        {selectedArticle && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="relative w-full max-w-md rounded-t-[34px] glass-strong max-h-[92vh] flex flex-col overflow-hidden"
            >
              {/* Top Reading Progress Bar */}
              <div className="h-1 w-full bg-[var(--app-border-subtle)] shrink-0">
                <div
                  className="h-full blossom-hero transition-all duration-150"
                  style={{ width: `${readProgress}%` }}
                />
              </div>

              {/* Sticky Reader Header Controls */}
              <div className="flex items-center justify-between gap-2 px-5 pt-3.5 pb-2.5 border-b border-[var(--app-border-subtle)] shrink-0">
                <span className="rounded-full bg-[var(--app-primary)]/14 px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--app-primary)] truncate">
                  {selectedArticle.category}
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setFontScale((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
                    }}
                    aria-label="Shrift o‘lchami"
                    className="inline-flex h-8 items-center gap-1 rounded-full soft-surface px-2.5 text-[11px] font-extrabold"
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>{fontScale === 0 ? "A-" : fontScale === 2 ? "A+" : "A"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSaveArticle(selectedArticle.id)}
                    aria-label="Saqlash"
                    className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
                  >
                    <Bookmark
                      className={`w-4 h-4 ${
                        savedArticleIds.includes(selectedArticle.id)
                          ? "fill-[var(--app-primary)] text-[var(--app-primary)]"
                          : ""
                      }`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShareArticle(selectedArticle)}
                    aria-label="Ulashish"
                    className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-primary)]"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectArticle(null)}
                    aria-label="Yopish"
                    className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Reader Body */}
              <div
                ref={readerScrollRef}
                onScroll={(e) => {
                  const el = e.currentTarget;
                  const max = el.scrollHeight - el.clientHeight;
                  setReadProgress(max > 0 ? Math.min(100, Math.round((el.scrollTop / max) * 100)) : 100);
                }}
                className="flex-1 overflow-y-auto no-scrollbar p-5 space-y-4"
              >
                {rewardToast && (
                  <div className="rounded-2xl blossom-hero px-3.5 py-2.5 text-xs font-extrabold text-white flex items-center gap-2">
                    <Snowflake className="w-4 h-4 shrink-0 text-amber-200" />
                    <span>{rewardToast}</span>
                  </div>
                )}

                <img
                  src={selectedArticle.image_url}
                  alt={selectedArticle.title}
                  className="aspect-[16/9] w-full rounded-2xl object-cover"
                />

                <div className="space-y-2">
                  <h2 className="text-lg font-extrabold leading-snug">{selectedArticle.title}</h2>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                    {selectedArticle.is_expert_verified && (
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--app-sage)]">
                        <BadgeCheck className="w-3.5 h-3.5" /> {selectedArticle.expert_name}
                      </span>
                    )}
                    <span>• Manba: {selectedArticle.source_name}</span>
                    <span>
                      • {new Date(selectedArticle.published_at).toLocaleDateString("uz-UZ")}
                    </span>
                  </div>
                </div>

                <div className={`whitespace-pre-line leading-relaxed ${readerFontClass}`}>
                  {selectedArticle.content}
                </div>

                {/* Medical Disclaimer */}
                <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 flex items-start gap-2 text-[11px] text-[var(--app-muted)]">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>
                    Ushbu maqola ma’rifiy maqsadda tayyorlangan. Tibbiy tashxis va davolash uchun albatta shifokor bilan maslahatlashing.
                  </span>
                </div>

                {/* Read Completion Reward (+5 ❄️) */}
                {readArticleIds.includes(selectedArticle.id) ? (
                  <div className="rounded-2xl bg-[var(--app-sage)]/16 px-4 py-3 text-xs font-extrabold text-[var(--app-sage)] flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Maqola o‘qildi (+5 ❄️ olingan)</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMarkArticleRead(selectedArticle)}
                    className="w-full rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition"
                  >
                    <Snowflake className="w-4 h-4" />
                    <span>O‘qib chiqdim (+5 ❄️ olish)</span>
                  </button>
                )}

                {selectedArticle.source_url && (
                  <button
                    type="button"
                    onClick={() => openExternalUrl(selectedArticle.source_url!)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--app-primary)]"
                  >
                    Rasmiy manbani ochish <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}

                {/* Content Commerce Linked Products */}
                {selectedArticle.linked_products.length > 0 && (
                  <div className="border-t border-[var(--app-border-subtle)] pt-4 space-y-2.5">
                    <h3 className="text-sm font-extrabold">Maqolaga mos foydali mahsulotlar</h3>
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
                            className="h-14 w-14 rounded-xl object-cover cursor-pointer shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-extrabold line-clamp-1">{prod.title}</div>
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
                            aria-label="Savatchaga qo‘shish"
                            className="flex h-9 w-9 items-center justify-center rounded-full blossom-hero text-white shrink-0 active:scale-90 transition"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* FULL-SCREEN LIGHTBOX FOR COMMUNITY POST PHOTOS */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomedImage(null)}
            className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-black/92 backdrop-blur-md p-4"
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              aria-label="Yopish"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <motion.img
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              src={zoomedImage.url}
              alt={zoomedImage.title}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82vh] max-w-full rounded-2xl object-contain"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
