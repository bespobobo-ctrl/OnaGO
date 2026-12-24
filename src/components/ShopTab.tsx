"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  Heart,
  Plus,
  Minus,
  ShoppingCart,
  Star,
  Truck,
  ShieldCheck,
  X,
  CheckCircle2,
  PhoneCall,
  Share2,
  Flame,
  ArrowRight,
  SlidersHorizontal,
  Tag,
  BadgeCheck,
  Sparkles,
  RotateCcw,
  MapPin,
  Snowflake,
  ArrowUp,
  CreditCard,
  ZoomIn,
} from "lucide-react";
import { CartSummary, Category, Order, Product, UserProfile } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { getSellerTelegramUrl } from "@/lib/storeSettings";
import {
  getTelegramWebApp,
  hapticImpact,
  hapticNotify,
  hapticSelect,
  openExternalUrl,
} from "@/lib/telegram";
import {
  awardSnowflakesForOrder,
  calculateEarnedSnowflakes,
  isCouponActive,
  loadSnowflakeWallet,
  markCouponUsed,
  SnowflakeCoupon,
  SnowflakeWallet,
} from "@/lib/snowflakeStore";
import { LocationPicker } from "./LocationPicker";
import { SnowflakeShopModal } from "./SnowflakeShopModal";

interface Props {
  categories: Category[];
  products: Product[];
  cart: CartSummary;
  user: UserProfile | null;
  selectedProduct: Product | null;
  onSelectProduct: (p: Product | null) => void;
  onUpdateCart: (productId: number, quantity: number) => Promise<void>;
  onToggleFavorite: (productId: number) => Promise<void>;
  onOrderCreated: (order: Order) => void;
}

type SortKey = "popular" | "price_asc" | "price_desc" | "discount";
type PriceBand = "all" | "under150" | "150to250" | "over250";

const QUICK_SEARCH_TAGS = ["Montessori", "Bodi", "Yostiq", "Ryukzak", "Ertak", "Oshxona"];
const AGE_FILTER_OPTIONS = [
  { id: "all", label: "Barcha yoshlar" },
  { id: "pregnant", label: "🤰 Bo‘lajak ona" },
  { id: "0-1", label: "👶 0–1 yosh" },
  { id: "1-3", label: "🧸 1–3 yosh" },
  { id: "3-6", label: "🎨 3–6 yosh" },
  { id: "school", label: "📚 Maktab" },
  { id: "homemaker", label: "🏡 Uy-ro‘zg‘or" },
];

function getProductVariants(product: Product): { label: string; options: string[] } {
  if (product.category_id === 1) {
    return { label: "O‘lcham / Yosh", options: ["0–3 oy", "3–6 oy", "6–12 oy", "1–3 yosh"] };
  }
  if (product.category_id === 2 || product.category_id === 7) {
    return { label: "Qadoq turi", options: ["Standart to‘plam", "Sovg‘a qutisida"] };
  }
  return { label: "Rang / Ko‘rinish", options: ["Qaymoqrang", "Nafis pushti", "Oq marvarid"] };
}

function getMockMotherReviews(product: Product) {
  return [
    {
      name: "Nilufar A.",
      date: "2 kun oldin",
      rating: 5,
      text: `${product.title} juda sifatli ekan! Yetkazib berish ham ertasi kuniyoq yetib keldi, tavsiya qilaman.`,
    },
    {
      name: "Shaxnoza R.",
      date: "1 hafta oldin",
      rating: 5,
      text: "Rasmdagidan ham chiroyli, hidi yo‘q va bolamga juda yoqdi. Rahmat OnaGo!",
    },
  ];
}

export function ShopTab({
  categories,
  products,
  cart,
  user,
  selectedProduct,
  onSelectProduct,
  onUpdateCart,
  onToggleFavorite,
  onOrderCreated,
}: Props) {
  const [search, setSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>("popular");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [discountOnly, setDiscountOnly] = useState(false);
  const [highRatingOnly, setHighRatingOnly] = useState(false);
  const [priceBand, setPriceBand] = useState<PriceBand>("all");
  const [ageSegmentFilter, setAgeSegmentFilter] = useState<string>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [spotlightDir, setSpotlightDir] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<string>("");
  const [cartOpen, setCartOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [snowflakeOpen, setSnowflakeOpen] = useState(false);
  const [wallet, setWallet] = useState<SnowflakeWallet>(() => loadSnowflakeWallet());
  const [selectedCoupon, setSelectedCoupon] = useState<SnowflakeCoupon | null>(null);
  const [lastEarnedSnow, setLastEarnedSnow] = useState<number>(0);
  const [zoomedImage, setZoomedImage] = useState<{ url: string; title: string } | null>(null);
  const [sellerTgUrl, setSellerTgUrl] = useState<string>(() => getSellerTelegramUrl());

  useEffect(() => {
    setWallet(loadSnowflakeWallet());
    setSellerTgUrl(getSellerTelegramUrl());
    const onSync = () => setWallet(loadSnowflakeWallet());
    const onSellerSync = () => setSellerTgUrl(getSellerTelegramUrl());
    window.addEventListener("onalar-snowflake-updated", onSync);
    window.addEventListener("onalar-seller-tg-updated", onSellerSync);
    return () => {
      window.removeEventListener("onalar-snowflake-updated", onSync);
      window.removeEventListener("onalar-seller-tg-updated", onSellerSync);
    };
  }, []);

  // Checkout state
  const [customerName, setCustomerName] = useState(user?.first_name || "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone_number || "+998");

  useEffect(() => {
    if (user?.phone_number && (customerPhone === "+998" || !customerPhone.trim())) {
      setCustomerPhone(user.phone_number);
    }
    if (user?.first_name && !customerName.trim()) {
      setCustomerName(user.first_name);
    }
  }, [user?.phone_number, user?.first_name]);
  const [deliveryZone, setDeliveryZone] = useState<"tashkent" | "region" | "pickup">("tashkent");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [promoCode, setPromoCode] = useState("");
  const [useBonus, setUseBonus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const favCount = useMemo(() => products.filter((p) => p.is_favorite).length, [products]);
  const hitProducts = useMemo(
    () => products.filter((p) => p.is_featured || p.discount_percent >= 18).slice(0, 5),
    [products]
  );

  const activeFiltersCount = useMemo(() => {
    let c = 0;
    if (priceBand !== "all") c++;
    if (ageSegmentFilter !== "all") c++;
    if (discountOnly) c++;
    if (highRatingOnly) c++;
    if (favoritesOnly) c++;
    if (sortBy !== "popular") c++;
    return c;
  }, [priceBand, ageSegmentFilter, discountOnly, highRatingOnly, favoritesOnly, sortBy]);

  const resetAllFilters = () => {
    hapticSelect();
    setSearch("");
    setActiveCategory(null);
    setSortBy("popular");
    setFavoritesOnly(false);
    setDiscountOnly(false);
    setHighRatingOnly(false);
    setPriceBand("all");
    setAgeSegmentFilter("all");
  };

  const filtered = useMemo(() => {
    const base = products.filter((p) => {
      if (favoritesOnly && !p.is_favorite) return false;
      if (discountOnly && p.discount_percent <= 0) return false;
      if (highRatingOnly && p.rating < 4.9) return false;
      if (activeCategory && p.category_id !== activeCategory) return false;
      if (ageSegmentFilter !== "all" && !p.target_segments.includes(ageSegmentFilter)) {
        return false;
      }
      if (priceBand === "under150" && p.price_uzs > 150000) return false;
      if (priceBand === "150to250" && (p.price_uzs < 150000 || p.price_uzs > 250000)) return false;
      if (priceBand === "over250" && p.price_uzs < 250000) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category_name.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...base].sort((a, b) => {
      if (sortBy === "price_asc") return a.price_uzs - b.price_uzs;
      if (sortBy === "price_desc") return b.price_uzs - a.price_uzs;
      if (sortBy === "discount") return b.discount_percent - a.discount_percent;
      return b.reviews_count - a.reviews_count;
    });
  }, [
    products,
    favoritesOnly,
    discountOnly,
    highRatingOnly,
    activeCategory,
    ageSegmentFilter,
    priceBand,
    search,
    sortBy,
  ]);

  const spotlightProduct = hitProducts[spotlightIndex % Math.max(1, hitProducts.length)] || products[0];

  const stepSpotlight = (dir: 1 | -1) => {
    if (hitProducts.length <= 1) return;
    hapticSelect();
    setSpotlightDir(dir);
    setSpotlightIndex((prev) => (prev + dir + hitProducts.length) % hitProducts.length);
  };

  const getQtyInCart = (productId: number) =>
    cart.items.find((i) => i.product_id === productId)?.quantity || 0;

  const openProductDetail = (p: Product) => {
    hapticSelect();
    const v = getProductVariants(p);
    setSelectedVariant(v.options[0]);
    onSelectProduct(p);
  };

  const openCartDrawer = () => {
    hapticImpact("light");
    setCartOpen(true);
    setCreatedOrder(null);
    setOrderError("");
    getTelegramWebApp()?.enableClosingConfirmation?.();
  };

  const closeCartDrawer = () => {
    setCartOpen(false);
    getTelegramWebApp()?.disableClosingConfirmation?.();
  };

  const shareProduct = (p: Product) => {
    hapticImpact("light");
    const botUsername = process.env.NEXT_PUBLIC_BOT_USERNAME || "OnaGo_bot";
    const url = `https://t.me/share/url?url=${encodeURIComponent(
      `https://t.me/${botUsername}`
    )}&text=${encodeURIComponent(
      `🌷 ${p.title} — ${formatUZS(p.price_uzs)}\nOnaGo do‘konida ko‘ring!`
    )}`;
    openExternalUrl(url);
  };

  // Live Checkout Breakdown Calculation (mirrors backend + Qor Parcha coupon)
  const promoDiscount =
    promoCode.trim().toUpperCase() === "ONA10" ? Math.floor(cart.subtotal_uzs * 0.1) : 0;
  const couponEligible =
    selectedCoupon &&
    isCouponActive(selectedCoupon) &&
    cart.subtotal_uzs >= selectedCoupon.minOrderUzs;
  const couponDiscount = couponEligible
    ? Math.min(selectedCoupon.discountUzs, cart.subtotal_uzs)
    : 0;
  const bonusDiscount =
    useBonus && user && user.bonus_points > 0
      ? Math.min(user.bonus_points, Math.floor(cart.subtotal_uzs * 0.2))
      : 0;
  const totalDiscount = promoDiscount + couponDiscount + bonusDiscount;
  const liveDeliveryFee =
    deliveryZone === "pickup"
      ? 0
      : deliveryZone === "region"
      ? 35000
      : cart.subtotal_uzs >= cart.free_delivery_threshold_uzs
      ? 0
      : 20000;
  const liveGrandTotal = Math.max(0, cart.subtotal_uzs - totalDiscount + liveDeliveryFee);
  const remainingForFree = Math.max(0, cart.free_delivery_threshold_uzs - cart.subtotal_uzs);
  const projectedSnowflakes = calculateEarnedSnowflakes(cart.subtotal_uzs, wallet.lifetimeEarned);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError("");
    if (!customerName.trim() || customerName.trim().length < 2) {
      setOrderError("Iltimos, ismingizni kiriting.");
      hapticNotify("error");
      return;
    }
    if (!customerPhone.trim() || customerPhone.trim().length < 9) {
      setOrderError("Iltimos, to‘g‘ri telefon raqamini kiriting.");
      hapticNotify("error");
      return;
    }
    if (deliveryZone !== "pickup" && (!deliveryAddress.trim() || deliveryAddress.trim().length < 5)) {
      setOrderError("Iltimos, manzilni kiriting yoki xaritadan aniq nuqtani belgilang.");
      hapticNotify("error");
      return;
    }

    setSubmitting(true);
    try {
      const subtotalBefore = cart.subtotal_uzs;
      const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const order = await apiRequest<Order>("/api/shop/orders", {
        method: "POST",
        idempotencyKey,
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          delivery_zone: deliveryZone,
          delivery_address:
            deliveryZone === "pickup" ? "Do'kondan olib ketish (Toshkent)" : deliveryAddress.trim(),
          payment_method: paymentMethod,
          promo_code: promoCode || (couponEligible && selectedCoupon ? selectedCoupon.code : null),
          use_bonus: useBonus,
          note: [
            selectedVariant ? `Variant: ${selectedVariant}` : null,
            couponEligible && selectedCoupon
              ? `Qor kuponi: ${selectedCoupon.code} (-${selectedCoupon.discountUzs} so'm)`
              : null,
          ]
            .filter(Boolean)
            .join(" | ") || null,
        }),
      });
      if (couponEligible && selectedCoupon) {
        markCouponUsed(selectedCoupon.id);
        setSelectedCoupon(null);
      }
      const { earned, wallet: updatedWallet } = awardSnowflakesForOrder(
        order.order_number,
        subtotalBefore
      );
      setWallet(updatedWallet);
      setLastEarnedSnow(earned);
      hapticNotify("success");
      setCreatedOrder(order);
      onOrderCreated(order);
    } catch (err) {
      hapticNotify("error");
      setOrderError(err instanceof Error ? err.message : "Buyurtmada xatolik");
    } finally {
      setSubmitting(false);
    }
  };

  const crossSellProducts = useMemo(() => {
    if (!selectedProduct) return [];
    return products.filter((p) => p.id !== selectedProduct.id).slice(0, 3);
  }, [products, selectedProduct]);

  return (
    <div className={`space-y-4 px-4 pt-3 ${cart.items_count > 0 ? "pb-16" : "pb-2"}`}>
      {/* LAYER 1: Crisp Single-Line Flagship Store Header (Zero text wrapping!) */}
      <header className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[20px] font-extrabold tracking-tight leading-none whitespace-nowrap">
            Onalar Do‘koni
          </h1>
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setMapOpen(true);
            }}
            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--app-muted)] active:opacity-75 transition max-w-full"
          >
            <MapPin className="w-3 h-3 shrink-0 text-[var(--app-primary)]" />
            <span className="truncate">
              {pickedCoords
                ? deliveryAddress.split("(")[0].trim()
                : `Toshkent • ${products.length} ta mahsulot`}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setSnowflakeOpen(true);
            }}
            aria-label="Qor parcha balansi"
            className="inline-flex h-9 items-center gap-1 rounded-full card-surface px-2.5 text-xs font-extrabold text-[var(--app-primary)] active:scale-90 transition"
          >
            <Snowflake className="w-3.5 h-3.5" />
            <span>{wallet.balance}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setFavoritesOnly((f) => !f);
            }}
            aria-label="Sevimlilar"
            className={`relative flex h-9 w-9 items-center justify-center rounded-full transition active:scale-90 ${
              favoritesOnly
                ? "bg-[var(--app-primary)] text-white shadow-md"
                : "card-surface text-[var(--app-primary)]"
            }`}
          >
            <Heart className={`w-4 h-4 ${favoritesOnly ? "fill-white" : ""}`} />
            {favCount > 0 && !favoritesOnly && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[9px] font-extrabold text-white">
                {favCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={openCartDrawer}
            aria-label="Savatcha"
            className="relative flex h-9 w-9 items-center justify-center rounded-full ink-button active:scale-90 transition"
          >
            <ShoppingCart className="w-4 h-4" />
            {cart.items_count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[9px] font-extrabold text-white ring-2 ring-[var(--app-bg)]">
                {cart.items_count}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* LAYER 2: Unified Seamless Search + Filter Capsule */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 rounded-[22px] card-surface p-1.5 pl-3.5">
          <Search className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
          <input
            type="text"
            value={search}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Mahsulot qidirish..."
            className="flex-1 min-w-0 bg-transparent px-1.5 text-xs outline-none placeholder:text-[var(--app-muted)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full soft-surface text-[var(--app-muted)]"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <div className="h-5 w-px bg-[var(--app-border-subtle)] mx-0.5" />
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setFilterOpen(true);
            }}
            aria-label="Filtrlar"
            className={`relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[16px] px-3 text-[11px] font-extrabold transition active:scale-95 ${
              activeFiltersCount > 0
                ? "bg-[var(--app-primary)] text-white"
                : "soft-surface text-[var(--app-text)]"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filtr</span>
            {activeFiltersCount > 0 && (
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-white text-[9px] font-extrabold text-[#1f161a] px-1">
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {/* Smart Quick-Search Suggestions */}
        {(searchFocused || !search) && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[10px] font-bold text-[var(--app-muted)] shrink-0">Tez:</span>
            {QUICK_SEARCH_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setSearch(tag);
                }}
                className="shrink-0 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-text)] active:scale-95 transition"
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3D SWIPEABLE STACK SPOTLIGHT (Swipe sideways: new glides in, old tucks underneath!) */}
      {!search && !activeCategory && activeFiltersCount === 0 && spotlightProduct && (
        <section className="relative pb-2.5 select-none touch-pan-y">
          {/* Peeking tucked card layer underneath for true 3D deck depth */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-3 bottom-0 top-3 rounded-[30px] bg-gradient-to-br from-[#d45b84]/45 to-[#9e355a]/45 backdrop-blur-md border border-white/15"
          />

          <div className="relative overflow-hidden rounded-[32px]">
            <AnimatePresence mode="popLayout" initial={false} custom={spotlightDir}>
              <motion.div
                key={spotlightProduct.id}
                custom={spotlightDir}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.35}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -45 || info.velocity.x < -300) {
                    stepSpotlight(1);
                  } else if (info.offset.x > 45 || info.velocity.x > 300) {
                    stepSpotlight(-1);
                  }
                }}
                variants={{
                  enter: (dir: number) => ({
                    x: dir > 0 ? 110 : -110,
                    y: -6,
                    scale: 0.96,
                    opacity: 0,
                    rotateY: dir > 0 ? 12 : -12,
                  }),
                  center: {
                    x: 0,
                    y: 0,
                    scale: 1,
                    opacity: 1,
                    rotateY: 0,
                    zIndex: 2,
                  },
                  exit: (dir: number) => ({
                    x: dir > 0 ? -36 : 36,
                    y: 28,
                    scale: 0.86,
                    opacity: 0,
                    rotateY: dir > 0 ? -10 : 10,
                    zIndex: 1,
                  }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: "spring", stiffness: 320, damping: 28 }}
                className="relative overflow-hidden rounded-[32px] blossom-hero specular-rim p-4 text-white cursor-grab active:cursor-grabbing"
              >
                <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/25 blur-2xl" />
                <div className="pointer-events-none absolute -left-10 bottom-0 h-32 w-32 rounded-full bg-pink-200/30 blur-2xl" />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md">
                        <Sparkles className="w-3 h-3" /> 3D Vitrina • Xit
                      </span>
                    </div>
                    <h2 className="text-[15px] font-extrabold leading-snug line-clamp-2">
                      {spotlightProduct.title}
                    </h2>
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-base font-extrabold whitespace-nowrap">
                        {formatUZS(spotlightProduct.price_uzs)}
                      </span>
                      {spotlightProduct.old_price_uzs && (
                        <span className="text-[11px] text-white/70 line-through whitespace-nowrap">
                          {formatUZS(spotlightProduct.old_price_uzs)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => openProductDetail(spotlightProduct)}
                        className="pill-pearl inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold active:scale-95 transition"
                      >
                        Ko‘rish <ArrowRight className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => stepSpotlight(1)}
                        className="rounded-full bg-white/18 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-md active:scale-95 transition"
                      >
                        Keyingi ↻
                      </button>
                    </div>
                  </div>

                  {/* 3D Floating Perspective Product Stage */}
                  <div className="shop-3d-stage shrink-0">
                    <div
                      onClick={() => openProductDetail(spotlightProduct)}
                      className="shop-3d-card relative h-32 w-32 cursor-pointer rounded-[24px] p-1 bg-white/25 backdrop-blur-md shadow-[0_22px_36px_-10px_rgba(31,22,26,0.5)] border border-white/40"
                    >
                      <img
                        src={spotlightProduct.image_url}
                        alt={spotlightProduct.title}
                        draggable={false}
                        className="h-full w-full rounded-[20px] object-cover pointer-events-none"
                      />
                      {spotlightProduct.discount_percent > 0 && (
                        <span className="absolute -right-2 -top-2 rounded-full bg-[#1f161a] px-2 py-0.5 text-[10px] font-extrabold text-white shadow-lg">
                          -{spotlightProduct.discount_percent}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Swipe Indicator + Dots */}
                <div className="relative mt-3 flex items-center justify-between">
                  <span className="text-[9px] font-semibold text-white/70">← Yonboshga suring →</span>
                  <div className="flex items-center gap-1.5">
                    {hitProducts.map((hp, idx) => (
                      <button
                        key={hp.id}
                        type="button"
                        aria-label={`Vitrina ${idx + 1}`}
                        onClick={() => {
                          hapticSelect();
                          setSpotlightDir(idx >= spotlightIndex ? 1 : -1);
                          setSpotlightIndex(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all ${
                          spotlightIndex % hitProducts.length === idx
                            ? "w-5 bg-white"
                            : "w-1.5 bg-white/40"
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* Horizontal Category Chips */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => {
            hapticSelect();
            setActiveCategory(null);
          }}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            activeCategory === null
              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
              : "card-surface text-[var(--app-muted)]"
          }`}
        >
          Barchasi
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              hapticSelect();
              setActiveCategory(cat.id);
            }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              activeCategory === cat.id
                ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                : "card-surface text-[var(--app-muted)]"
            }`}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
      </div>

      {/* Active Filter Summary Chips + Live Result Count */}
      {(activeFiltersCount > 0 || search) && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-[var(--app-muted)]">Topildi: {filtered.length} ta</span>
          {priceBand !== "all" && (
            <button
              type="button"
              onClick={() => setPriceBand("all")}
              className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-0.5 font-bold text-[var(--app-primary)]"
            >
              Narx ×
            </button>
          )}
          {ageSegmentFilter !== "all" && (
            <button
              type="button"
              onClick={() => setAgeSegmentFilter("all")}
              className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-0.5 font-bold text-[var(--app-primary)]"
            >
              Yosh ×
            </button>
          )}
          {discountOnly && (
            <button
              type="button"
              onClick={() => setDiscountOnly(false)}
              className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-0.5 font-bold text-[var(--app-primary)]"
            >
              Chegirma ×
            </button>
          )}
          <button
            type="button"
            onClick={resetAllFilters}
            className="ml-auto inline-flex items-center gap-1 text-[10px] font-bold text-[var(--app-muted)]"
          >
            <RotateCcw className="w-3 h-3" /> Tozalash
          </button>
        </div>
      )}

      {/* Main Product Grid (Winter Frosted Cards) */}
      {filtered.length === 0 ? (
        <div className="card-surface rounded-[28px] p-8 text-center space-y-2">
          <div className="text-3xl">{favoritesOnly ? "🤍" : "🔍"}</div>
          <div className="text-sm font-extrabold">
            {favoritesOnly ? "Sevimlilar ro‘yxati bo‘sh" : "Mahsulot topilmadi"}
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            {favoritesOnly
              ? "Yoqqan mahsulotlardagi yurakcha tugmasini bosing"
              : "Boshqa kalit so‘z yoki kategoriyani tanlab ko‘ring"}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setActiveCategory(null);
              setFavoritesOnly(false);
            }}
            className="mt-2 rounded-full ink-button px-4 py-2 text-xs font-bold"
          >
            Barcha mahsulotlarni ko‘rish
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filtered.map((product) => {
            const qty = getQtyInCart(product.id);
            const savings =
              product.old_price_uzs && product.old_price_uzs > product.price_uzs
                ? product.old_price_uzs - product.price_uzs
                : 0;

            return (
              <div
                key={product.id}
                className="card-surface winter-card-frost overflow-hidden rounded-[26px] flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <img
                    src={product.image_url}
                    alt={product.title}
                    onClick={() => openProductDetail(product)}
                    className="h-full w-full object-cover cursor-pointer transition duration-300 hover:scale-105"
                  />
                  {/* Soft Frost Vignette at Top of Image */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-white/35 to-transparent"
                  />
                  {product.discount_percent > 0 && (
                    <span className="newyear-pill absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                      ❄️ -{product.discount_percent}%
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label="Sevimli"
                    onClick={() => {
                      hapticImpact("light");
                      onToggleFavorite(product.id);
                    }}
                    className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/88 text-[var(--app-primary)] shadow-sm backdrop-blur-md"
                  >
                    <Heart className={`w-3.5 h-3.5 ${product.is_favorite ? "fill-current" : ""}`} />
                  </button>
                  {product.stock <= 12 && (
                    <span className="absolute bottom-2 left-2 rounded-full bg-amber-500/90 px-2 py-0.5 text-[9px] font-extrabold text-white">
                      Kam qoldi: {product.stock} ta
                    </span>
                  )}
                </div>

                <div className="p-3 flex flex-col flex-1 justify-between">
                  <div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--app-muted)]">
                      <span className="inline-flex items-center gap-0.5 font-bold">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                        {product.rating} ({product.reviews_count})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openProductDetail(product)}
                      className="mt-1 text-left text-xs font-extrabold leading-snug line-clamp-2"
                    >
                      {product.title}
                    </button>
                  </div>

                  <div className="mt-2.5">
                    <div className="text-xs font-extrabold text-[var(--app-text)]">
                      {formatUZS(product.price_uzs)}
                    </div>
                    {savings > 0 && (
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] text-[var(--app-muted)] line-through">
                          {formatUZS(product.old_price_uzs!)}
                        </span>
                        <span className="text-[9px] font-bold text-[var(--app-sage)]">
                          -{Math.round(savings / 1000)}k
                        </span>
                      </div>
                    )}

                    {qty > 0 ? (
                      <div className="mt-2.5 flex items-center justify-between rounded-full soft-surface p-1">
                        <button
                          type="button"
                          onClick={() => {
                            hapticImpact("light");
                            onUpdateCart(product.id, qty - 1);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-full card-surface"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-extrabold">{qty}</span>
                        <button
                          type="button"
                          onClick={() => {
                            hapticImpact("light");
                            onUpdateCart(product.id, qty + 1);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--app-primary)] text-white"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          hapticImpact("medium");
                          onUpdateCart(product.id, 1);
                        }}
                        className="mt-2.5 w-full rounded-full ink-button py-2 text-xs font-bold active:scale-[0.97] transition"
                      >
                        Savatchaga
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* PREMIUM SHOP FOOTER (CATALOG END + GUARANTEES + QUICK ACTIONS) */}
      <footer className="pt-2 space-y-3">
        <div className="card-surface winter-card-frost rounded-[28px] p-4 space-y-3.5">
          {/* End of catalog indicator + Back to top */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
                <Sparkles className="w-3 h-3" />
                <span>OnaGo Do‘koni</span>
              </div>
              <div className="text-xs font-extrabold mt-0.5">
                {filtered.length > 0
                  ? `Barcha ${filtered.length} ta mahsulot ko‘rsatildi`
                  : "Katalog bo‘yicha natijalar"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                hapticImpact("light");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              aria-label="Yuqoriga qaytish"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full soft-surface text-[var(--app-ink)] active:scale-90 transition"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Compact E-Commerce Guarantee Pillars */}
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl soft-surface p-2.5 space-y-1">
              <Truck className="w-4 h-4 mx-auto text-[var(--app-primary)]" />
              <div className="text-[10px] font-extrabold leading-tight">5–7 kunda</div>
              <div className="text-[9px] text-[var(--app-muted)]">Yetkazib berish</div>
            </div>
            <div className="rounded-2xl soft-surface p-2.5 space-y-1">
              <ShieldCheck className="w-4 h-4 mx-auto text-[var(--app-sage)]" />
              <div className="text-[10px] font-extrabold leading-tight">Sifat kafolati</div>
              <div className="text-[9px] text-[var(--app-muted)]">Tekshirilgan tovar</div>
            </div>
            <div className="rounded-2xl soft-surface p-2.5 space-y-1">
              <CreditCard className="w-4 h-4 mx-auto text-amber-400" />
              <div className="text-[10px] font-extrabold leading-tight">Qulay to‘lov</div>
              <div className="text-[9px] text-[var(--app-muted)]">Click • Payme</div>
            </div>
          </div>

          {/* Dual Action Pills */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setSnowflakeOpen(true);
              }}
              className="flex items-center justify-center gap-1.5 rounded-full blossom-hero specular-rim py-2.5 text-[11px] font-extrabold text-white active:scale-95 transition"
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>Qor sovg‘alari ({wallet.balance})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                openExternalUrl(sellerTgUrl);
              }}
              className="flex items-center justify-center gap-1.5 rounded-full soft-surface py-2.5 text-[11px] font-extrabold text-[var(--app-ink)] active:scale-95 transition"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[var(--app-primary)]" />
              <span>Telegram profil</span>
            </button>
          </div>

          {/* Subtle Copyright Line */}
          <div className="border-t border-[var(--app-border-subtle)] pt-2.5 text-center text-[10px] text-[var(--app-muted)]">
            OnaGo • O‘zbekiston onalari uchun ishonchli tanlov
          </div>
        </div>
      </footer>

      {/* FLOATING CHECKOUT BAR (always reachable while scrolling!) */}
      <AnimatePresence>
        {cart.items_count > 0 && !cartOpen && !selectedProduct && (
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            className="fixed left-4 right-4 z-30 mx-auto max-w-md"
            style={{ bottom: "calc(var(--tg-safe-area-inset-bottom, 0px) + 84px)" }}
          >
            <button
              type="button"
              onClick={openCartDrawer}
              className="w-full flex items-center justify-between rounded-full blossom-hero specular-rim px-4 py-3 text-white shadow-2xl active:scale-[0.98] transition"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/22 text-xs font-extrabold">
                  {cart.items_count}
                </span>
                <div className="text-left">
                  <div className="text-xs font-extrabold leading-none">
                    {formatUZS(cart.subtotal_uzs)}
                  </div>
                  <div className="text-[10px] text-white/85 mt-0.5">
                    {remainingForFree > 0
                      ? `Bepul yetkazishga yana ${formatUZS(remainingForFree)}`
                      : "✓ Bepul yetkazib berish faol"}
                  </div>
                </div>
              </div>
              <span className="pill-pearl inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-extrabold">
                Rasmiylashtirish <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLAGSHIP PRODUCT DETAIL PAGE (PDP) */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#171015]/65 backdrop-blur-md">
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar space-y-4"
          >
            {/* PDP Top Bar */}
            <div className="flex items-center justify-between">
              <span className="rounded-full soft-surface px-3 py-1 text-[11px] font-bold text-[var(--app-primary)]">
                {selectedProduct.category_name}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => shareProduct(selectedProduct)}
                  aria-label="Ulashish"
                  className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-text)]"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact("light");
                    onToggleFavorite(selectedProduct.id);
                  }}
                  aria-label="Sevimli"
                  className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-primary)]"
                >
                  <Heart
                    className={`w-4 h-4 ${selectedProduct.is_favorite ? "fill-current" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectProduct(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              role="button"
              tabIndex={0}
              onClick={() => {
                hapticSelect();
                setZoomedImage({ url: selectedProduct.image_url, title: selectedProduct.title });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setZoomedImage({ url: selectedProduct.image_url, title: selectedProduct.title });
                }
              }}
              className="relative overflow-hidden rounded-[24px] cursor-zoom-in active:scale-[0.99] transition"
            >
              <img
                src={selectedProduct.image_url}
                alt={selectedProduct.title}
                className="aspect-[16/10] w-full object-cover"
              />
              <span className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                <ZoomIn className="w-3 h-3" /> Kattalashtirish
              </span>
              {/* Festive Winter Snowfall inside Product Detail Image */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-t from-[#1f161a]/45 via-transparent to-white/15"
              >
                {[
                  { left: "10%", dur: "4.6s", delay: "0s" },
                  { left: "24%", dur: "5.8s", delay: "-1.5s" },
                  { left: "39%", dur: "4.2s", delay: "-2.8s" },
                  { left: "54%", dur: "6.1s", delay: "-0.7s" },
                  { left: "68%", dur: "4.9s", delay: "-3.2s" },
                  { left: "82%", dur: "5.4s", delay: "-1.9s" },
                  { left: "91%", dur: "4.5s", delay: "-2.4s" },
                ].map((sf, idx) => (
                  <span
                    key={idx}
                    className="pdp-snow-flake"
                    style={{
                      left: sf.left,
                      animationDuration: sf.dur,
                      animationDelay: sf.delay,
                    }}
                  >
                    ❄
                  </span>
                ))}
              </div>
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between">
                <span className="newyear-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] font-extrabold text-white shadow-md">
                  🎄 Yangi yil sovg‘a o‘rami bepul
                </span>
                <span className="rounded-full bg-[#1f161a]/75 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md">
                  +❄️ Qor parcha
                </span>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2 text-xs text-[var(--app-muted)]">
                <span className="inline-flex items-center gap-1 font-bold text-[var(--app-text)]">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  {selectedProduct.rating}
                </span>
                <span>• {selectedProduct.reviews_count} ta sharh</span>
                <span className="ml-auto text-[11px] font-bold text-[var(--app-sage)]">
                  Omborda: {selectedProduct.stock} dona
                </span>
              </div>

              <h2 className="mt-1.5 text-lg font-extrabold leading-snug">{selectedProduct.title}</h2>

              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-[var(--app-primary)]">
                  {formatUZS(selectedProduct.price_uzs)}
                </span>
                {selectedProduct.old_price_uzs && (
                  <span className="text-xs text-[var(--app-muted)] line-through">
                    {formatUZS(selectedProduct.old_price_uzs)}
                  </span>
                )}
              </div>
            </div>

            {/* Variant Chips */}
            {(() => {
              const v = getProductVariants(selectedProduct);
              return (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                    {v.label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {v.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          hapticSelect();
                          setSelectedVariant(opt);
                        }}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                          selectedVariant === opt
                            ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                            : "soft-surface text-[var(--app-text)]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            <p className="text-xs leading-relaxed text-[var(--app-muted)]">
              {selectedProduct.description}
            </p>

            {/* Delivery info (5-7 days, no return block) */}
            <div className="rounded-[22px] soft-surface p-3.5 text-xs">
              <div className="flex items-center gap-2 font-semibold">
                <Truck className="w-4 h-4 text-[var(--app-primary)] shrink-0" />
                <span>Yetkazib berish: 5–7 kun ichida</span>
              </div>
            </div>

            {/* Verified Mother Reviews */}
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                Onalar sharhlari
              </h3>
              {getMockMotherReviews(selectedProduct).map((rev) => (
                <div key={rev.name} className="rounded-[20px] soft-surface p-3 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 font-extrabold">
                      {rev.name} <BadgeCheck className="w-3.5 h-3.5 text-[var(--app-sage)]" />
                    </span>
                    <span className="text-[10px] text-[var(--app-muted)]">{rev.date}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[var(--app-muted)]">{rev.text}</p>
                </div>
              ))}
            </div>

            {/* Cross-Sell ("Birga olinadi") */}
            {crossSellProducts.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                  Ko‘pincha birga olinadi
                </h3>
                <div className="flex gap-2 overflow-x-auto no-scrollbar">
                  {crossSellProducts.map((cp) => (
                    <div
                      key={cp.id}
                      className="soft-surface shrink-0 w-40 rounded-2xl p-2 flex items-center gap-2"
                    >
                      <img
                        src={cp.image_url}
                        alt={cp.title}
                        onClick={() => openProductDetail(cp)}
                        className="h-11 w-11 rounded-xl object-cover cursor-pointer"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold line-clamp-1">{cp.title}</div>
                        <div className="text-[10px] font-extrabold text-[var(--app-primary)]">
                          {formatUZS(cp.price_uzs)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          hapticImpact("medium");
                          onUpdateCart(cp.id, getQtyInCart(cp.id) + 1);
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full ink-button"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PDP Action Bar */}
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  hapticImpact("medium");
                  onUpdateCart(selectedProduct.id, getQtyInCart(selectedProduct.id) + 1);
                  onSelectProduct(null);
                  openCartDrawer();
                }}
                className="flex-1 rounded-full bg-[var(--app-primary)] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 active:scale-[0.98] transition"
              >
                Savatchaga qo‘shish • {formatUZS(selectedProduct.price_uzs)}
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  openExternalUrl(sellerTgUrl);
                }}
                aria-label="Sotuvchi Telegram profili"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full soft-surface text-[var(--app-primary)] active:scale-90 transition"
              >
                <PhoneCall className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* FULL-SCREEN IMAGE LIGHTBOX ZOOM MODAL */}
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
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md active:scale-90 transition"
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
              className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <div className="mt-3 text-center text-xs font-extrabold text-white/90 px-4">
              {zoomedImage.title}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PROFESSIONAL FILTER BOTTOM SHEET */}
      {filterOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#171015]/65 backdrop-blur-md">
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[88vh] overflow-y-auto no-scrollbar space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Aqlli filtrlar</h2>
                <p className="text-[11px] text-[var(--app-muted)]">
                  Mos mahsulotlarni 1 soniyada toping
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sort */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                Saralash
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["popular", "🔥 Eng ommabop"],
                    ["discount", "🏷️ Katta chegirma"],
                    ["price_asc", "⬇️ Arzonroq"],
                    ["price_desc", "⬆️ Qimmatroq"],
                  ] as [SortKey, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setSortBy(k);
                    }}
                    className={`rounded-2xl py-2.5 px-3 text-xs font-bold text-left transition ${
                      sortBy === k
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                        : "soft-surface text-[var(--app-text)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                Narx oralig‘i
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ["all", "Barcha narxlar"],
                    ["under150", "150 000 so‘mgacha"],
                    ["150to250", "150k – 250k so‘m"],
                    ["over250", "250 000 so‘mdan yuqori"],
                  ] as [PriceBand, string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setPriceBand(k);
                    }}
                    className={`rounded-2xl py-2.5 px-3 text-xs font-bold text-left transition ${
                      priceBand === k
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                        : "soft-surface text-[var(--app-text)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Age / Segment Filter */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                Yosh va segment
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AGE_FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setAgeSegmentFilter(opt.id);
                    }}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                      ageSegmentFilter === opt.id
                        ? "bg-[var(--app-primary)] text-white"
                        : "soft-surface text-[var(--app-text)]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Toggles */}
            <div className="space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                Qo‘shimcha shartlar
              </div>
              {[
                { label: "🏷️ Faqat chegirmadagi mahsulotlar", val: discountOnly, set: setDiscountOnly },
                { label: "⭐ Yuqori reyting (4.9+)", val: highRatingOnly, set: setHighRatingOnly },
                { label: "❤️ Faqat sevimlilarim", val: favoritesOnly, set: setFavoritesOnly },
              ].map((t) => (
                <label
                  key={t.label}
                  className="flex items-center justify-between rounded-2xl soft-surface px-3.5 py-2.5 text-xs font-bold cursor-pointer"
                >
                  <span>{t.label}</span>
                  <input
                    type="checkbox"
                    checked={t.val}
                    onChange={() => {
                      hapticSelect();
                      t.set(!t.val);
                    }}
                    className="h-4 w-4 accent-[var(--app-primary)]"
                  />
                </label>
              ))}
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={resetAllFilters}
                className="rounded-full soft-surface px-4 py-3 text-xs font-extrabold text-[var(--app-muted)]"
              >
                Tozalash
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticImpact("light");
                  setFilterOpen(false);
                }}
                className="flex-1 rounded-full bg-[var(--app-primary)] py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25"
              >
                Ko‘rsatish ({filtered.length} ta)
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* CART & LIVE CHECKOUT DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#171015]/65 backdrop-blur-md">
          <div className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold">Savatcha va buyurtma</h2>
              <button
                type="button"
                onClick={closeCartDrawer}
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdOrder ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-14 h-14 text-[var(--app-sage)] mx-auto" />
                <h3 className="text-lg font-extrabold">Buyurtmangiz qabul qilindi!</h3>
                <p className="text-xs text-[var(--app-muted)]">
                  Buyurtma raqami:{" "}
                  <strong className="text-[var(--app-text)]">#{createdOrder.order_number}</strong>
                  <br />
                  Jami summa: <strong>{formatUZS(createdOrder.total_uzs)}</strong>
                </p>
                {lastEarnedSnow > 0 && (
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-primary)]/15 px-4 py-2 text-xs font-extrabold text-[var(--app-primary)]">
                    <Snowflake className="w-4 h-4" /> +{lastEarnedSnow} Qor parcha qo‘shildi!
                  </div>
                )}
                <p className="text-xs text-[var(--app-muted)]">
                  Operatorimiz tez orada bog‘lanadi. Holatni Profil bo‘limidan kuzatishingiz mumkin.
                </p>
                <button
                  type="button"
                  onClick={closeCartDrawer}
                  className="mt-2 w-full rounded-full ink-button py-3 text-sm font-extrabold"
                >
                  Ajoyib, yopish
                </button>
              </div>
            ) : cart.items.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--app-muted)]">
                Savatchangiz hozircha bo‘sh 🛍️
              </div>
            ) : (
              <form noValidate onSubmit={handleCheckout} className="space-y-4">
                {remainingForFree > 0 ? (
                  <div className="rounded-2xl soft-surface px-3.5 py-2.5 text-[11px] text-[var(--app-primary)] font-bold">
                    Toshkent bo‘ylab bepul yetkazish uchun yana {formatUZS(remainingForFree)} qo‘shing
                  </div>
                ) : (
                  <div className="rounded-2xl bg-emerald-500/12 px-3.5 py-2.5 text-[11px] text-[var(--app-sage)] font-bold">
                    ✓ Toshkent bo‘ylab bepul yetkazib berish faollashdi!
                  </div>
                )}

                <div className="space-y-2.5">
                  {cart.items.map((item) => (
                    <div
                      key={item.product_id}
                      className="flex items-center gap-3 rounded-[22px] soft-surface p-2.5"
                    >
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="h-14 w-14 rounded-2xl object-cover"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-extrabold line-clamp-1">{item.title}</div>
                        <div className="text-xs font-extrabold text-[var(--app-primary)] mt-0.5">
                          {formatUZS(item.line_total_uzs)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateCart(item.product_id, item.quantity - 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full card-surface"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-extrabold w-5 text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateCart(item.product_id, item.quantity + 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--app-primary)] text-white"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Delivery & Contact */}
                <div className="space-y-2.5 pt-2 border-t border-[var(--app-border-subtle)]">
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ismingiz"
                    className="w-full rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
                  />
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
                  />

                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { id: "tashkent", label: "Toshkent" },
                      { id: "region", label: "Viloyat" },
                      { id: "pickup", label: "Olib ketish" },
                    ].map((z) => (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => {
                          hapticSelect();
                          setDeliveryZone(z.id as "tashkent" | "region" | "pickup");
                        }}
                        className={`rounded-xl py-2 px-2 text-[11px] font-bold transition ${
                          deliveryZone === z.id
                            ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                            : "soft-surface text-[var(--app-muted)]"
                        }`}
                      >
                        {z.label}
                      </button>
                    ))}
                  </div>

                  {deliveryZone !== "pickup" && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => {
                          hapticImpact("light");
                          setMapOpen(true);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)]/15 py-2.5 px-3.5 text-xs font-extrabold text-[var(--app-primary)] active:scale-[0.98] transition"
                      >
                        <MapPin className="w-4 h-4" />
                        {pickedCoords
                          ? "📍 Nuqta belgilandi (xaritada o‘zgartirish)"
                          : "Xaritadan aniq nuqtani belgilash / GPS"}
                      </button>
                      <input
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Aniq yetkazib berish manzili (yoki xaritadan tanlang)"
                        className="w-full rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
                      />
                    </div>
                  )}

                  {/* Custom Glass Payment Tiles */}
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
                      To‘lov usuli
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "cash", label: "💵 Naqd to‘lov" },
                        { id: "card_transfer", label: "💳 Karta o‘tkazma" },
                        { id: "click", label: "⚡ Click" },
                        { id: "payme", label: "💠 Payme" },
                        { id: "telegram_stars", label: "⭐ Telegram Stars" },
                      ].map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setPaymentMethod(pm.id);
                          }}
                          className={`rounded-xl py-2 px-2.5 text-[11px] font-bold text-left transition ${
                            paymentMethod === pm.id
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                              : "soft-surface text-[var(--app-text)]"
                          }`}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Promo Code + 1-Tap Apply */}
                  <div className="flex gap-2">
                    <input
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promokod (ONA10)"
                      className="flex-1 rounded-2xl soft-surface px-3.5 py-2 text-xs outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        hapticNotify("success");
                        setPromoCode("ONA10");
                      }}
                      className="shrink-0 inline-flex items-center gap-1 rounded-2xl bg-[var(--app-primary)]/15 px-3 py-2 text-[11px] font-extrabold text-[var(--app-primary)]"
                    >
                      <Tag className="w-3 h-3" /> ONA10
                    </button>
                  </div>

                  {/* Active Qor Parcha Discount Coupons (with min-order threshold check) */}
                  {wallet.coupons.filter(isCouponActive).length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
                        ❄️ Qor parcha chegirma kuponlaringiz
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {wallet.coupons
                          .filter(isCouponActive)
                          .map((cpn) => {
                            const active = selectedCoupon?.id === cpn.id;
                            const eligible = cart.subtotal_uzs >= cpn.minOrderUzs;
                            return (
                              <button
                                key={cpn.id}
                                type="button"
                                disabled={!eligible}
                                onClick={() => {
                                  hapticSelect();
                                  setSelectedCoupon(active ? null : cpn);
                                }}
                                className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                                  active
                                    ? "bg-[var(--app-primary)] text-white"
                                    : eligible
                                    ? "soft-surface text-[var(--app-primary)]"
                                    : "soft-surface text-[var(--app-muted)] opacity-50"
                                }`}
                              >
                                ❄️ {cpn.title} {!eligible ? `(min ${Math.round(cpn.minOrderUzs / 1000)}k)` : ""}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  {user && user.bonus_points > 0 && (
                    <label className="flex items-center justify-between rounded-2xl soft-surface px-3.5 py-2.5 text-xs font-bold cursor-pointer">
                      <span>Bonus ballarni ishlatish ({formatUZS(user.bonus_points)})</span>
                      <input
                        type="checkbox"
                        checked={useBonus}
                        onChange={(e) => setUseBonus(e.target.checked)}
                        className="h-4 w-4 accent-[var(--app-primary)]"
                      />
                    </label>
                  )}
                </div>

                {/* LIVE ORDER RECEIPT BREAKDOWN */}
                <div className="rounded-[22px] soft-surface p-3.5 space-y-1.5 text-xs">
                  <div className="flex justify-between text-[var(--app-muted)]">
                    <span>Mahsulotlar ({cart.items_count} ta)</span>
                    <span>{formatUZS(cart.subtotal_uzs)}</span>
                  </div>
                  {promoDiscount > 0 && (
                    <div className="flex justify-between text-[var(--app-sage)] font-bold">
                      <span>Promokod (ONA10 -10%)</span>
                      <span>-{formatUZS(promoDiscount)}</span>
                    </div>
                  )}
                  {couponDiscount > 0 && (
                    <div className="flex justify-between text-[var(--app-sage)] font-bold">
                      <span>❄️ Qor parcha kuponi</span>
                      <span>-{formatUZS(couponDiscount)}</span>
                    </div>
                  )}
                  {bonusDiscount > 0 && (
                    <div className="flex justify-between text-[var(--app-sage)] font-bold">
                      <span>Bonus chegirma</span>
                      <span>-{formatUZS(bonusDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--app-muted)]">
                    <span>Yetkazib berish</span>
                    <span>{liveDeliveryFee === 0 ? "Bepul" : formatUZS(liveDeliveryFee)}</span>
                  </div>
                  <div className="flex justify-between text-[var(--app-primary)] font-bold">
                    <span>Sovg‘a (Qor parcha)</span>
                    <span>+{projectedSnowflakes} ❄️</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[var(--app-border-subtle)] text-sm font-extrabold">
                    <span>Yakuniy to‘lov:</span>
                    <span className="text-[var(--app-primary)]">{formatUZS(liveGrandTotal)}</span>
                  </div>
                </div>

                {orderError && (
                  <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-500 font-semibold">
                    {orderError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[var(--app-primary)] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/30 active:scale-[0.98] transition disabled:opacity-60"
                >
                  {submitting
                    ? "Yuborilmoqda..."
                    : `Buyurtmani tasdiqlash • ${formatUZS(liveGrandTotal)}`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
      {/* INTERACTIVE DRAGGABLE MAP & GPS LOCATION PICKER */}
      {mapOpen && (
        <LocationPicker
          initialLat={pickedCoords?.lat}
          initialLng={pickedCoords?.lng}
          onConfirm={({ address, lat, lng }) => {
            setDeliveryAddress(address);
            setPickedCoords({ lat, lng });
            setMapOpen(false);
          }}
          onClose={() => setMapOpen(false)}
        />
      )}

      {/* QOR PARCHA REWARDS & DISCOUNT EXCHANGE MODAL */}
      {snowflakeOpen && (
        <SnowflakeShopModal
          wallet={wallet}
          onWalletChange={setWallet}
          onClose={() => setSnowflakeOpen(false)}
        />
      )}
    </div>
  );
}
