"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Package,
  Wallet,
  Bell,
  SlidersHorizontal,
  Trash2,
  Plus,
  Award,
  Snowflake,
  ChevronDown,
  ChevronUp,
  MessageCircleHeart,
  Sparkles,
  PieChart,
  Settings,
  ShieldCheck,
  Phone,
  LogOut,
  Send,
  Camera,
  Pencil,
  Heart,
  ShoppingBag,
  X,
  Target,
} from "lucide-react";
import { BudgetSummary, Order, Product, SegmentOption, UserProfile } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { getSellerTelegramUrl } from "@/lib/storeSettings";
import { syncUserProfileAndWalletToCloud } from "@/lib/firebaseStore";
import {
  hapticImpact,
  hapticNotify,
  hapticSelect,
  normalizeUzPhone,
  openExternalUrl,
  requestTelegramContact,
} from "@/lib/telegram";
import {
  getVipTier,
  loadSnowflakeWallet,
  snowflakesToUzs,
  SnowflakeWallet,
} from "@/lib/snowflakeStore";
import { SnowflakeShopModal } from "./SnowflakeShopModal";
import { ProfileEditModal } from "./ProfileEditModal";
import { UsefulMotherPanel } from "./UsefulMotherPanel";

interface Props {
  user: UserProfile | null;
  segments: SegmentOption[];
  orders: Order[];
  products?: Product[];
  budget: BudgetSummary | null;
  onChangeSegment: () => void;
  onUserUpdated: (u: UserProfile) => void;
  onBudgetUpdated: () => Promise<void>;
  onLogout: () => void;
  onNavigateHome?: () => void;
  onNavigateShop?: () => void;
  onOpenProduct?: (p: Product) => void;
  onAddToCart?: (productId: number) => Promise<void>;
  onToggleFavorite?: (productId: number) => Promise<void>;
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Naqd to‘lov",
  card_transfer: "Karta o‘tkazma",
  click: "Click",
  payme: "Payme",
  telegram_stars: "Telegram Stars",
};

const ORDER_STEPS = [
  { key: "accepted", label: "Qabul qilindi" },
  { key: "confirmed", label: "Tasdiqlandi" },
  { key: "preparing", label: "Tayyorlanmoqda" },
  { key: "delivering", label: "Yetkazilmoqda" },
  { key: "completed", label: "Yakunlandi" },
];

const EXPENSE_CATEGORIES = [
  "Oziq-ovqat",
  "Farzand",
  "Kiyim",
  "Salomatlik",
  "Uy-ro‘zg‘or",
  "Boshqa",
];

const INCOME_CATEGORIES = ["Oylik / Oilaviy", "Uyda daromad", "Sovg‘a / Bonus", "Boshqa"];

function getCleanName(firstName?: string | null, lastName?: string | null): string {
  const raw = `${firstName || ""} ${lastName || ""}`.trim();
  const letters = raw.match(/[a-zA-Z\u0400-\u04FF]/g);
  if (!letters || letters.length < 2) return "Aziz ona";
  return raw;
}

function getSavedPsychLabel(): string | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem("onalar_psych_profile_v1");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { segments?: string[]; energy?: string[]; goal?: string[] };
    if (parsed.segments?.includes("adult-child")) return "Dono va yangi bosqichdagi ona (18+)";
    if (parsed.energy?.includes("tired") || parsed.energy?.includes("drained")) {
      return "G‘amxo‘r, lekin o‘zini unutayotgan ona";
    }
    if (parsed.goal?.includes("income")) return "Rivojlanishga intilayotgan zamonaviy ona";
    return "Muvozanat va ongli tarbiya yo‘lidagi ona";
  } catch {
    return null;
  }
}

export function ProfileTab({
  user,
  segments,
  orders,
  products = [],
  budget,
  onChangeSegment,
  onUserUpdated,
  onBudgetUpdated,
  onLogout,
  onNavigateHome,
  onNavigateShop,
  onOpenProduct,
  onAddToCart,
  onToggleFavorite,
}: Props) {
  const [subTab, setSubTab] = useState<"useful" | "orders" | "budget" | "settings">("useful");
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [manualVerifyOpen, setManualVerifyOpen] = useState(false);
  const [manualVerifyPhone, setManualVerifyPhone] = useState("+998");
  const [verifyFeedback, setVerifyFeedback] = useState("");

  const [entryType, setEntryType] = useState<"expense" | "income">("expense");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Oziq-ovqat");
  const [amount, setAmount] = useState("");
  const [budgetError, setBudgetError] = useState("");
  const [monthlyLimit, setMonthlyLimit] = useState<number>(() => {
    if (typeof window === "undefined") return 3000000;
    const saved = Number(localStorage.getItem("onago_monthly_budget_limit_v1") || "0");
    return saved > 0 ? saved : 3000000;
  });
  const [editingLimit, setEditingLimit] = useState(false);
  const [limitDraft, setLimitDraft] = useState("");

  const [wallet, setWallet] = useState<SnowflakeWallet>(() => loadSnowflakeWallet());
  const [snowOpen, setSnowOpen] = useState(false);
  const [snowInitialTab, setSnowInitialTab] = useState<
    "tasks" | "discounts" | "rewards" | "history"
  >("tasks");
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [psychLabel, setPsychLabel] = useState<string | null>(null);

  const favoriteProducts = useMemo(
    () => products.filter((p) => p.is_favorite),
    [products]
  );

  useEffect(() => {
    setWallet(loadSnowflakeWallet());
    setPsychLabel(getSavedPsychLabel());
    const sync = () => {
      const latest = loadSnowflakeWallet();
      setWallet(latest);
      if (user) {
        void syncUserProfileAndWalletToCloud(user, latest);
      }
    };
    window.addEventListener("onalar-snowflake-updated", sync);
    return () => window.removeEventListener("onalar-snowflake-updated", sync);
  }, [user]);

  const expenseBreakdown = useMemo(() => {
    if (!budget) return [];
    const map = new Map<string, number>();
    for (const e of budget.entries) {
      if (e.entry_type !== "expense") continue;
      map.set(e.category, (map.get(e.category) || 0) + e.amount_uzs);
    }
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0) || 1;
    return Array.from(map.entries())
      .map(([cat, sum]) => ({
        category: cat,
        sum,
        percent: Math.round((sum / total) * 100),
      }))
      .sort((a, b) => b.sum - a.sum);
  }, [budget]);

  if (!user) return null;

  const displayName = getCleanName(user.first_name, user.last_name);
  const currentSeg = segments.find((s) => s.id === user.segment);
  const vip = getVipTier(wallet.lifetimeEarned);
  const totalOrdersCount = orders.length + wallet.rewardOrders.length;
  const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME || "OnaGo_bot";

  const toggleNotify = async (
    field: "notify_daily_tip" | "notify_discounts" | "notify_news" | "notify_orders"
  ) => {
    hapticImpact("light");
    const updated = await apiRequest<UserProfile>("/api/profile/notifications", {
      method: "PUT",
      body: JSON.stringify({
        notify_daily_tip: field === "notify_daily_tip" ? !user.notify_daily_tip : user.notify_daily_tip,
        notify_discounts: field === "notify_discounts" ? !user.notify_discounts : user.notify_discounts,
        notify_news: field === "notify_news" ? !user.notify_news : user.notify_news,
        notify_orders: field === "notify_orders" ? !user.notify_orders : user.notify_orders,
      }),
    });
    onUserUpdated(updated);
  };

  const addBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    setBudgetError("");
    const num = parseInt(amount, 10);
    if (!title.trim()) {
      setBudgetError("Iltimos, yozuv nomini kiriting.");
      hapticNotify("error");
      return;
    }
    if (!num || num <= 0) {
      setBudgetError("Iltimos, to‘g‘ri summani kiriting.");
      hapticNotify("error");
      return;
    }
    await apiRequest("/api/ai/budget", {
      method: "POST",
      body: JSON.stringify({
        entry_type: entryType,
        category,
        title: title.trim(),
        amount_uzs: num,
      }),
    });
    hapticNotify("success");
    setTitle("");
    setAmount("");
    await onBudgetUpdated();
  };

  const removeBudget = async (id: number) => {
    hapticImpact("light");
    await apiRequest(`/api/ai/budget/${id}`, { method: "DELETE" });
    await onBudgetUpdated();
  };

  const submitPhoneVerification = async (rawPhone: string) => {
    const normalized = normalizeUzPhone(rawPhone);
    if (normalized.replace(/\D/g, "").length < 9) {
      setVerifyFeedback("To‘g‘ri telefon raqamini kiriting (+998901234567).");
      hapticNotify("error");
      return;
    }
    setVerifyingPhone(true);
    setVerifyFeedback("");
    try {
      const updated = await apiRequest<UserProfile>("/api/auth/verify-phone", {
        method: "POST",
        body: JSON.stringify({ phone_number: normalized, source: "telegram_contact" }),
      });
      onUserUpdated(updated);
      setManualVerifyOpen(false);
      hapticNotify("success");
    } catch (err) {
      setVerifyFeedback(err instanceof Error ? err.message : "Tasdiqlashda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setVerifyingPhone(false);
    }
  };

  const handleVerifyViaTelegram = async () => {
    hapticImpact("medium");
    setVerifyFeedback("");
    setVerifyingPhone(true);
    const res = await requestTelegramContact();
    if (res.status === "sent" && res.phoneNumber) {
      await submitPhoneVerification(res.phoneNumber);
      return;
    }
    setVerifyingPhone(false);
    if (res.status === "cancelled") {
      setVerifyFeedback("Raqam ulashish bekor qilindi.");
      return;
    }
    setManualVerifyOpen(true);
  };

  const activeCategoryList = entryType === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 px-4 pb-1 pt-3"
    >
      {/* 2026 SPATIAL LIQUID GLASS MEMBERSHIP HERO CARD */}
      <section className="relative overflow-hidden rounded-[32px] profile-luxury-card p-5 text-white space-y-4">
        <div className="profile-luxury-shimmer" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/20 blur-2xl" />

        {/* TOP ROW: SVG PROGRESS RING AVATAR + IDENTITY + EDIT */}
        <div className="relative flex items-start gap-3.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              hapticSelect();
              setEditProfileOpen(true);
            }}
            aria-label="Profil rasmini o‘zgartirish"
            className="relative shrink-0 h-[68px] w-[68px] flex items-center justify-center"
          >
            {/* Animated SVG VIP Level Ring */}
            <svg
              className="absolute inset-0 h-full w-full -rotate-90"
              viewBox="0 0 68 68"
              aria-hidden="true"
            >
              <circle
                cx="34"
                cy="34"
                r="31"
                fill="none"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="3"
              />
              <motion.circle
                cx="34"
                cy="34"
                r="31"
                fill="none"
                stroke="#ffffff"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 31}
                initial={{ strokeDashoffset: 2 * Math.PI * 31 }}
                animate={{
                  strokeDashoffset:
                    2 * Math.PI * 31 * (1 - Math.min(100, Math.max(8, vip.progressPercent)) / 100),
                }}
                transition={{ duration: 0.9, ease: "easeOut" }}
              />
            </svg>

            {user.photo_url ? (
              <img
                src={user.photo_url}
                alt={displayName}
                className="h-[54px] w-[54px] rounded-full object-cover shadow-md"
              />
            ) : (
              <div className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-white/22 text-xl font-extrabold text-white backdrop-blur-md">
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute bottom-0 right-0 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[var(--app-primary)] shadow-md">
              <Camera className="w-3 h-3" />
            </span>
          </motion.button>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold ring-1 ring-white/25 backdrop-blur-md">
                <span>{vip.badge}</span>
                <span>{vip.name}</span>
                <span className="opacity-85">• {vip.multiplier}×</span>
              </span>
              {currentSeg && (
                <span className="inline-flex items-center gap-1 rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-bold text-white/90">
                  <span>{currentSeg.emoji}</span>
                  <span className="truncate max-w-[110px]">{currentSeg.label}</span>
                </span>
              )}
            </div>

            <h1 className="text-[19px] font-extrabold tracking-tight leading-tight truncate">
              {displayName}
            </h1>

            <div className="flex items-center gap-2 flex-wrap">
              {user.username && (
                <span className="text-[11px] font-semibold text-white/80">
                  @{user.username}
                </span>
              )}
              {user.is_phone_verified && user.phone_number ? (
                <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-black/26 px-2.5 py-0.5 text-[10px] font-bold text-white ring-1 ring-emerald-300/40">
                  <ShieldCheck className="w-3 h-3 shrink-0 text-emerald-300" />
                  <span>{user.phone_number}</span>
                </span>
              ) : (
                <button
                  type="button"
                  disabled={verifyingPhone}
                  onClick={handleVerifyViaTelegram}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-white/22 px-2.5 py-0.5 text-[10px] font-extrabold text-white ring-1 ring-white/30 active:scale-95 transition"
                >
                  <Send className="w-2.5 h-2.5" />
                  <span>{verifyingPhone ? "Tekshirilmoqda..." : "Raqamni tasdiqlash"}</span>
                </button>
              )}
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9 }}
            onClick={() => {
              hapticSelect();
              setEditProfileOpen(true);
            }}
            aria-label="Profilni tahrirlash"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/18 text-white ring-1 ring-white/25 backdrop-blur-md"
          >
            <Pencil className="w-4 h-4" />
          </motion.button>
        </div>

        {/* Psychological Archetype Strip */}
        {psychLabel && (
          <div className="relative flex items-center gap-2 rounded-2xl bg-black/18 px-3 py-2 text-[11px] ring-1 ring-white/12">
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-200" />
            <span className="truncate font-semibold text-white/95">{psychLabel}</span>
          </div>
        )}

        {/* SPATIAL BENTO WALLET TILES: QOR PARCHA + CASHBACK */}
        <div className="relative grid grid-cols-2 gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              hapticSelect();
              setSnowInitialTab("tasks");
              setSnowOpen(true);
            }}
            className="flex items-center justify-between rounded-[22px] bg-white/18 px-3.5 py-3 text-left ring-1 ring-white/25 backdrop-blur-md"
          >
            <div>
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-white/80">
                Qor parcha
              </div>
              <div className="mt-0.5 text-[16px] font-extrabold leading-none">
                {wallet.balance} ❄️
              </div>
              <div className="mt-1 text-[9.5px] font-bold text-white/90">
                = {formatUZS(snowflakesToUzs(wallet.balance))} →
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/18">
              <Snowflake className="w-4 h-4 text-white" />
            </div>
          </motion.button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              hapticSelect();
              setFavoritesOpen(true);
            }}
            className="flex items-center justify-between rounded-[22px] bg-black/18 px-3.5 py-3 text-left ring-1 ring-white/15 backdrop-blur-md"
          >
            <div>
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-white/75">
                Sevimlilar
              </div>
              <div className="mt-0.5 text-[16px] font-extrabold leading-none">
                {favoriteProducts.length} ta
              </div>
              <div className="mt-1 text-[9.5px] font-semibold text-amber-200">
                Saqlanganlar →
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white/15">
              <Heart className="w-4 h-4 text-rose-200 fill-rose-200" />
            </div>
          </motion.button>
        </div>

        {/* LUMINOUS VIP TIER PROGRESS */}
        {vip.nextTierName && vip.nextTierAt && (
          <div className="relative space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px] font-bold text-white/90">
              <span>
                Yana {Math.max(0, vip.nextTierAt - wallet.lifetimeEarned)} ❄️ →{" "}
                <strong>{vip.nextTierName}</strong>
              </span>
              <span className="tabular-nums opacity-90">
                {wallet.lifetimeEarned}/{vip.nextTierAt} ❄️
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-black/22 p-0.5">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(100, Math.max(4, vip.progressPercent))}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="h-full rounded-full bg-gradient-to-r from-white/90 via-white to-amber-100 shadow-[0_0_12px_rgba(255,255,255,0.75)]"
              />
            </div>
          </div>
        )}
      </section>

      {/* 2026 SPRING SHARED-ELEMENT SEGMENTED TABS */}
      <div className="grid grid-cols-4 gap-1 rounded-full card-surface p-1.5">
        {[
          { id: "useful", label: "Foydali", icon: Sparkles },
          { id: "orders", label: `Xarid (${totalOrdersCount})`, icon: Package },
          { id: "budget", label: "Budjet", icon: Wallet },
          { id: "settings", label: "Sozlama", icon: Settings },
        ].map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                hapticSelect();
                setSubTab(t.id as "useful" | "orders" | "budget" | "settings");
              }}
              className={`relative flex items-center justify-center gap-1 rounded-full py-2 text-[10.5px] font-extrabold transition-colors ${
                active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="profileActivePill"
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

      {/* SUB-TAB 0: FOYDALI ONA (QUESTS + SNOWFLAKES + ADVICE POSTS) */}
      {subTab === "useful" && (
        <UsefulMotherPanel
          user={user}
          onOpenEditProfile={() => setEditProfileOpen(true)}
          onOpenVerifyPhone={() => {
            setSubTab("settings");
            handleVerifyViaTelegram();
          }}
          onNavigateToPlanner={onNavigateHome}
          onOpenSnowflakeHistory={() => {
            setSnowInitialTab("history");
            setSnowOpen(true);
          }}
        />
      )}

      {/* SUB-TAB 1: EXPANDABLE ORDERS (SHOP + QOR PARCHA GIFTS) */}
      {subTab === "orders" && (
        <section className="space-y-3">
          {totalOrdersCount === 0 ? (
            <div className="card-surface rounded-[26px] p-6 text-center space-y-3">
              <div className="text-3xl">🛍️</div>
              <div className="text-sm font-extrabold">Hali buyurtmalar yo‘q</div>
              <p className="text-xs text-[var(--app-muted)]">
                Do‘kon bo‘limidan ilk xaridingizni qiling va har bir xarid uchun +❄️ Qor parcha yig‘ing!
              </p>
              {onNavigateShop && (
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact("light");
                    onNavigateShop();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full blossom-hero specular-rim px-5 py-2.5 text-xs font-extrabold text-white shadow-md active:scale-95 transition"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Do‘konga o‘tish →</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {wallet.rewardOrders.map((ro) => (
                <div
                  key={ro.id}
                  className="card-surface winter-card-frost rounded-[24px] p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">❄️ #{ro.id} • Maxsus sovg‘a</span>
                    <span className="rounded-full bg-[var(--app-primary)]/15 px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                      {ro.status}
                    </span>
                  </div>
                  <div className="text-xs font-bold">{ro.title}</div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--app-muted)]">
                    <span className="truncate pr-2">📍 {ro.deliveryAddress}</span>
                    <span className="shrink-0 font-extrabold text-[var(--app-primary)]">
                      {ro.costSnowflakes} ❄️
                    </span>
                  </div>
                </div>
              ))}

              {orders.map((order) => {
                const stepIndex = ORDER_STEPS.findIndex((s) => s.key === order.status);
                const expanded = expandedOrderId === order.id;

                return (
                  <div key={order.id} className="card-surface rounded-[24px] p-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        hapticSelect();
                        setExpandedOrderId(expanded ? null : order.id);
                      }}
                      className="w-full text-left space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold">#{order.order_number}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                            {order.status_label}
                          </span>
                          {expanded ? (
                            <ChevronUp className="w-4 h-4 text-[var(--app-muted)]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-[var(--app-muted)]" />
                          )}
                        </div>
                      </div>

                      {/* 5-step Timeline Bar */}
                      <div className="flex items-center gap-1">
                        {ORDER_STEPS.map((s, idx) => (
                          <div
                            key={s.key}
                            className={`h-1.5 flex-1 rounded-full ${
                              idx <= stepIndex
                                ? "bg-[var(--app-primary)]"
                                : "bg-[var(--app-border-subtle)]"
                            }`}
                          />
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--app-muted)]">
                          {order.items.length} xil mahsulot •{" "}
                          {new Date(order.created_at).toLocaleDateString("uz-UZ")}
                        </span>
                        <span className="font-extrabold">{formatUZS(order.total_uzs)}</span>
                      </div>
                    </button>

                    {/* Expandable Order Receipt Details */}
                    <AnimatePresence>
                      {expanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden border-t border-[var(--app-border-subtle)] pt-3 space-y-2.5 text-xs"
                        >
                          <div className="space-y-1.5">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex justify-between text-[11px]">
                                <span className="text-[var(--app-muted)] pr-2">
                                  {item.product_title} × {item.quantity}
                                </span>
                                <span className="font-bold shrink-0">
                                  {formatUZS(item.line_total_uzs)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="rounded-2xl soft-surface p-2.5 space-y-1 text-[11px] text-[var(--app-muted)]">
                            <div>📍 Manzil: {order.delivery_address}</div>
                            <div>📞 Telefon: {order.customer_phone}</div>
                            <div>
                              💳 To‘lov: {PAYMENT_LABELS[order.payment_method] || order.payment_method}
                            </div>
                            {order.discount_uzs > 0 && (
                              <div className="text-[var(--app-sage)] font-bold">
                                🏷️ Chegirma: -{formatUZS(order.discount_uzs)}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openExternalUrl(getSellerTelegramUrl())}
                            className="w-full inline-flex items-center justify-center gap-1.5 rounded-full soft-surface py-2 text-[11px] font-extrabold text-[var(--app-primary)]"
                          >
                            <MessageCircleHeart className="w-3.5 h-3.5" /> Telegram profilga yozish
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </>
          )}
        </section>
      )}

      {/* SUB-TAB 2: OILAVIY BUDJET 2.0 WITH CATEGORIES & VISUAL CHART */}
      {subTab === "budget" && (
        <section className="space-y-3.5">
          {budget && (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="card-surface rounded-[22px] p-3">
                  <div className="text-[10px] font-semibold text-[var(--app-muted)]">Kirim</div>
                  <div className="mt-0.5 text-xs font-extrabold text-[var(--app-sage)]">
                    +{budget.total_income_uzs.toLocaleString("ru-RU")}
                  </div>
                </div>
                <div className="card-surface rounded-[22px] p-3">
                  <div className="text-[10px] font-semibold text-[var(--app-muted)]">Chiqim</div>
                  <div className="mt-0.5 text-xs font-extrabold text-[var(--app-primary)]">
                    -{budget.total_expense_uzs.toLocaleString("ru-RU")}
                  </div>
                </div>
                <div className="card-surface rounded-[22px] p-3">
                  <div className="text-[10px] font-semibold text-[var(--app-muted)]">Qoldiq</div>
                  <div className="mt-0.5 text-xs font-extrabold">
                    {budget.balance_uzs.toLocaleString("ru-RU")}
                  </div>
                </div>
              </div>

              {/* MONTHLY SPENDING LIMIT CARD */}
              {(() => {
                const pct =
                  monthlyLimit > 0
                    ? Math.round((budget.total_expense_uzs / monthlyLimit) * 100)
                    : 0;
                const barCls =
                  pct >= 100
                    ? "bg-red-500"
                    : pct >= 75
                    ? "bg-amber-400"
                    : "bg-[var(--app-sage)]";
                return (
                  <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold">
                        <Target className="w-4 h-4 text-[var(--app-primary)]" />
                        <span>Oylik xarajat limiti</span>
                      </div>
                      {editingLimit ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            value={limitDraft}
                            onChange={(e) => setLimitDraft(e.target.value)}
                            placeholder="3000000"
                            className="w-24 rounded-xl soft-surface px-2.5 py-1 text-[11px] font-extrabold outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const parsed = parseInt(limitDraft, 10);
                              if (parsed > 0) {
                                setMonthlyLimit(parsed);
                                localStorage.setItem(
                                  "onago_monthly_budget_limit_v1",
                                  String(parsed)
                                );
                                hapticNotify("success");
                              }
                              setEditingLimit(false);
                            }}
                            className="rounded-xl bg-[var(--app-sage)] px-2.5 py-1 text-[10.5px] font-extrabold text-white"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setLimitDraft(String(monthlyLimit));
                            setEditingLimit(true);
                          }}
                          className="rounded-full soft-surface px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--app-primary)]"
                        >
                          {formatUZS(monthlyLimit)} ✎
                        </button>
                      )}
                    </div>

                    <div className="h-2 w-full overflow-hidden rounded-full soft-surface">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${barCls}`}
                        style={{ width: `${Math.min(100, Math.max(pct > 0 ? 5 : 0, pct))}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="text-[var(--app-muted)]">
                        Sarflandi: <strong>{pct}%</strong>
                      </span>
                      <span
                        className={`font-bold ${
                          pct >= 100
                            ? "text-red-400"
                            : pct >= 75
                            ? "text-amber-400"
                            : "text-[var(--app-sage)]"
                        }`}
                      >
                        {pct >= 100
                          ? "Limitdan oshdi!"
                          : `Qoldi: ${formatUZS(Math.max(0, monthlyLimit - budget.total_expense_uzs))}`}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </>
          )}

          {/* Add Entry Form with Category Chips */}
          <form onSubmit={addBudget} noValidate className="card-surface rounded-[26px] p-4 space-y-3">
            <div className="grid grid-cols-2 gap-1.5 rounded-full soft-surface p-1">
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setEntryType("expense");
                  setCategory(EXPENSE_CATEGORIES[0]);
                }}
                className={`rounded-full py-1.5 text-xs font-extrabold transition ${
                  entryType === "expense"
                    ? "bg-[var(--app-primary)] text-white shadow-sm"
                    : "text-[var(--app-muted)]"
                }`}
              >
                Chiqim (-)
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setEntryType("income");
                  setCategory(INCOME_CATEGORIES[0]);
                }}
                className={`rounded-full py-1.5 text-xs font-extrabold transition ${
                  entryType === "income"
                    ? "bg-[var(--app-sage)] text-white shadow-sm"
                    : "text-[var(--app-muted)]"
                }`}
              >
                Kirim (+)
              </button>
            </div>

            {/* Selectable Category Pills */}
            <div className="flex flex-wrap gap-1.5">
              {activeCategoryList.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setCategory(cat);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                    category === cat
                      ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                      : "soft-surface text-[var(--app-muted)]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nomi (masalan: Mevalar)"
                className="flex-1 min-w-0 rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
              />
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Summa"
                className="w-28 rounded-2xl soft-surface px-3 py-2.5 text-xs outline-none"
              />
              <button
                type="submit"
                aria-label="Qo'shish"
                className="flex h-10 w-10 items-center justify-center rounded-full ink-button shrink-0 active:scale-90 transition"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {budgetError && (
              <div className="text-[11px] font-bold text-red-400">{budgetError}</div>
            )}
          </form>

          {/* Visual Category Spending Breakdown */}
          {expenseBreakdown.length > 0 && (
            <div className="card-surface rounded-[26px] p-4 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                <PieChart className="w-4 h-4 text-[var(--app-primary)]" /> Xarajatlar tahlili
              </div>
              {expenseBreakdown.map((row) => (
                <div key={row.category} className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-bold">{row.category}</span>
                    <span className="text-[var(--app-muted)]">
                      {formatUZS(row.sum)} ({row.percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full soft-surface">
                    <div
                      className="h-full rounded-full bg-[var(--app-primary)] transition-all duration-500"
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Entries History */}
          {budget && budget.entries.length > 0 && (
            <div className="card-surface rounded-[26px] p-4 space-y-2">
              <div className="text-xs font-extrabold">So‘nggi yozuvlar</div>
              {budget.entries.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b last:border-b-0 border-[var(--app-border-subtle)]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-bold truncate">{entry.title}</div>
                    <div className="text-[10px] text-[var(--app-muted)]">{entry.category}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`font-extrabold ${
                        entry.entry_type === "income"
                          ? "text-[var(--app-sage)]"
                          : "text-[var(--app-primary)]"
                      }`}
                    >
                      {entry.entry_type === "income" ? "+" : "-"}
                      {entry.amount_uzs.toLocaleString("ru-RU")}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBudget(entry.id)}
                      aria-label="O'chirish"
                      className="text-[var(--app-muted)] hover:text-red-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* SUB-TAB 3: SETTINGS (ACCOUNT SECURITY + iOS TOGGLES + PSYCH JOURNEY + ADMIN PANEL) */}
      {subTab === "settings" && (
        <section className="space-y-3.5">
          {/* Account & Telegram Phone Verification Card */}
          <div className="card-surface rounded-[26px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--app-primary)]" />
                <h2 className="text-sm font-extrabold">Hisob va xavfsizlik</h2>
              </div>
              {user.is_phone_verified ? (
                <span className="rounded-full bg-[var(--app-sage)]/18 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-sage)]">
                  ✓ Tasdiqlangan
                </span>
              ) : (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-500">
                  Tasdiqlanmagan
                </span>
              )}
            </div>

            <div className="rounded-2xl soft-surface p-3 space-y-1.5 text-xs">
              {user.login && (
                <div className="flex items-center justify-between">
                  <span className="text-[var(--app-muted)]">Login</span>
                  <span className="font-extrabold">@{user.login}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[var(--app-muted)]">Telegram raqam</span>
                <span className="font-extrabold">
                  {user.phone_number || "Biriktirilmagan"}
                </span>
              </div>
            </div>

            {!user.is_phone_verified && (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={verifyingPhone}
                  onClick={handleVerifyViaTelegram}
                  className="w-full flex items-center justify-center gap-2 rounded-full bg-[#229ED9] text-white py-2.5 text-xs font-extrabold shadow-sm active:scale-[0.98] transition disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {verifyingPhone
                      ? "Telegram tekshirilmoqda..."
                      : "Telegram raqam orqali tasdiqlash"}
                  </span>
                </button>

                {manualVerifyOpen && (
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Phone className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={manualVerifyPhone}
                        onChange={(e) => setManualVerifyPhone(e.target.value)}
                        placeholder="+998 90 123 45 67"
                        className="w-full rounded-xl soft-surface pl-8 pr-3 py-2 text-xs font-bold outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={verifyingPhone}
                      onClick={() => submitPhoneVerification(manualVerifyPhone)}
                      className="rounded-xl ink-button px-3 py-2 text-xs font-extrabold shrink-0"
                    >
                      Tasdiqlash
                    </button>
                  </div>
                )}

                {verifyFeedback && (
                  <div className="text-[11px] font-bold text-red-400">{verifyFeedback}</div>
                )}
              </div>
            )}
          </div>

          {/* iOS-Style Animated Toggle Switches */}
          <div className="card-surface rounded-[26px] p-4 space-y-3.5">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--app-primary)]" />
              <h2 className="text-sm font-extrabold">Telegram bildirishnomalar</h2>
            </div>
            {(
              [
                ["notify_daily_tip", "Har kungi foydali maslahat"],
                ["notify_discounts", "Haftalik chegirmalar va aksiyalar"],
                ["notify_orders", "Buyurtma holati o‘zgarishlari"],
                ["notify_news", "Tekshirilgan AI yangiliklari"],
              ] as const
            ).map(([key, label]) => {
              const checked = user[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleNotify(key)}
                  className="flex w-full items-center justify-between text-xs text-left"
                >
                  <span className="font-medium">{label}</span>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      checked ? "bg-[var(--app-primary)]" : "soft-surface"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
                        checked ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Edit Profile Shortcut */}
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setEditProfileOpen(true);
            }}
            className="w-full card-surface flex items-center justify-between rounded-[24px] p-4 text-left active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl soft-surface text-[var(--app-primary)]">
                <Pencil className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold">Profilni tahrirlash</div>
                <div className="text-[11px] text-[var(--app-muted)]">
                  Rasm, ism va @{user.username || "nick"} ni yangilash
                </div>
              </div>
            </div>
            <Camera className="w-4 h-4 text-[var(--app-muted)]" />
          </button>

          {/* Retake 7-Step Psychological Journey */}
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              onChangeSegment();
            }}
            className="w-full card-surface flex items-center justify-between rounded-[24px] p-4 text-left active:scale-[0.98] transition"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl soft-surface text-[var(--app-primary)]">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-extrabold">7 bosqichli psixologik sozlash</div>
                <div className="text-[11px] text-[var(--app-muted)]">
                  30 kunlik OnaAI rejasini qayta yaratish
                </div>
              </div>
            </div>
            <SlidersHorizontal className="w-4 h-4 text-[var(--app-muted)]" />
          </button>

          {/* Logout Button */}
          <button
            type="button"
            onClick={() => {
              hapticImpact("medium");
              onLogout();
            }}
            className="w-full card-surface flex items-center justify-center gap-2 rounded-[24px] py-3.5 text-xs font-extrabold text-red-400 active:scale-[0.98] transition"
          >
            <LogOut className="w-4 h-4" /> Hisobdan chiqish
          </button>
        </section>
      )}

      {snowOpen && (
        <SnowflakeShopModal
          wallet={wallet}
          initialTab={snowInitialTab}
          onWalletChange={(next) => {
            setWallet(next);
            void syncUserProfileAndWalletToCloud(user, next);
          }}
          onClose={() => setSnowOpen(false)}
        />
      )}

      {editProfileOpen && (
        <ProfileEditModal
          user={user}
          onSaved={(updated) => {
            onUserUpdated(updated);
            void syncUserProfileAndWalletToCloud(updated, wallet);
          }}
          onClose={() => setEditProfileOpen(false)}
        />
      )}

      {/* SAVED FAVORITE PRODUCTS MODAL */}
      <AnimatePresence>
        {favoritesOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-md">
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 320, damping: 32 }}
              className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[84vh] overflow-y-auto no-scrollbar space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full blossom-hero text-white">
                    <Heart className="w-5 h-5 fill-white" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold leading-tight">Sevimli mahsulotlar</h2>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      {favoriteProducts.length} ta saqlangan tovar
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFavoritesOpen(false)}
                  aria-label="Yopish"
                  className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {favoriteProducts.length === 0 ? (
                <div className="card-surface rounded-[24px] p-6 text-center space-y-3">
                  <div className="text-3xl">💝</div>
                  <div className="text-sm font-extrabold">Sevimlilar ro‘yxati bo‘sh</div>
                  <p className="text-xs text-[var(--app-muted)]">
                    Do‘konda yoqqan mahsulotlarga yurakcha bosing — shu yerda tez topasiz.
                  </p>
                  {onNavigateShop && (
                    <button
                      type="button"
                      onClick={() => {
                        setFavoritesOpen(false);
                        onNavigateShop();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full blossom-hero px-5 py-2.5 text-xs font-extrabold text-white"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Do‘konga o‘tish</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {favoriteProducts.map((p) => (
                    <div
                      key={p.id}
                      className="card-surface rounded-[22px] p-3 flex items-center gap-3"
                    >
                      <img
                        src={p.image_url}
                        alt={p.title}
                        onClick={() => {
                          setFavoritesOpen(false);
                          onOpenProduct?.(p);
                        }}
                        className="h-14 w-14 rounded-2xl object-cover shrink-0 cursor-pointer"
                      />
                      <div
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => {
                          setFavoritesOpen(false);
                          onOpenProduct?.(p);
                        }}
                      >
                        <div className="text-xs font-extrabold truncate">{p.title}</div>
                        <div className="text-[11px] text-[var(--app-muted)]">{p.category_name}</div>
                        <div className="mt-0.5 text-xs font-extrabold text-[var(--app-primary)]">
                          {formatUZS(p.price_uzs)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {onAddToCart && (
                          <button
                            type="button"
                            onClick={() => {
                              hapticImpact("light");
                              void onAddToCart(p.id);
                            }}
                            aria-label="Savatchaga qo‘shish"
                            className="flex h-9 w-9 items-center justify-center rounded-full blossom-hero text-white active:scale-90 transition"
                          >
                            <ShoppingBag className="w-4 h-4" />
                          </button>
                        )}
                        {onToggleFavorite && (
                          <button
                            type="button"
                            onClick={() => {
                              hapticImpact("light");
                              void onToggleFavorite(p.id);
                            }}
                            aria-label="Sevimlilardan olish"
                            className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-primary)] active:scale-90 transition"
                          >
                            <Heart className="w-4 h-4 fill-current" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
