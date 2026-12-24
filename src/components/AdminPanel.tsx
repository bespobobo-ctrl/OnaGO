"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Database,
  RefreshCw,
  Check,
  Ban,
  Package,
  Newspaper,
  Plus,
  Minus,
  BarChart3,
  Users,
  UserCheck,
  UserX,
  Eye,
  ShoppingBag,
  Trash2,
  ImagePlus,
  Search,
  ShieldCheck,
  AlertTriangle,
  LogOut,
  Pencil,
  Phone,
  Copy,
  Download,
  ChevronDown,
  ChevronUp,
  Snowflake,
  MessageSquare,
  Sparkles,
  Truck,
  CheckCircle2,
  Link2,
  ArrowRight,
  Clock,
  MapPin,
  CreditCard,
  Layers,
  Store,
  Boxes,
  TrendingUp,
  Star,
  Calculator,
  Wallet,
  Receipt,
  FileSpreadsheet,
  Coins,
} from "lucide-react";
import { AdminStats, AINews, BackupLog, Category, Order, Product } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { isFirebaseConfigured } from "@/lib/firebase";
import { getSellerTelegramUsername, saveSellerTelegramUsername } from "@/lib/storeSettings";
import {
  AccountingExpense,
  AccountingSettings,
  addAccountingExpense,
  downloadAccountingCsv,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  fetchAccountingExpenses,
  fetchAccountingSettings,
  loadLocalAccountingSettings,
  loadLocalExpenses,
  removeAccountingExpense,
  saveAccountingSettings,
  TAX_REGIMES,
} from "@/lib/accountingStore";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";
import {
  loadSnowflakeWallet,
  SnowflakeRewardOrder,
  updateSnowflakeRewardOrderStatus,
} from "@/lib/snowflakeStore";
import {
  CommunityPost,
  deleteCommunityPost,
  loadCommunityState,
} from "@/lib/communityStore";

interface Props {
  categories: Category[];
  fullScreen?: boolean;
  onClose?: () => void;
  onLogout?: () => void;
  onDataChanged: () => Promise<void>;
}

const SECTION_SHORT_LABELS: Record<string, string> = {
  shop: "Do‘kon",
  home: "Asosiy",
  ai: "OnaAI",
  content: "Maslahat",
  profile: "Profil",
};

const SEGMENT_LABELS: Record<string, string> = {
  pregnant: "Homilador",
  "0-1": "0–1 yosh",
  "1-3": "1–3 yosh",
  "3-6": "3–6 yosh",
  school: "Maktab yoshi",
  "adult-child": "18+ ona",
  homemaker: "Uy bekasi",
};

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Naqd to‘lov",
  card_transfer: "Karta o‘tkazma",
  click: "Click",
  payme: "Payme",
  telegram_stars: "Telegram Stars",
};

const ZONE_LABELS: Record<string, string> = {
  tashkent: "Toshkent sh.",
  region: "Viloyatga",
  pickup: "Olib ketish",
};

const ORDER_STATUS_META: Record<
  string,
  { label: string; badgeClass: string; nextKey?: string; nextLabel?: string }
> = {
  accepted: {
    label: "Yangi buyurtma",
    badgeClass: "bg-amber-500/18 text-amber-400 border border-amber-400/30",
    nextKey: "confirmed",
    nextLabel: "Buyurtmani tasdiqlash",
  },
  confirmed: {
    label: "Tasdiqlandi",
    badgeClass: "bg-sky-500/18 text-sky-400 border border-sky-400/30",
    nextKey: "delivering",
    nextLabel: "Kuryerga topshirish (Yo‘lda)",
  },
  preparing: {
    label: "Tayyorlanmoqda",
    badgeClass: "bg-purple-500/18 text-purple-300 border border-purple-400/30",
    nextKey: "delivering",
    nextLabel: "Kuryerga topshirish (Yo‘lda)",
  },
  delivering: {
    label: "Yetkazilmoqda",
    badgeClass: "bg-blue-500/18 text-blue-400 border border-blue-400/30",
    nextKey: "completed",
    nextLabel: "Mijozga topshirildi (Yakunlash)",
  },
  completed: {
    label: "Yetkazib berildi",
    badgeClass: "bg-[var(--app-sage)]/18 text-[var(--app-sage)] border border-[var(--app-sage)]/30",
  },
  cancelled: {
    label: "Bekor qilindi",
    badgeClass: "bg-red-500/15 text-red-400 border border-red-400/25",
  },
};

async function compressProductImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
    reader.onload = () => {
      const img = new Image();
      reader.onerror = () => reject(new Error("Rasm formati qo‘llab-quvvatlanmaydi."));
      img.onload = () => {
        const maxSide = 720;
        const scale =
          Math.max(img.width, img.height) > maxSide
            ? maxSide / Math.max(img.width, img.height)
            : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Brauzer rasmni siqa olmadi."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 5) return "Hozir onlayn";
  if (diffMin < 60) return `${diffMin} daq oldin`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} soat oldin`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} kun oldin`;
}

export function AdminPanel({
  categories,
  fullScreen = false,
  onClose,
  onLogout,
  onDataChanged,
}: Props) {
  const [section, setSection] = useState<"analytics" | "products" | "orders" | "system">(
    "analytics"
  );
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [rewardOrders, setRewardOrders] = useState<SnowflakeRewardOrder[]>([]);
  const [communityPosts, setCommunityPosts] = useState<CommunityPost[]>([]);
  const [newsList, setNewsList] = useState<AINews[]>([]);
  const [backups, setBackups] = useState<BackupLog[]>([]);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Analytics state
  const [userFilter, setUserFilter] = useState<"all" | "active" | "inactive">("all");
  const [userSearch, setUserSearch] = useState("");
  const [chartMode, setChartMode] = useState<"revenue" | "visits">("revenue");

  // Orders state
  const [orderSource, setOrderSource] = useState<"shop" | "rewards">("shop");
  const [orderFilter, setOrderFilter] = useState<
    "pending" | "delivering" | "completed" | "all"
  >("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [manualStatusOrderId, setManualStatusOrderId] = useState<number | null>(null);

  // Products catalog state (3 sub-views: Storefront | Warehouse | Product Analytics)
  const [productView, setProductView] = useState<"storefront" | "warehouse" | "analytics">(
    "storefront"
  );
  const [productSearch, setProductSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out" | "featured">("all");
  const [catFilter, setCatFilter] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmPostDeleteId, setConfirmPostDeleteId] = useState<string | null>(null);

  // Product Placement Studio Modal state
  const [studioOpen, setStudioOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [stock, setStock] = useState("25");
  const [catId, setCatId] = useState<number>(categories[0]?.id || 1);
  const [targetSegments, setTargetSegments] = useState<string[]>([]);
  const [desc, setDesc] = useState("");
  const [isFeatured, setIsFeatured] = useState(true);
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [copyVariants, setCopyVariants] = useState<
    { id: string; style: string; badge: string; text: string }[]
  >([]);
  const [selectedCopyId, setSelectedCopyId] = useState<string>("");
  const [generatingCopy, setGeneratingCopy] = useState(false);

  // Accounting & Financial Analytics state
  const [accPeriod, setAccPeriod] = useState<"today" | "7d" | "30d" | "all">("all");
  const [accSettings, setAccSettings] = useState<AccountingSettings>(() =>
    loadLocalAccountingSettings()
  );
  const [expenses, setExpenses] = useState<AccountingExpense[]>(() => loadLocalExpenses());
  const [expFormOpen, setExpFormOpen] = useState(false);
  const [expCategory, setExpCategory] = useState<ExpenseCategory>("ads");
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [inlineCostEdit, setInlineCostEdit] = useState<{ id: number; value: string } | null>(null);

  // Category Studio state
  const [cats, setCats] = useState<Category[]>(categories);
  const [catManagerOpen, setCatManagerOpen] = useState(false);
  const [catFormOpen, setCatFormOpen] = useState(false);
  const [catEditId, setCatEditId] = useState<number | null>(null);
  const [catName, setCatName] = useState("");
  const [catIcon, setCatIcon] = useState("🛍️");
  const [catDesc, setCatDesc] = useState("");
  const [catError, setCatError] = useState("");
  const [catDeleteId, setCatDeleteId] = useState<number | null>(null);
  const [catMoveTo, setCatMoveTo] = useState<number | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ url: string; title: string } | null>(null);
  const [sellerTgInput, setSellerTgInput] = useState<string>(() => getSellerTelegramUsername());

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3200);
  };

  const loadAdmin = useCallback(async () => {
    try {
      setLoadError("");
      const [st, prods, ords, nws, bks, cts, accSet, accExp] = await Promise.all([
        apiRequest<AdminStats>("/api/admin/stats"),
        apiRequest<Product[]>("/api/shop/products"),
        apiRequest<Order[]>("/api/admin/orders"),
        apiRequest<AINews[]>("/api/admin/news"),
        apiRequest<BackupLog[]>("/api/admin/backups"),
        apiRequest<Category[]>("/api/shop/categories"),
        fetchAccountingSettings(),
        fetchAccountingExpenses(),
      ]);
      setStats(st);
      setProducts(prods);
      setOrders(ords);
      setNewsList(nws);
      setBackups(bks);
      if (Array.isArray(cts) && cts.length > 0) setCats(cts);
      setAccSettings(accSet);
      setExpenses(accExp);
      setRewardOrders(loadSnowflakeWallet().rewardOrders);
      setCommunityPosts(loadCommunityState().posts);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Ma’lumotlarni yuklashda xatolik yuz berdi."
      );
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  // Computed metrics & filtered lists
  const filteredUsers = useMemo(() => {
    if (!stats?.users_list) return [];
    const q = userSearch.trim().toLowerCase();
    return stats.users_list.filter((u) => {
      if (userFilter !== "all" && u.status !== userFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.phone_number || "").toLowerCase().includes(q)
      );
    });
  }, [stats, userFilter, userSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== null && p.category_id !== catFilter) return false;
      if (stockFilter === "low" && (p.stock === 0 || p.stock > 10)) return false;
      if (stockFilter === "out" && p.stock > 0) return false;
      if (stockFilter === "featured" && !p.is_featured) return false;
      if (!q) return true;
      return p.title.toLowerCase().includes(q) || p.category_name.toLowerCase().includes(q);
    });
  }, [products, productSearch, catFilter, stockFilter]);

  const productMetrics = useMemo(() => {
    const totalUnits = products.reduce((a, p) => a + (p.stock || 0), 0);
    const totalValueUzs = products.reduce((a, p) => a + (p.stock || 0) * p.price_uzs, 0);
    const lowStockList = products.filter((p) => p.stock > 0 && p.stock <= 10);
    const outOfStockList = products.filter((p) => p.stock === 0);
    const discountedCount = products.filter((p) => p.discount_percent > 0).length;
    const featuredCount = products.filter((p) => p.is_featured).length;
    const avgPrice = products.length
      ? Math.round(products.reduce((a, p) => a + p.price_uzs, 0) / products.length)
      : 0;

    const totalForPct = Math.max(1, products.length);
    const byCategory = cats
      .map((c) => {
        const items = products.filter((p) => p.category_id === c.id);
        const units = items.reduce((a, p) => a + (p.stock || 0), 0);
        const value = items.reduce((a, p) => a + (p.stock || 0) * p.price_uzs, 0);
        return {
          id: c.id,
          name: c.name,
          icon: c.icon,
          count: items.length,
          units,
          value,
          percent: Math.round((items.length / totalForPct) * 100),
        };
      })
      .sort((a, b) => b.count - a.count);

    return {
      totalUnits,
      totalValueUzs,
      lowStockList,
      outOfStockList,
      discountedCount,
      featuredCount,
      avgPrice,
      byCategory,
    };
  }, [products, cats]);

  const accountingData = useMemo(() => {
    const now = Date.now();
    const todayIso = new Date(now).toISOString().slice(0, 10);
    const cutoffMs =
      accPeriod === "today"
        ? new Date(`${todayIso}T00:00:00`).getTime()
        : accPeriod === "7d"
        ? now - 7 * 24 * 3600 * 1000
        : accPeriod === "30d"
        ? now - 30 * 24 * 3600 * 1000
        : 0;

    const inPeriod = (iso?: string) => {
      if (accPeriod === "all" || !iso) return true;
      const ms = new Date(iso).getTime();
      return Number.isFinite(ms) ? ms >= cutoffMs : true;
    };

    const prodMap = new Map<number, Product>();
    products.forEach((p) => prodMap.set(p.id, p));

    const getUnitCost = (p: Product | undefined, fallbackPrice: number) => {
      if (p && typeof p.cost_price_uzs === "number" && p.cost_price_uzs > 0) {
        return { cost: p.cost_price_uzs, exact: true };
      }
      const base = p ? p.price_uzs : fallbackPrice;
      return {
        cost: Math.round((base * accSettings.defaultCostRatio) / 100),
        exact: false,
      };
    };

    const periodOrders = orders.filter((o) => o.status !== "cancelled" && inPeriod(o.created_at));
    const cancelledOrdersCount = orders.filter(
      (o) => o.status === "cancelled" && inPeriod(o.created_at)
    ).length;

    let salesSubtotal = 0;
    let deliveryRevenue = 0;
    let discountsGiven = 0;
    let grossRevenue = 0;
    let cogs = 0;
    let totalUnitsSold = 0;

    const soldByProduct = new Map<number, { qty: number; rev: number; profit: number }>();
    const paymentTotals = new Map<string, { amount: number; count: number }>();

    for (const o of periodOrders) {
      salesSubtotal += o.subtotal_uzs || 0;
      deliveryRevenue += o.delivery_fee_uzs || 0;
      discountsGiven += o.discount_uzs || 0;
      grossRevenue += o.total_uzs || 0;

      const pm = o.payment_method || "cash";
      const curPm = paymentTotals.get(pm) || { amount: 0, count: 0 };
      curPm.amount += o.total_uzs || 0;
      curPm.count += 1;
      paymentTotals.set(pm, curPm);

      for (const it of o.items || []) {
        const p = prodMap.get(it.product_id);
        const { cost } = getUnitCost(p, it.unit_price_uzs);
        const lineCogs = cost * it.quantity;
        const lineRev = it.line_total_uzs || it.unit_price_uzs * it.quantity;
        cogs += lineCogs;
        totalUnitsSold += it.quantity;

        const cur = soldByProduct.get(it.product_id) || { qty: 0, rev: 0, profit: 0 };
        cur.qty += it.quantity;
        cur.rev += lineRev;
        cur.profit += lineRev - lineCogs;
        soldByProduct.set(it.product_id, cur);
      }
    }

    const periodExpenses = expenses.filter((e) => inPeriod(e.date_iso || e.created_at));
    const totalExpenses = periodExpenses.reduce((a, e) => a + (e.amount_uzs || 0), 0);

    const grossProfit = grossRevenue - cogs;
    const grossMarginPct = grossRevenue > 0 ? Math.round((grossProfit / grossRevenue) * 100) : 0;

    // Uzbekistan Tax Regime Calculation
    let taxAmount = 0;
    if (accSettings.taxRate === 4 || accSettings.taxRate === 12) {
      taxAmount = Math.round((grossRevenue * accSettings.taxRate) / 100);
    } else if (accSettings.taxRate === 15) {
      const taxableProfit = Math.max(0, grossProfit - totalExpenses);
      taxAmount = Math.round((taxableProfit * 15) / 100);
    }

    const netProfit = grossProfit - totalExpenses - taxAmount;
    const netMarginPct = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 100) : 0;

    // Inventory Capital Valuation
    let inventoryCostValue = 0;
    let inventoryRetailValue = 0;
    let exactCostCount = 0;

    const skuRows = products
      .map((p) => {
        const { cost, exact } = getUnitCost(p, p.price_uzs);
        if (exact) exactCostCount += 1;
        const unitProfit = p.price_uzs - cost;
        const marginPct = p.price_uzs > 0 ? Math.round((unitProfit / p.price_uzs) * 100) : 0;
        const stockCapital = (p.stock || 0) * cost;
        inventoryCostValue += stockCapital;
        inventoryRetailValue += (p.stock || 0) * p.price_uzs;

        const sold = soldByProduct.get(p.id) || { qty: 0, rev: 0, profit: 0 };
        return {
          id: p.id,
          title: p.title,
          category: p.category_name,
          image_url: p.image_url,
          price: p.price_uzs,
          cost,
          isExactCost: exact,
          unitProfit,
          marginPct,
          soldQty: sold.qty,
          soldRevenue: sold.rev,
          soldProfit: sold.profit,
          stock: p.stock || 0,
          stockCapital,
        };
      })
      .sort((a, b) => b.soldProfit - a.soldProfit || b.unitProfit - a.unitProfit);

    const inventoryPotentialProfit = inventoryRetailValue - inventoryCostValue;
    const inventoryRoiPct =
      inventoryCostValue > 0
        ? Math.round((inventoryPotentialProfit / inventoryCostValue) * 100)
        : 0;

    const cashflowByMethod = Array.from(paymentTotals.entries())
      .map(([key, v]) => ({
        key,
        label: PAYMENT_LABELS[key] || key,
        amount: v.amount,
        count: v.count,
        percent: grossRevenue > 0 ? Math.round((v.amount / grossRevenue) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const periodLabel =
      accPeriod === "today"
        ? "Bugun"
        : accPeriod === "7d"
        ? "Oxirgi 7 kun"
        : accPeriod === "30d"
        ? "Oxirgi 30 kun"
        : "Barcha vaqt";

    return {
      periodLabel,
      ordersCount: periodOrders.length,
      cancelledOrdersCount,
      totalUnitsSold,
      salesSubtotal,
      deliveryRevenue,
      discountsGiven,
      grossRevenue,
      cogs,
      grossProfit,
      grossMarginPct,
      periodExpenses,
      totalExpenses,
      taxAmount,
      netProfit,
      netMarginPct,
      inventoryCostValue,
      inventoryRetailValue,
      inventoryPotentialProfit,
      inventoryRoiPct,
      exactCostCount,
      skuRows,
      cashflowByMethod,
    };
  }, [orders, products, expenses, accPeriod, accSettings]);

  const newOrdersCount = useMemo(
    () => orders.filter((o) => ["accepted", "confirmed", "preparing"].includes(o.status)).length,
    [orders]
  );
  const deliveringOrdersCount = useMemo(
    () => orders.filter((o) => o.status === "delivering").length,
    [orders]
  );
  const completedOrdersCount = useMemo(
    () => orders.filter((o) => o.status === "completed").length,
    [orders]
  );

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (
        orderFilter === "pending" &&
        !["accepted", "confirmed", "preparing"].includes(o.status)
      ) {
        return false;
      }
      if (orderFilter === "delivering" && o.status !== "delivering") return false;
      if (orderFilter === "completed" && o.status !== "completed") return false;
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const computedDiscount = useMemo(() => {
    const p = parseInt(price, 10);
    const op = parseInt(oldPrice, 10);
    if (!p || !op || op <= p) return 0;
    return Math.round(((op - p) / op) * 100);
  }, [price, oldPrice]);

  const activePercent = useMemo(() => {
    if (!stats || stats.users_count === 0) return 0;
    return Math.round((stats.active_users_count / stats.users_count) * 100);
  }, [stats]);

  const onlineNowCount = useMemo(() => {
    if (!stats?.users_list) return 0;
    const tenMinMs = 10 * 60 * 1000;
    const now = Date.now();
    return stats.users_list.filter((u) => {
      const ms = new Date(u.last_active_at).getTime();
      return Number.isFinite(ms) && now - ms <= tenMinMs;
    }).length;
  }, [stats]);

  const maxWeeklyVisits = useMemo(() => {
    if (!stats?.weekly_visits?.length) return 1;
    return Math.max(1, ...stats.weekly_visits.map((d) => d.visits));
  }, [stats]);

  const maxWeeklyRevenue = useMemo(() => {
    if (!stats?.weekly_revenue?.length) return 1;
    return Math.max(1, ...stats.weekly_revenue.map((d) => d.revenue_uzs));
  }, [stats]);

  // Product Studio Openers
  const openCreateStudio = () => {
    hapticImpact("medium");
    setEditingProductId(null);
    setTitle("");
    setPrice("");
    setCostPrice("");
    setOldPrice("");
    setStock("25");
    setCatId(cats[0]?.id || 1);
    setTargetSegments([]);
    setDesc("");
    setIsFeatured(true);
    setImageUrl("");
    setShowUrlInput(false);
    setCopyVariants([]);
    setSelectedCopyId("");
    setErrorMsg("");
    setStudioOpen(true);
  };

  const openEditStudio = (p: Product) => {
    hapticSelect();
    setEditingProductId(p.id);
    setTitle(p.title);
    setPrice(String(p.price_uzs));
    setCostPrice(p.cost_price_uzs ? String(p.cost_price_uzs) : "");
    setOldPrice(p.old_price_uzs ? String(p.old_price_uzs) : "");
    setStock(String(p.stock));
    setCatId(p.category_id);
    setTargetSegments(p.target_segments || []);
    setDesc(p.description);
    setIsFeatured(p.is_featured);
    setImageUrl(p.image_url);
    setShowUrlInput(false);
    setCopyVariants([]);
    setSelectedCopyId("");
    setErrorMsg("");
    setStudioOpen(true);
  };

  const generateSalesDescriptions = async () => {
    if (!title.trim() && !imageUrl.trim()) {
      setErrorMsg("Avval tovar nomini kiriting yoki rasmini yuklang.");
      hapticNotify("error");
      return;
    }
    setErrorMsg("");
    setGeneratingCopy(true);
    hapticImpact("medium");
    try {
      const catObj = cats.find((c) => c.id === catId);
      const res = await fetch("/api/ai/product-copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category: catObj?.name || "",
          priceUzs: parseInt(price, 10) || undefined,
          oldPriceUzs: parseInt(oldPrice, 10) || undefined,
          imageUrl: imageUrl.startsWith("data:image/") ? imageUrl : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.variants)) {
        throw new Error(data.error || "Opisaniya yaratib bo‘lmadi.");
      }
      setCopyVariants(data.variants);
      setSelectedCopyId("");
      hapticNotify("success");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Opisaniya yaratishda xatolik.");
      hapticNotify("error");
    } finally {
      setGeneratingCopy(false);
    }
  };

  const toggleTargetSegment = (segKey: string) => {
    hapticSelect();
    setTargetSegments((prev) =>
      prev.includes(segKey) ? prev.filter((s) => s !== segKey) : [...prev, segKey]
    );
  };

  const handleProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Iltimos, rasm faylini tanlang (JPG, PNG, WebP).");
      return;
    }
    setUploadingImg(true);
    try {
      const compressed = await compressProductImage(file);
      setImageUrl(compressed);
      hapticImpact("light");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Rasmni yuklab bo‘lmadi.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const parsedPrice = parseInt(price, 10);
    const parsedCost = costPrice.trim() ? parseInt(costPrice, 10) : 0;
    const parsedOld = oldPrice.trim() ? parseInt(oldPrice, 10) : 0;
    const parsedStock = Math.max(0, parseInt(stock, 10) || 0);

    if (!imageUrl.trim()) {
      setErrorMsg("1-qadamda tovar rasmini yuklang.");
      hapticNotify("error");
      return;
    }
    if (title.trim().length < 3) {
      setErrorMsg("Tovar nomini kiriting (kamida 3 ta harf).");
      hapticNotify("error");
      return;
    }
    if (!parsedPrice || parsedPrice <= 0) {
      setErrorMsg("Sotuv narxini to‘g‘ri kiriting (so‘m).");
      hapticNotify("error");
      return;
    }
    if (desc.trim().length < 5) {
      setErrorMsg("Tovar haqida qisqa ma’lumot yozing.");
      hapticNotify("error");
      return;
    }

    const payload = {
      category_id: catId,
      title: title.trim(),
      description: desc.trim(),
      price_uzs: parsedPrice,
      cost_price_uzs: parsedCost > 0 ? parsedCost : editingProductId ? 0 : null,
      old_price_uzs: parsedOld > parsedPrice ? parsedOld : editingProductId ? 0 : null,
      stock: parsedStock,
      image_url: imageUrl.trim(),
      target_segments: targetSegments,
      is_featured: isFeatured,
    };

    setBusy(true);
    try {
      if (editingProductId) {
        await apiRequest(`/api/admin/products/${editingProductId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        flashNotice("Tovar muvaffaqiyatli yangilandi!");
      } else {
        await apiRequest("/api/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashNotice("Yangi tovar do‘konga joylandi!");
      }
      hapticNotify("success");
      setStudioOpen(false);
      setEditingProductId(null);
      await loadAdmin();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Saqlashda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setBusy(false);
    }
  };

  const adjustProductStock = async (product: Product, delta: number) => {
    hapticImpact("light");
    const nextStock = Math.max(0, product.stock + delta);
    await apiRequest(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      body: JSON.stringify({ stock: nextStock }),
    });
    await loadAdmin();
    await onDataChanged();
  };

  const toggleProductFeatured = async (product: Product) => {
    hapticSelect();
    await apiRequest(`/api/admin/products/${product.id}`, {
      method: "PATCH",
      body: JSON.stringify({ is_featured: !product.is_featured }),
    });
    flashNotice(
      !product.is_featured
        ? "Tovar 3D Vitrinaga (Xit) chiqarildi!"
        : "Tovar 3D Vitrinadan olindi."
    );
    await loadAdmin();
    await onDataChanged();
  };

  const updateAccSettings = async (patch: Partial<AccountingSettings>) => {
    hapticSelect();
    const next = { ...accSettings, ...patch };
    setAccSettings(next);
    await saveAccountingSettings(next);
  };

  const saveInlineCostPrice = async (productId: number, rawVal: string) => {
    const parsed = parseInt(rawVal, 10);
    if (!parsed || parsed <= 0) {
      setInlineCostEdit(null);
      return;
    }
    hapticImpact("light");
    await apiRequest(`/api/admin/products/${productId}`, {
      method: "PATCH",
      body: JSON.stringify({ cost_price_uzs: parsed }),
    });
    setInlineCostEdit(null);
    flashNotice("Tannarx saqlandi va foyda qayta hisoblandi!");
    await loadAdmin();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseInt(expAmount, 10);
    if (!expTitle.trim() || !amt || amt <= 0) {
      hapticNotify("error");
      return;
    }
    setBusy(true);
    try {
      const created = await addAccountingExpense({
        category: expCategory,
        title: expTitle.trim(),
        amount_uzs: amt,
        date_iso: new Date().toISOString().slice(0, 10),
      });
      setExpenses((prev) => [created, ...prev]);
      setExpTitle("");
      setExpAmount("");
      setExpFormOpen(false);
      hapticNotify("success");
      flashNotice("Xarajat buxgalteriya jurnaliga qo‘shildi!");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    hapticImpact("light");
    await removeAccountingExpense(id);
    setExpenses((prev) => prev.filter((x) => x.id !== id));
    flashNotice("Xarajat o‘chirildi.");
  };

  const removeProductConfirmed = async (productId: number) => {
    hapticImpact("medium");
    await apiRequest(`/api/admin/products/${productId}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    flashNotice("Tovar do‘kondan o‘chirildi.");
    await loadAdmin();
    await onDataChanged();
  };

  const changeOrderStatus = async (orderId: number, status: string) => {
    hapticImpact("medium");
    await apiRequest(`/api/admin/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    hapticNotify("success");
    setManualStatusOrderId(null);
    flashNotice("Buyurtma holati yangilandi!");
    await loadAdmin();
    await onDataChanged();
  };

  const changeRewardOrderStatus = (id: string, nextStatus: string) => {
    hapticNotify("success");
    const updatedWallet = updateSnowflakeRewardOrderStatus(id, nextStatus);
    setRewardOrders(updatedWallet.rewardOrders);
    flashNotice("Sovg‘a buyurtmasi yangilandi!");
  };

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      hapticImpact("light");
      flashNotice(`${label} nusxalandi!`);
    } catch {
      // ignore
    }
  };

  const collectNews = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ added_pending: number; skipped: number }>(
        "/api/admin/news/collect",
        { method: "POST" }
      );
      flashNotice(`Tekshirildi: ${res.added_pending} ta yangi yangilik topildi.`);
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const reviewNews = async (id: number, action: "approve" | "reject") => {
    await apiRequest(`/api/admin/news/${id}/${action}`, { method: "PATCH" });
    hapticNotify("success");
    await loadAdmin();
    await onDataChanged();
  };

  const runBackup = async () => {
    setBusy(true);
    try {
      const b = await apiRequest<BackupLog>("/api/admin/backups", { method: "POST" });
      hapticNotify("success");
      flashNotice(
        `Zaxira yaratildi: ${Math.max(1, Math.round(b.size_bytes / 1024))} KB`
      );
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  const downloadJsonBackup = async () => {
    setBusy(true);
    try {
      const snapshot = await apiRequest<Record<string, unknown>>("/api/admin/backups/export");
      const fullPayload = {
        ...snapshot,
        community_posts: loadCommunityState().posts,
        snowflake_reward_orders: loadSnowflakeWallet().rewardOrders,
      };
      const blob = new Blob([JSON.stringify(fullPayload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `onago_zaxira_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      hapticNotify("success");
      flashNotice("Zaxira fayli (.JSON) yuklab olindi!");
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : "Yuklab olishda xatolik.");
    } finally {
      setBusy(false);
    }
  };

  const removeCommunityPostAdmin = (postId: string) => {
    hapticImpact("medium");
    const next = deleteCommunityPost(postId);
    setCommunityPosts(next.posts);
    setConfirmPostDeleteId(null);
    flashNotice("Post o‘chirildi.");
  };

  // ================= CATEGORY STUDIO ACTIONS =================
  const catCounts = useMemo(() => {
    const map: Record<number, number> = {};
    for (const p of products) map[p.category_id] = (map[p.category_id] || 0) + 1;
    return map;
  }, [products]);

  const openCatCreate = () => {
    hapticSelect();
    setCatEditId(null);
    setCatName("");
    setCatIcon("🛍️");
    setCatDesc("");
    setCatError("");
    setCatDeleteId(null);
    setCatFormOpen(true);
  };

  const openCatEdit = (c: Category) => {
    hapticSelect();
    setCatEditId(c.id);
    setCatName(c.name);
    setCatIcon(c.icon || "🛍️");
    setCatDesc(c.description || "");
    setCatError("");
    setCatDeleteId(null);
    setCatFormOpen(true);
  };

  const saveCategory = async () => {
    setCatError("");
    const name = catName.trim();
    if (name.length < 2) {
      setCatError("Kategoriya nomini kiriting (kamida 2 harf).");
      hapticNotify("error");
      return;
    }
    if (cats.some((c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== catEditId)) {
      setCatError("Bunday nomli kategoriya allaqachon mavjud.");
      hapticNotify("error");
      return;
    }
    setBusy(true);
    try {
      const payload = { name, icon: catIcon || "🛍️", description: catDesc.trim() };
      if (catEditId) {
        await apiRequest(`/api/admin/categories/${catEditId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        flashNotice("Kategoriya yangilandi!");
      } else {
        await apiRequest("/api/admin/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashNotice("Yangi kategoriya qo‘shildi!");
      }
      hapticNotify("success");
      setCatFormOpen(false);
      setCatEditId(null);
      await loadAdmin();
      await onDataChanged();
    } catch (err) {
      setCatError(err instanceof Error ? err.message : "Saqlashda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setBusy(false);
    }
  };

  const moveCategory = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= cats.length) return;
    hapticImpact("light");
    const next = [...cats];
    [next[index], next[target]] = [next[target], next[index]];
    setCats(next);
    try {
      await apiRequest("/api/admin/categories/reorder", {
        method: "POST",
        body: JSON.stringify({ ordered_ids: next.map((c) => c.id) }),
      });
      await onDataChanged();
    } catch {
      await loadAdmin();
    }
  };

  const deleteCategory = async (id: number) => {
    setCatError("");
    const count = catCounts[id] || 0;
    if (count > 0 && !catMoveTo) {
      setCatError("Avval mahsulotlar ko‘chiriladigan kategoriyani tanlang.");
      hapticNotify("error");
      return;
    }
    setBusy(true);
    try {
      const qs = count > 0 ? `?move_to=${catMoveTo}` : "";
      await apiRequest(`/api/admin/categories/${id}${qs}`, { method: "DELETE" });
      hapticNotify("success");
      flashNotice(
        count > 0
          ? `Kategoriya o‘chirildi, ${count} ta mahsulot ko‘chirildi.`
          : "Kategoriya o‘chirildi."
      );
      if (catFilter === id) setCatFilter(null);
      setCatDeleteId(null);
      setCatMoveTo(null);
      await loadAdmin();
      await onDataChanged();
    } catch (err) {
      setCatError(err instanceof Error ? err.message : "O‘chirishda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setBusy(false);
    }
  };

  const pendingOrdersBadge =
    newOrdersCount + rewardOrders.filter((r) => r.status === "Qabul qilindi").length;

  const sectionMeta = {
    analytics: {
      title: "Biznes Tahlili",
      subtitle: "Savdo tushumi, tashriflar va mijozlar holati",
    },
    products: {
      title: "Tovarlar Katalogi",
      subtitle: "Do‘konga tovar joylashtirish va ombor qoldig‘i",
    },
    orders: {
      title: "Buyurtmalar",
      subtitle: "Yangi xaridlarni tasdiqlash va yetkazib berish",
    },
    system: {
      title: "Tizim va Zaxira",
      subtitle: "Ma’lumotlar zaxirasi va postlar nazorati",
    },
  }[section];

  return (
    <div className="min-h-screen w-full relative z-10 px-4 pt-3 pb-4">
      {/* CLEAN STICKY TOP APP BAR */}
      <header className="sticky top-0 z-30 -mx-4 px-4 pt-1.5 pb-3 backdrop-blur-xl bg-[var(--app-bg)]/82 border-b border-[var(--app-border-subtle)] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>OnaGo Boshqaruv</span>
          </div>
          <h1 className="text-[20px] font-extrabold tracking-tight leading-tight truncate">
            {sectionMeta.title}
          </h1>
          <p className="text-[11.5px] text-[var(--app-muted)] truncate">{sectionMeta.subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              loadAdmin();
            }}
            aria-label="Yangilash"
            className="flex h-10 w-10 items-center justify-center rounded-full card-surface text-[var(--app-muted)] active:scale-90 transition"
          >
            <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
          </button>

          {fullScreen && onLogout ? (
            <button
              type="button"
              onClick={() => {
                hapticImpact("medium");
                onLogout();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-red-500/14 px-3.5 text-xs font-extrabold text-red-400 active:scale-95 transition"
            >
              <LogOut className="w-4 h-4" />
              <span>Chiqish</span>
            </button>
          ) : (
            onClose && (
              <button
                type="button"
                onClick={onClose}
                className="flex h-10 w-10 items-center justify-center rounded-full card-surface"
              >
                <X className="w-4 h-4" />
              </button>
            )
          )}
        </div>
      </header>

      {/* FLOATING FEEDBACK TOAST */}
      <AnimatePresence>
        {notice && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-3 rounded-2xl bg-[var(--app-sage)]/18 border border-[var(--app-sage)]/30 px-4 py-3 text-xs font-extrabold text-[var(--app-sage)] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ERROR BANNER */}
      {loadError && (
        <div className="mt-3 rounded-2xl bg-red-500/12 border border-red-500/25 p-4 text-xs space-y-2.5">
          <div className="font-extrabold text-red-400">{loadError}</div>
          <button
            type="button"
            onClick={loadAdmin}
            className="rounded-full ink-button px-4 py-2 text-xs font-extrabold"
          >
            Qayta urinish
          </button>
        </div>
      )}

      {/* INITIAL SKELETON */}
      {loadingInitial && (
        <div className="mt-4 space-y-3.5 animate-pulse">
          <div className="h-40 rounded-[28px] card-surface" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-24 rounded-[24px] card-surface" />
            <div className="h-24 rounded-[24px] card-surface" />
          </div>
          <div className="h-44 rounded-[26px] card-surface" />
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: ANALYTICS & VISITORS (SODDA, TUSHUNARLI, EXECUTIVE OVERVIEW)   */}
      {/* ===================================================================== */}
      {!loadingInitial && section === "analytics" && stats && (
        <motion.div
          key="sec-analytics"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-4"
        >
          {/* HERO REVENUE & QUICK ACTIONS CARD */}
          <section className="relative overflow-hidden rounded-[30px] blossom-hero specular-rim p-5 text-white space-y-4">
            <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/20 blur-2xl" />

            <div className="relative space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                Umumiy savdo tushumi
              </div>
              <div className="text-[28px] font-extrabold tracking-tight leading-none">
                {formatUZS(stats.revenue_uzs)}
              </div>
            </div>

            <div className="relative grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-white/16 px-3 py-2 backdrop-blur-md">
                <div className="text-[10px] text-white/80">Buyurtmalar</div>
                <div className="text-sm font-extrabold">{stats.orders_count} ta</div>
              </div>
              <div className="rounded-2xl bg-white/16 px-3 py-2 backdrop-blur-md">
                <div className="text-[10px] text-white/80">O‘rtacha chek</div>
                <div className="text-sm font-extrabold">
                  {stats.avg_order_uzs > 0
                    ? `${Math.round(stats.avg_order_uzs / 1000)}k`
                    : "0"}
                </div>
              </div>
              <div className="rounded-2xl bg-white/16 px-3 py-2 backdrop-blur-md">
                <div className="text-[10px] text-white/80">Xarid ulushi</div>
                <div className="text-sm font-extrabold">{stats.conversion_rate ?? 0}%</div>
              </div>
            </div>

            <div className="relative grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  setSection("products");
                  openCreateStudio();
                }}
                className="pill-pearl flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold active:scale-95 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Tovar joylash</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setSection("orders");
                }}
                className="flex items-center justify-center gap-1.5 rounded-full bg-white/20 py-2.5 text-xs font-extrabold text-white backdrop-blur-md active:scale-95 transition"
              >
                <span>Buyurtmalar ({pendingOrdersBadge})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          {/* VISITORS SUMMARY: TOTAL + ACTIVE VS INACTIVE */}
          <section className="card-surface rounded-[28px] p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl soft-surface text-[var(--app-primary)]">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[var(--app-muted)]">
                    Ilovaga jami tashriflar
                  </div>
                  <div className="text-xl font-extrabold leading-tight">
                    {stats.total_visits} marta
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {onlineNowCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/18 px-2.5 py-1 text-[11px] font-extrabold text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{onlineNowCount} onlayn</span>
                  </span>
                )}
                <span className="rounded-full bg-[var(--app-sage)]/16 px-3 py-1 text-xs font-extrabold text-[var(--app-sage)]">
                  Bugun: +{stats.today_visits}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl soft-surface p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--app-sage)]">
                  <UserCheck className="w-4 h-4" />
                  <span>Aktiv onalar</span>
                </div>
                <div className="text-2xl font-extrabold">{stats.active_users_count}</div>
                <div className="text-[11px] text-[var(--app-muted)]">
                  Oxirgi 7 kunda kirgan ({activePercent}%)
                </div>
              </div>

              <div className="rounded-2xl soft-surface p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                  <UserX className="w-4 h-4" />
                  <span>Nofaol onalar</span>
                </div>
                <div className="text-2xl font-extrabold">{stats.inactive_users_count}</div>
                <div className="text-[11px] text-[var(--app-muted)]">
                  7 kundan beri kirmagan ({Math.max(0, 100 - activePercent)}%)
                </div>
              </div>
            </div>

            {/* Clean Visual Ratio Bar */}
            <div className="space-y-1.5">
              <div className="h-2.5 w-full overflow-hidden rounded-full soft-surface flex">
                <div
                  className="h-full bg-[var(--app-sage)] transition-all duration-500"
                  style={{ width: `${activePercent}%` }}
                />
                <div
                  className="h-full bg-amber-400/80 transition-all duration-500"
                  style={{ width: `${Math.max(0, 100 - activePercent)}%` }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-1 text-[11px] text-[var(--app-muted)]">
                <span>
                  Jami obunachi: <strong>{stats.users_count}</strong>
                  {(stats.new_users_today || 0) > 0 && (
                    <strong className="text-[var(--app-sage)]"> (+{stats.new_users_today} bugun)</strong>
                  )}
                </span>
                <span>Tasdiqlangan raqam: {stats.verified_users_count} ta</span>
              </div>
            </div>
          </section>

          {/* MOST USED APP SECTIONS ANALYTICS */}
          {stats.feature_usage && stats.feature_usage.length > 0 && (
            <section className="card-surface rounded-[28px] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold">Eng ko‘p foydalanilayotgan bo‘limlar</h3>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    Obunachilar ilovaning qaysi qismiga ko‘proq kirmoqda
                  </p>
                </div>
                <Sparkles className="w-4 h-4 shrink-0 text-[var(--app-primary)]" />
              </div>

              <div className="space-y-2.5">
                {stats.feature_usage.map((item, idx) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold inline-flex items-center gap-1.5">
                        <span>{item.label}</span>
                        {idx === 0 && item.visits > 0 && (
                          <span className="rounded-full bg-[var(--app-primary)]/16 px-2 py-0.5 text-[9.5px] font-extrabold text-[var(--app-primary)]">
                            Top 1
                          </span>
                        )}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--app-muted)]">
                        {item.visits} marta • {item.percent}%
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full soft-surface">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          idx === 0 ? "blossom-hero" : "bg-[var(--app-primary)]/60"
                        }`}
                        style={{ width: `${Math.max(item.visits > 0 ? 6 : 0, item.percent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* 7-DAY REVENUE & VISITS TOGGLE CHART */}
          {stats.weekly_visits && stats.weekly_visits.length > 0 && (
            <section className="card-surface rounded-[28px] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold">
                    {chartMode === "revenue" ? "Oxirgi 7 kunlik tushum" : "Oxirgi 7 kunlik tashriflar"}
                  </h3>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    {chartMode === "revenue"
                      ? "Kunlik real savdo hajmi (so‘m)"
                      : "Ilovaga kunlik kirishlar soni"}
                  </p>
                </div>

                <div className="inline-flex rounded-full soft-surface p-1 text-[10.5px] font-extrabold shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setChartMode("revenue");
                    }}
                    className={`rounded-full px-2.5 py-1 transition ${
                      chartMode === "revenue"
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                        : "text-[var(--app-muted)]"
                    }`}
                  >
                    Tushum
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setChartMode("visits");
                    }}
                    className={`rounded-full px-2.5 py-1 transition ${
                      chartMode === "visits"
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                        : "text-[var(--app-muted)]"
                    }`}
                  >
                    Tashrif
                  </button>
                </div>
              </div>

              {chartMode === "revenue" && stats.weekly_revenue && stats.weekly_revenue.length > 0 ? (
                <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
                  {stats.weekly_revenue.map((pt, i) => {
                    const isToday = i === stats.weekly_revenue!.length - 1;
                    const heightPct =
                      pt.revenue_uzs > 0
                        ? Math.max(16, Math.round((pt.revenue_uzs / maxWeeklyRevenue) * 100))
                        : 8;
                    const shortAmt =
                      pt.revenue_uzs >= 1_000_000
                        ? `${(pt.revenue_uzs / 1_000_000).toFixed(1)}M`
                        : pt.revenue_uzs >= 1_000
                        ? `${Math.round(pt.revenue_uzs / 1_000)}k`
                        : "0";
                    return (
                      <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span
                          className={`text-[10px] font-extrabold ${
                            isToday ? "text-[var(--app-sage)]" : "text-[var(--app-muted)]"
                          }`}
                        >
                          {shortAmt}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-xl transition-all duration-500 ${
                              isToday
                                ? "bg-[var(--app-sage)] shadow-md"
                                : pt.revenue_uzs > 0
                                ? "bg-[var(--app-sage)]/45"
                                : "soft-surface"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[10.5px] font-bold ${
                            isToday ? "text-[var(--app-sage)]" : "text-[var(--app-muted)]"
                          }`}
                        >
                          {isToday ? "Bugun" : pt.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-7 gap-2.5 items-end h-32 pt-2">
                  {stats.weekly_visits.map((pt, i) => {
                    const isToday = i === stats.weekly_visits.length - 1;
                    const heightPct = Math.max(16, Math.round((pt.visits / maxWeeklyVisits) * 100));
                    return (
                      <div key={i} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <span
                          className={`text-[10.5px] font-extrabold ${
                            isToday ? "text-[var(--app-primary)]" : "text-[var(--app-muted)]"
                          }`}
                        >
                          {pt.visits}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-xl transition-all duration-500 ${
                              isToday ? "blossom-hero shadow-md" : "bg-[var(--app-primary)]/35"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[10.5px] font-bold ${
                            isToday ? "text-[var(--app-primary)]" : "text-[var(--app-muted)]"
                          }`}
                        >
                          {isToday ? "Bugun" : pt.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* USERS LIST (SIMPLE & READABLE) */}
          <section className="card-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <Users className="w-4 h-4 text-[var(--app-primary)]" />
                <span>Foydalanuvchilar ({filteredUsers.length})</span>
              </h3>

              <div className="inline-flex rounded-full soft-surface p-1 text-[11px] font-extrabold">
                {(
                  [
                    ["all", "Barchasi"],
                    ["active", "Aktiv"],
                    ["inactive", "Nofaol"],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setUserFilter(k);
                    }}
                    className={`rounded-full px-2.5 py-1 transition ${
                      userFilter === k
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                        : "text-[var(--app-muted)]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative auth-input-glass rounded-2xl">
              <Search className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Mijoz ismi yoki telefon raqami..."
                className="w-full bg-transparent pl-10 pr-3.5 py-2.5 text-xs font-semibold outline-none"
              />
            </div>

            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="rounded-2xl soft-surface p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full blossom-hero text-sm font-extrabold text-white">
                      {u.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-extrabold truncate">{u.name}</span>
                        {u.is_phone_verified && (
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[var(--app-sage)]" />
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--app-muted)] truncate">
                        {u.visits_count} tashrif • {u.orders_count} ta xarid
                        {u.favorite_section
                          ? ` • ${SECTION_SHORT_LABELS[u.favorite_section] || u.favorite_section}`
                          : ""}
                      </div>
                      {u.phone_number && (
                        <a
                          href={`tel:${u.phone_number}`}
                          className="text-[10.5px] font-bold text-[var(--app-primary)]"
                        >
                          {u.phone_number}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0 space-y-0.5">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
                        u.status === "active"
                          ? "bg-[var(--app-sage)]/18 text-[var(--app-sage)]"
                          : "bg-amber-500/18 text-amber-400"
                      }`}
                    >
                      {u.status === "active" ? "Aktiv" : "Nofaol"}
                    </span>
                    <div className="text-[10px] text-[var(--app-muted)]">
                      {formatRelativeTime(u.last_active_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </motion.div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: PRODUCTS 3-IN-1 (STOREFRONT | WAREHOUSE | PRODUCT ANALYTICS)   */}
      {/* ===================================================================== */}
      {!loadingInitial && section === "products" && (
        <motion.div
          key="sec-products"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-4"
        >
          {/* 3-WAY SEGMENTED SUB-TABS: DO'KON KO'RINISHI | OMBOR | TOVAR TAHLILI */}
          <div className="relative grid grid-cols-3 gap-1 rounded-full card-surface p-1">
            {(
              [
                ["storefront", "Do‘kon", Store],
                ["warehouse", "Ombor", Boxes],
                ["analytics", "Tahlil", TrendingUp],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = productView === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setProductView(key);
                  }}
                  className="relative z-10 flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold transition-colors"
                >
                  {active && (
                    <motion.span
                      layoutId="admin-prod-subtab"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[var(--app-ink)] shadow-sm"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex items-center gap-1.5 ${
                      active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* --------------------------------------------------------------- */}
          {/* SUB-VIEW 1: DO'KON KO'RINISHI (MIJOZLARGA KO'RINADIGAN VITRINA) */}
          {/* --------------------------------------------------------------- */}
          {productView === "storefront" && (
            <div className="space-y-3.5">
              {/* Quick Actions Bar: Add Product + Manage Categories */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={openCreateStudio}
                  className="flex items-center justify-center gap-1.5 rounded-2xl blossom-hero specular-rim py-3 text-xs font-extrabold text-white shadow-md active:scale-95 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tovar joylash</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setCatFormOpen(false);
                    setCatDeleteId(null);
                    setCatError("");
                    setCatManagerOpen(true);
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-2xl card-surface py-3 text-xs font-extrabold active:scale-95 transition"
                >
                  <Layers className="w-4 h-4 text-[var(--app-primary)]" />
                  <span>Bo‘limlar ({cats.length})</span>
                </button>
              </div>

              {/* Search & Category Strip (Just like Shop) */}
              <div className="relative auth-input-glass rounded-2xl">
                <Search className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Do‘kon ko‘rinishida qidirish..."
                  className="w-full bg-transparent pl-10 pr-4 py-2.5 text-xs font-semibold outline-none"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setCatFilter(null);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                    catFilter === null
                      ? "bg-[var(--app-primary)] text-white"
                      : "card-surface text-[var(--app-muted)]"
                  }`}
                >
                  Barchasi ({products.length})
                </button>
                {cats.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setCatFilter(c.id);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                      catFilter === c.id
                        ? "bg-[var(--app-primary)] text-white"
                        : "card-surface text-[var(--app-muted)]"
                    }`}
                  >
                    {c.icon} {c.name} ({catCounts[c.id] || 0})
                  </button>
                ))}
              </div>

              {/* 2-COLUMN CUSTOMER STOREFRONT PREVIEW GRID */}
              {filteredProducts.length === 0 ? (
                <div className="card-surface rounded-[26px] p-8 text-center space-y-2">
                  <div className="text-sm font-extrabold">Bu bo‘limda tovar yo‘q</div>
                  <p className="text-xs text-[var(--app-muted)]">
                    «Tovar joylash» orqali birinchi mahsulotni qo‘shing
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {filteredProducts.map((p) => (
                    <div
                      key={p.id}
                      className="card-surface winter-card-frost overflow-hidden rounded-[24px] flex flex-col"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden">
                        <img
                          src={p.image_url}
                          alt={p.title}
                          onClick={() => {
                            hapticSelect();
                            setZoomedPhoto({ url: p.image_url, title: p.title });
                          }}
                          className="h-full w-full object-cover cursor-zoom-in"
                        />
                        {p.discount_percent > 0 && (
                          <span className="newyear-pill absolute left-2 top-2 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold text-white shadow">
                            -{p.discount_percent}%
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleProductFeatured(p)}
                          aria-label="Xit vitrina"
                          title="3D Vitrinada ko‘rsatish"
                          className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur-md shadow transition active:scale-90 ${
                            p.is_featured
                              ? "bg-amber-400 text-[#1f161a]"
                              : "bg-black/45 text-white/80"
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${p.is_featured ? "fill-current" : ""}`} />
                        </button>
                        <span
                          className={`absolute bottom-1.5 left-2 rounded-full px-2 py-0.5 text-[9px] font-extrabold backdrop-blur-md ${
                            p.stock === 0
                              ? "bg-red-500/90 text-white"
                              : p.stock <= 10
                              ? "bg-amber-500/90 text-white"
                              : "bg-black/55 text-white"
                          }`}
                        >
                          {p.stock === 0 ? "Tugagan" : `${p.stock} dona`}
                        </span>
                      </div>

                      <div className="p-3 flex flex-col flex-1 justify-between space-y-2">
                        <div>
                          <div className="text-[9.5px] font-bold text-[var(--app-muted)] truncate">
                            {p.category_name}
                          </div>
                          <h3 className="mt-0.5 text-xs font-extrabold leading-snug line-clamp-2">
                            {p.title}
                          </h3>
                        </div>

                        <div className="space-y-2">
                          <div>
                            <div className="text-xs font-extrabold text-[var(--app-primary)]">
                              {formatUZS(p.price_uzs)}
                            </div>
                            {p.old_price_uzs && p.old_price_uzs > p.price_uzs && (
                              <div className="text-[10px] text-[var(--app-muted)] line-through">
                                {formatUZS(p.old_price_uzs)}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditStudio(p)}
                            className="w-full inline-flex items-center justify-center gap-1 rounded-full soft-surface py-1.5 text-[11px] font-extrabold text-[var(--app-ink)] active:scale-95 transition"
                          >
                            <Pencil className="w-3 h-3 text-[var(--app-primary)]" />
                            <span>Tahrirlash</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* --------------------------------------------------------------- */}
          {/* SUB-VIEW 2: OMBOR BO'LIMI (ZAXIRA, QOLDIQ VA TEZKOR KIRIM)      */}
          {/* --------------------------------------------------------------- */}
          {productView === "warehouse" && (
            <div className="space-y-3.5">
              {/* 3 Warehouse KPI Bento Cards */}
              <div className="grid grid-cols-3 gap-2">
                <div className="card-surface rounded-[20px] p-3 text-center">
                  <div className="text-[10px] font-bold text-[var(--app-muted)]">Jami zaxira</div>
                  <div className="mt-0.5 text-base font-extrabold">
                    {productMetrics.totalUnits} ta
                  </div>
                </div>
                <div className="card-surface rounded-[20px] p-3 text-center">
                  <div className="text-[10px] font-bold text-[var(--app-muted)]">Ombor qiymati</div>
                  <div className="mt-0.5 text-xs font-extrabold text-[var(--app-primary)] truncate">
                    {Math.round(productMetrics.totalValueUzs / 1000000 * 10) / 10} mln
                  </div>
                </div>
                <div className="card-surface rounded-[20px] p-3 text-center">
                  <div className="text-[10px] font-bold text-[var(--app-muted)]">Kam / Tugagan</div>
                  <div className="mt-0.5 text-base font-extrabold text-amber-400">
                    {productMetrics.lowStockList.length + productMetrics.outOfStockList.length}
                  </div>
                </div>
              </div>

              {/* Warehouse Search & Stock Filters */}
              <div className="relative auth-input-glass rounded-2xl">
                <Search className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Omborda tovar qidirish..."
                  className="w-full bg-transparent pl-10 pr-4 py-2.5 text-xs font-semibold outline-none"
                />
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    ["all", `Barchasi (${products.length})`],
                    ["low", `Kam qolgan (${productMetrics.lowStockList.length})`],
                    ["out", `Tugagan (${productMetrics.outOfStockList.length})`],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setStockFilter(k);
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                      stockFilter === k
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                        : "card-surface text-[var(--app-muted)]"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {/* Warehouse Inventory Rows */}
              {filteredProducts.length === 0 ? (
                <div className="card-surface rounded-[24px] p-6 text-center text-xs text-[var(--app-muted)]">
                  Ushbu ombor filtrida tovar topilmadi
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredProducts.map((p) => {
                    const isConfirming = confirmDeleteId === p.id;
                    const stockBadge =
                      p.stock === 0
                        ? { text: "Tugagan", cls: "bg-red-500/18 text-red-400" }
                        : p.stock <= 10
                        ? { text: "Kam qoldi", cls: "bg-amber-500/18 text-amber-400" }
                        : { text: "Yetarli", cls: "bg-[var(--app-sage)]/18 text-[var(--app-sage)]" };

                    return (
                      <div
                        key={p.id}
                        className="card-surface rounded-[24px] p-3.5 space-y-3"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            src={p.image_url}
                            alt={p.title}
                            onClick={() => setZoomedPhoto({ url: p.image_url, title: p.title })}
                            className="h-14 w-14 rounded-2xl object-cover shrink-0 cursor-zoom-in"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold truncate">{p.title}</span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${stockBadge.cls}`}
                              >
                                {stockBadge.text}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--app-muted)]">
                              {p.category_name} • {formatUZS(p.price_uzs)}
                            </div>
                            <div className="mt-0.5 text-[10.5px] font-bold text-[var(--app-primary)]">
                              Qoldiq qiymati: {formatUZS(p.stock * p.price_uzs)}
                            </div>
                          </div>
                        </div>

                        {/* Fast Warehouse Restock Controls (-5, -1, count, +1, +10, Edit, Delete) */}
                        <div className="flex items-center justify-between gap-2 border-t border-[var(--app-border-subtle)] pt-2.5">
                          <div className="inline-flex items-center gap-1 rounded-full soft-surface p-1">
                            <button
                              type="button"
                              onClick={() => adjustProductStock(p, -5)}
                              className="h-7 rounded-full card-surface px-2 text-[10px] font-extrabold active:scale-90 transition"
                            >
                              -5
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustProductStock(p, -1)}
                              aria-label="1 kamaytirish"
                              className="flex h-7 w-7 items-center justify-center rounded-full card-surface active:scale-90 transition"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 text-xs font-extrabold">{p.stock}</span>
                            <button
                              type="button"
                              onClick={() => adjustProductStock(p, 1)}
                              aria-label="1 qo‘shish"
                              className="flex h-7 w-7 items-center justify-center rounded-full card-surface text-[var(--app-sage)] active:scale-90 transition"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustProductStock(p, 10)}
                              className="h-7 rounded-full bg-[var(--app-sage)]/18 px-2 text-[10px] font-extrabold text-[var(--app-sage)] active:scale-90 transition"
                            >
                              +10
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditStudio(p)}
                              aria-label="Tahrirlash"
                              className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-primary)]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                hapticSelect();
                                setConfirmDeleteId(isConfirming ? null : p.id);
                              }}
                              aria-label="O‘chirish"
                              className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/12 text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {isConfirming && (
                          <div className="flex items-center justify-between rounded-2xl bg-red-500/14 px-3.5 py-2.5 text-xs">
                            <span className="font-bold text-red-400">Tovar o‘chirilsinmi?</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-full card-surface px-3 py-1 font-bold"
                              >
                                Bekor
                              </button>
                              <button
                                type="button"
                                onClick={() => removeProductConfirmed(p.id)}
                                className="rounded-full bg-red-500 px-3 py-1 font-extrabold text-white"
                              >
                                Ha, o‘chirish
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* --------------------------------------------------------------- */}
          {/* SUB-VIEW 3: PROFESSIONAL BUXGALTERIYA & TOVARLAR TAHLILI        */}
          {/* --------------------------------------------------------------- */}
          {productView === "analytics" && (
            <div className="space-y-3.5">
              {/* PERIOD FILTER + 1-TAP EXCEL/CSV EXPORT */}
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex rounded-full card-surface p-1 text-[11px] font-extrabold">
                  {(
                    [
                      ["today", "Bugun"],
                      ["7d", "7 kun"],
                      ["30d", "30 kun"],
                      ["all", "Barchasi"],
                    ] as const
                  ).map(([key, lbl]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        hapticSelect();
                        setAccPeriod(key);
                      }}
                      className={`rounded-full px-2.5 py-1.5 transition ${
                        accPeriod === key
                          ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                          : "text-[var(--app-muted)]"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    hapticImpact("medium");
                    downloadAccountingCsv({
                      periodLabel: accountingData.periodLabel,
                      taxRate: accSettings.taxRate,
                      grossRevenue: accountingData.grossRevenue,
                      cogs: accountingData.cogs,
                      grossProfit: accountingData.grossProfit,
                      grossMarginPct: accountingData.grossMarginPct,
                      totalExpenses: accountingData.totalExpenses,
                      taxAmount: accountingData.taxAmount,
                      netProfit: accountingData.netProfit,
                      netMarginPct: accountingData.netMarginPct,
                      inventoryCostValue: accountingData.inventoryCostValue,
                      inventoryRetailValue: accountingData.inventoryRetailValue,
                      inventoryPotentialProfit: accountingData.inventoryPotentialProfit,
                      skuRows: accountingData.skuRows,
                      expenses: accountingData.periodExpenses,
                    });
                    flashNotice("Excel (.CSV) buxgalteriya hisoboti yuklab olindi!");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-sage)]/18 px-3 py-2 text-[11px] font-extrabold text-[var(--app-sage)] active:scale-95 transition shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel</span>
                </button>
              </div>

              {/* 1. HERO P&L (FOYDA VA ZARAR HISOBOTI) */}
              <section className="relative overflow-hidden rounded-[28px] blossom-hero specular-rim p-4 text-white space-y-3.5">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/18 blur-2xl" />

                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-white/85">
                      <Calculator className="w-3.5 h-3.5" />
                      <span>Sof Foyda ({accountingData.periodLabel})</span>
                    </div>
                    <div className="mt-1 text-[26px] font-extrabold tracking-tight leading-none">
                      {accountingData.netProfit < 0 ? "−" : ""}
                      {formatUZS(Math.abs(accountingData.netProfit))}
                    </div>
                  </div>
                  <span className="rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-extrabold backdrop-blur-md">
                    Rentabellik: {accountingData.netMarginPct}%
                  </span>
                </div>

                {/* P&L Waterfall Ledger */}
                <div className="relative rounded-2xl bg-black/18 backdrop-blur-md p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-white/80">
                      Yalpi tushum ({accountingData.ordersCount} buyurtma,{" "}
                      {accountingData.totalUnitsSold} dona)
                    </span>
                    <span className="font-extrabold">
                      {formatUZS(accountingData.grossRevenue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/80">− Tovarlar tannarxi (COGS)</span>
                    <span className="font-bold text-white/95">
                      −{formatUZS(accountingData.cogs)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-white/15 pt-1.5">
                    <span className="font-bold text-white/90">
                      = Yalpi foyda ({accountingData.grossMarginPct}% marja)
                    </span>
                    <span className="font-extrabold">
                      {formatUZS(accountingData.grossProfit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/80">− Operatsion xarajatlar (OPEX)</span>
                    <span className="font-bold text-white/95">
                      −{formatUZS(accountingData.totalExpenses)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-white/80">
                      − Soliq ({accSettings.taxRate}%)
                    </span>
                    <span className="font-bold text-white/95">
                      −{formatUZS(accountingData.taxAmount)}
                    </span>
                  </div>
                </div>

                {/* Tax Regime & Default Tannarx Quick Switchers */}
                <div className="relative space-y-2 pt-0.5">
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-bold text-white/85">Soliq rejimi:</span>
                    <div className="flex gap-1">
                      {TAX_REGIMES.map((tr) => (
                        <button
                          key={tr.rate}
                          type="button"
                          onClick={() => updateAccSettings({ taxRate: tr.rate })}
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                            accSettings.taxRate === tr.rate
                              ? "bg-white text-[#6a2844] shadow-sm"
                              : "bg-white/16 text-white/90"
                          }`}
                        >
                          {tr.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-bold text-white/85">
                      Tannarx kiritilmaganlar ({products.length - accountingData.exactCostCount} ta):
                    </span>
                    <div className="flex gap-1">
                      {[50, 60, 70].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => updateAccSettings({ defaultCostRatio: ratio })}
                          className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold transition ${
                            accSettings.defaultCostRatio === ratio
                              ? "bg-white text-[#6a2844]"
                              : "bg-white/16 text-white/90"
                          }`}
                        >
                          {ratio}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </section>

              {/* 2. OMBOR BALANSI VA KAPITAL (INVENTORY VALUATION) */}
              <section className="card-surface rounded-[26px] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                      <Coins className="w-4 h-4 text-[var(--app-primary)]" />
                      <span>Ombor Balansi va Kapital</span>
                    </h3>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      Omborda muzlagan mablag‘ va kutilayotgan foyda
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--app-sage)]/16 px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--app-sage)]">
                    ROI +{accountingData.inventoryRoiPct}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl soft-surface p-2.5">
                    <div className="text-[9.5px] font-bold text-[var(--app-muted)]">
                      Tannarx (Kapital)
                    </div>
                    <div className="mt-1 text-xs font-extrabold">
                      {Math.round(accountingData.inventoryCostValue / 1000).toLocaleString("ru-RU")}k
                    </div>
                  </div>
                  <div className="rounded-2xl soft-surface p-2.5">
                    <div className="text-[9.5px] font-bold text-[var(--app-muted)]">
                      Chakana qiymat
                    </div>
                    <div className="mt-1 text-xs font-extrabold text-[var(--app-primary)]">
                      {Math.round(accountingData.inventoryRetailValue / 1000).toLocaleString("ru-RU")}k
                    </div>
                  </div>
                  <div className="rounded-2xl soft-surface p-2.5">
                    <div className="text-[9.5px] font-bold text-[var(--app-muted)]">
                      Kutilayotgan foyda
                    </div>
                    <div className="mt-1 text-xs font-extrabold text-[var(--app-sage)]">
                      +{Math.round(accountingData.inventoryPotentialProfit / 1000).toLocaleString("ru-RU")}k
                    </div>
                  </div>
                </div>
              </section>

              {/* 3. KASSA VA TO‘LOV USULLARI BALANSI (CASHFLOW) */}
              <section className="card-surface rounded-[26px] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-[var(--app-primary)]" />
                      <span>Kassa (To‘lov usullari)</span>
                    </h3>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      Naqd, karta, Click va Payme bo‘yicha tushumlar
                    </p>
                  </div>
                  <span className="text-[11px] font-bold text-[var(--app-muted)]">
                    {accountingData.ordersCount} ta chek
                  </span>
                </div>

                {accountingData.cashflowByMethod.length === 0 ? (
                  <div className="rounded-2xl soft-surface p-3.5 text-center text-xs text-[var(--app-muted)]">
                    Tanlangan davrda hali buyurtmalar yo‘q
                  </div>
                ) : (
                  <div className="space-y-2">
                    {accountingData.cashflowByMethod.map((pm) => (
                      <div key={pm.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold">
                            {pm.label}{" "}
                            <span className="text-[10.5px] font-semibold text-[var(--app-muted)]">
                              ({pm.count} ta)
                            </span>
                          </span>
                          <span className="font-extrabold text-[var(--app-primary)]">
                            {formatUZS(pm.amount)} ({pm.percent}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full soft-surface">
                          <div
                            className="h-full rounded-full blossom-hero transition-all duration-500"
                            style={{ width: `${Math.max(8, pm.percent)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 4. OPERATSION XARAJATLAR JURNALI (OPEX) */}
              <section className="card-surface rounded-[26px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-[var(--app-primary)]" />
                      <span>Xarajatlar Jurnali (OPEX)</span>
                    </h3>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      Jami: {formatUZS(accountingData.totalExpenses)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setExpFormOpen((v) => !v);
                    }}
                    className="inline-flex items-center gap-1 rounded-full blossom-hero px-3 py-1.5 text-[11px] font-extrabold text-white active:scale-95 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Xarajat</span>
                  </button>
                </div>

                {expFormOpen && (
                  <form
                    noValidate
                    onSubmit={handleAddExpense}
                    className="rounded-2xl soft-surface p-3 space-y-2.5"
                  >
                    <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                      {EXPENSE_CATEGORIES.map((ec) => (
                        <button
                          key={ec.id}
                          type="button"
                          onClick={() => setExpCategory(ec.id)}
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold transition ${
                            expCategory === ec.id
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                              : "card-surface text-[var(--app-muted)]"
                          }`}
                        >
                          {ec.emoji} {ec.label}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={expTitle}
                        onChange={(e) => setExpTitle(e.target.value)}
                        placeholder="Izoh (masalan: Instagram target)"
                        className="auth-input-glass rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                      />
                      <input
                        type="number"
                        value={expAmount}
                        onChange={(e) => setExpAmount(e.target.value)}
                        placeholder="Summa (so‘m)"
                        className="auth-input-glass rounded-xl px-3 py-2 text-xs font-extrabold outline-none"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setExpFormOpen(false)}
                        className="flex-1 rounded-full card-surface py-2 text-[11px] font-bold text-[var(--app-muted)]"
                      >
                        Bekor
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="flex-[1.5] rounded-full blossom-hero py-2 text-[11px] font-extrabold text-white"
                      >
                        Jurnalga saqlash
                      </button>
                    </div>
                  </form>
                )}

                {accountingData.periodExpenses.length === 0 ? (
                  <div className="rounded-2xl soft-surface p-3 text-center text-[11.5px] text-[var(--app-muted)]">
                    Reklama, qadoqlash yoki kuryer xarajatlarini kiriting — sof foydadan avtomatik ayriladi
                  </div>
                ) : (
                  <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                    {accountingData.periodExpenses.map((ex) => {
                      const meta = EXPENSE_CATEGORIES.find((c) => c.id === ex.category);
                      return (
                        <div
                          key={ex.id}
                          className="flex items-center justify-between gap-2 rounded-2xl soft-surface px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">
                              {meta?.emoji || "🧾"} {ex.title}
                            </div>
                            <div className="text-[10px] text-[var(--app-muted)]">
                              {meta?.label || ex.category} • {ex.date_iso}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-xs font-extrabold text-red-400">
                              −{formatUZS(ex.amount_uzs)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteExpense(ex.id)}
                              aria-label="Xarajatni o‘chirish"
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/12 text-red-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* 5. MAHSULOTLAR RENTABELLIK JADVALI (UNIT ECONOMICS + INLINE TANNARX) */}
              <section className="card-surface rounded-[26px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold">Mahsulotlar foyda jadvali (SKU)</h3>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      Aniq tannarx kiritilgan: {accountingData.exactCostCount}/{products.length} ta
                    </p>
                  </div>
                  <TrendingUp className="w-4 h-4 text-[var(--app-primary)]" />
                </div>

                <div className="space-y-2 max-h-80 overflow-y-auto pr-0.5">
                  {accountingData.skuRows.map((row) => {
                    const isEditingCost = inlineCostEdit?.id === row.id;
                    return (
                      <div
                        key={row.id}
                        className="rounded-2xl soft-surface p-3 space-y-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={row.image_url}
                            alt={row.title}
                            className="h-10 w-10 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-extrabold truncate">{row.title}</span>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                                  row.marginPct >= 30
                                    ? "bg-[var(--app-sage)]/18 text-[var(--app-sage)]"
                                    : row.marginPct >= 15
                                    ? "bg-amber-500/18 text-amber-400"
                                    : "bg-red-500/15 text-red-400"
                                }`}
                              >
                                Marja {row.marginPct}%
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10.5px] text-[var(--app-muted)]">
                              <span>Sotuv: <strong>{formatUZS(row.price)}</strong></span>
                              <span>•</span>
                              <span>
                                Tannarx: <strong>{formatUZS(row.cost)}</strong>
                                {!row.isExactCost && " (taxminiy)"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[var(--app-border-subtle)] pt-2 text-[10.5px]">
                          <div>
                            <span className="text-[var(--app-muted)]">1 dona foyda: </span>
                            <strong
                              className={
                                row.unitProfit >= 0 ? "text-[var(--app-sage)]" : "text-red-400"
                              }
                            >
                              {row.unitProfit >= 0 ? "+" : ""}
                              {formatUZS(row.unitProfit)}
                            </strong>
                            {row.soldQty > 0 && (
                              <span className="ml-1.5 text-[var(--app-primary)] font-bold">
                                ({row.soldQty} ta sotildi)
                              </span>
                            )}
                          </div>

                          {isEditingCost ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                value={inlineCostEdit.value}
                                onChange={(e) =>
                                  setInlineCostEdit({ id: row.id, value: e.target.value })
                                }
                                placeholder="Tannarx"
                                className="w-24 auth-input-glass rounded-lg px-2 py-1 text-[11px] font-extrabold outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => saveInlineCostPrice(row.id, inlineCostEdit.value)}
                                className="rounded-lg bg-[var(--app-sage)] px-2 py-1 text-[10.5px] font-extrabold text-white"
                              >
                                OK
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setInlineCostEdit({
                                  id: row.id,
                                  value: String(row.cost),
                                })
                              }
                              className="rounded-full card-surface px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-primary)]"
                            >
                              {row.isExactCost ? "Tannarxni o‘zgartirish" : "+ Aniq tannarx"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* 6. CATEGORY BREAKDOWN BAR CHART */}
              <section className="card-surface rounded-[26px] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-extrabold">Bo‘limlar bo‘yicha taqsimot</h3>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      Kategoriyalardagi tovarlar soni va chakana qiymati
                    </p>
                  </div>
                  <Layers className="w-4 h-4 text-[var(--app-primary)]" />
                </div>

                <div className="space-y-2.5">
                  {productMetrics.byCategory.map((row) => (
                    <div key={row.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-extrabold truncate pr-2">
                          {row.icon} {row.name}
                        </span>
                        <span className="shrink-0 text-[11px] font-bold text-[var(--app-muted)]">
                          {row.count} xil • {row.units} dona ({row.percent}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full soft-surface">
                        <div
                          className="h-full rounded-full blossom-hero transition-all duration-500"
                          style={{ width: `${Math.max(row.count > 0 ? 8 : 0, row.percent)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 7. URGENT LOW STOCK ALERTS */}
              {(productMetrics.outOfStockList.length > 0 ||
                productMetrics.lowStockList.length > 0) && (
                <section className="card-surface rounded-[26px] p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-400">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Tez tugayotgan tovarlar</span>
                  </div>
                  <div className="space-y-2">
                    {[...productMetrics.outOfStockList, ...productMetrics.lowStockList].map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-2xl soft-surface p-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{p.title}</div>
                          <div className="text-[10.5px] font-bold text-amber-400">
                            Qoldiq: {p.stock} dona
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => adjustProductStock(p, 10)}
                          className="shrink-0 rounded-full bg-[var(--app-sage)]/18 px-3 py-1.5 text-[11px] font-extrabold text-[var(--app-sage)] active:scale-95 transition"
                        >
                          +10 qo‘shish
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: SMART GUIDED ORDERS PIPELINE (1-TAP NEXT ACTION WORKFLOW)      */}
      {/* ===================================================================== */}
      {!loadingInitial && section === "orders" && (
        <motion.div
          key="sec-orders"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-4"
        >
          {/* SOURCE SWITCH: SHOP ORDERS VS SNOWFLAKE REWARD GIFTS */}
          <div className="grid grid-cols-2 gap-1.5 rounded-full card-surface p-1 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setOrderSource("shop");
              }}
              className={`rounded-full py-2 transition ${
                orderSource === "shop"
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              Do‘kon xaridlari ({orders.length})
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setOrderSource("rewards");
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full py-2 transition ${
                orderSource === "rewards"
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>Qor sovg‘alar ({rewardOrders.length})</span>
            </button>
          </div>

          {orderSource === "shop" ? (
            <>
              {/* 4 CLEAR PIPELINE STAGES */}
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    ["all", "Barchasi", orders.length],
                    ["pending", "Yangi", newOrdersCount],
                    ["delivering", "Yo‘lda", deliveringOrdersCount],
                    ["completed", "Yetkazildi", completedOrdersCount],
                  ] as const
                ).map(([k, lbl, cnt]) => {
                  const active = orderFilter === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        hapticSelect();
                        setOrderFilter(k);
                      }}
                      className={`rounded-2xl p-2.5 text-center transition ${
                        active
                          ? "blossom-hero text-white shadow-md"
                          : "card-surface text-[var(--app-muted)]"
                      }`}
                    >
                      <div className="text-base font-extrabold leading-none">{cnt}</div>
                      <div className="mt-1 text-[10.5px] font-bold truncate">{lbl}</div>
                    </button>
                  );
                })}
              </div>

              {/* SEARCH BAR */}
              <div className="relative auth-input-glass rounded-2xl">
                <Search className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Buyurtma raqami, mijoz ismi yoki telefoni..."
                  className="w-full bg-transparent pl-10 pr-4 py-3 text-xs font-semibold outline-none"
                />
              </div>

              {/* ORDER CARDS */}
              {filteredOrders.length === 0 ? (
                <div className="card-surface rounded-[28px] p-8 text-center space-y-2">
                  <Package className="w-8 h-8 mx-auto text-[var(--app-muted)]" />
                  <div className="text-sm font-extrabold">Buyurtmalar topilmadi</div>
                  <p className="text-xs text-[var(--app-muted)]">
                    Yangi buyurtmalar tushishi bilan shu yerda ko‘rinadi
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredOrders.map((ord) => {
                    const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.accepted;
                    const manualOpen = manualStatusOrderId === ord.id;

                    return (
                      <div
                        key={ord.id}
                        className="card-surface rounded-[28px] p-4 space-y-3.5"
                      >
                        {/* 1. ORDER NUMBER + STATUS BADGE */}
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-sm font-extrabold">#{ord.order_number}</div>
                            <div className="inline-flex items-center gap-1 text-[11px] text-[var(--app-muted)]">
                              <Clock className="w-3 h-3" />
                              <span>{formatRelativeTime(ord.created_at)}</span>
                            </div>
                          </div>
                          <span
                            className={`rounded-full px-3 py-1 text-[11px] font-extrabold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        {/* 2. CUSTOMER & 1-TAP CALL BOX */}
                        <div className="rounded-2xl soft-surface p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[13px] font-extrabold truncate">
                                {ord.customer_name}
                              </div>
                              <div className="text-xs font-bold text-[var(--app-primary)]">
                                {ord.customer_phone}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <a
                                href={`tel:${ord.customer_phone}`}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--app-sage)]/18 px-3.5 py-2 text-xs font-extrabold text-[var(--app-sage)] active:scale-95 transition"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>Qo‘ng‘iroq</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => copyText(ord.customer_phone, "Telefon raqam")}
                                aria-label="Nusxalash"
                                className="flex h-9 w-9 items-center justify-center rounded-full card-surface text-[var(--app-muted)]"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-start gap-1.5 text-xs text-[var(--app-muted)] pt-0.5">
                            <MapPin className="w-3.5 h-3.5 shrink-0 text-[var(--app-primary)] mt-0.5" />
                            <span>
                              <strong>{ZONE_LABELS[ord.delivery_zone] || ord.delivery_zone}:</strong>{" "}
                              {ord.delivery_address}
                            </span>
                          </div>

                          {ord.note && (
                            <div className="rounded-xl bg-amber-500/12 px-3 py-2 text-xs font-semibold text-amber-400">
                              Mijoz izohi: “{ord.note}”
                            </div>
                          )}
                        </div>

                        {/* 3. ALWAYS-VISIBLE VISUAL ITEMS RECEIPT */}
                        <div className="rounded-2xl soft-surface p-3.5 space-y-2">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                            Nima buyurtma qilindi ({ord.items.length} xil):
                          </div>

                          <div className="space-y-1.5">
                            {ord.items.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-semibold leading-snug">
                                  <strong className="text-[var(--app-primary)]">
                                    {item.quantity} ×
                                  </strong>{" "}
                                  {item.product_title}
                                </span>
                                <span className="font-extrabold shrink-0">
                                  {formatUZS(item.line_total_uzs)}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="border-t border-[var(--app-border-subtle)] pt-2 flex items-center justify-between">
                            <span className="inline-flex items-center gap-1 rounded-full card-surface px-2.5 py-1 text-[11px] font-bold text-[var(--app-muted)]">
                              <CreditCard className="w-3 h-3 text-[var(--app-primary)]" />
                              {PAYMENT_LABELS[ord.payment_method] || ord.payment_method}
                            </span>

                            <div className="text-right">
                              <div className="text-[10px] text-[var(--app-muted)]">Jami to‘lov</div>
                              <div className="text-base font-extrabold text-[var(--app-primary)]">
                                {formatUZS(ord.total_uzs)}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* 4. SMART 1-TAP PRIMARY NEXT ACTION BUTTON */}
                        <div className="space-y-2">
                          {meta.nextKey && meta.nextLabel && (
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => changeOrderStatus(ord.id, meta.nextKey!)}
                                className="flex-1 flex items-center justify-center gap-2 rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white shadow-md active:scale-[0.98] transition"
                              >
                                {meta.nextKey === "delivering" ? (
                                  <Truck className="w-4 h-4" />
                                ) : (
                                  <Check className="w-4 h-4" />
                                )}
                                <span>{meta.nextLabel}</span>
                              </button>

                              {ord.status === "accepted" && (
                                <button
                                  type="button"
                                  onClick={() => changeOrderStatus(ord.id, "cancelled")}
                                  className="rounded-full bg-red-500/14 px-4 py-3 text-xs font-extrabold text-red-400 active:scale-95 transition"
                                >
                                  Bekor
                                </button>
                              )}
                            </div>
                          )}

                          {/* Optional Manual Status Switcher */}
                          <button
                            type="button"
                            onClick={() =>
                              setManualStatusOrderId(manualOpen ? null : ord.id)
                            }
                            className="w-full flex items-center justify-center gap-1 text-[11px] font-bold text-[var(--app-muted)] py-1"
                          >
                            <span>Holatni qo‘lda tanlash</span>
                            {manualOpen ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {manualOpen && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {[
                                ["accepted", "Yangi"],
                                ["confirmed", "Tasdiqlandi"],
                                ["preparing", "Tayyorlanmoqda"],
                                ["delivering", "Yo‘lda"],
                                ["completed", "Yetkazildi"],
                                ["cancelled", "Bekor qilindi"],
                              ].map(([stKey, stLabel]) => (
                                <button
                                  key={stKey}
                                  type="button"
                                  onClick={() => changeOrderStatus(ord.id, stKey)}
                                  className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                                    ord.status === stKey
                                      ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                                      : "soft-surface text-[var(--app-muted)]"
                                  }`}
                                >
                                  {stLabel}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            /* SNOWFLAKE REWARD GIFT ORDERS */
            <div className="space-y-3">
              {rewardOrders.length === 0 ? (
                <div className="card-surface rounded-[28px] p-8 text-center space-y-2">
                  <Snowflake className="w-8 h-8 mx-auto text-[var(--app-primary)]" />
                  <div className="text-sm font-extrabold">Qor parcha sovg‘a buyurtmalari yo‘q</div>
                  <p className="text-xs text-[var(--app-muted)]">
                    Onalar yig‘gan qor parchalariga sovg‘a olsa, shu yerda chiqadi
                  </p>
                </div>
              ) : (
                rewardOrders.map((ro) => (
                  <div
                    key={ro.id}
                    className="card-surface winter-card-frost rounded-[26px] p-4 space-y-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold">
                        #{ro.id} • {ro.customerName}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 font-extrabold text-[var(--app-primary)]">
                        <Snowflake className="w-3.5 h-3.5" /> {ro.costSnowflakes}
                      </span>
                    </div>

                    <div className="text-[13px] font-extrabold">{ro.title}</div>

                    <div className="rounded-2xl soft-surface p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold">{ro.customerPhone}</span>
                        <a
                          href={`tel:${ro.customerPhone}`}
                          className="rounded-full bg-[var(--app-sage)]/18 px-3 py-1 font-extrabold text-[var(--app-sage)]"
                        >
                          Qo‘ng‘iroq
                        </a>
                      </div>
                      <div className="text-[var(--app-muted)]">Manzil: {ro.deliveryAddress}</div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {["Qabul qilindi", "Tayyorlanmoqda", "Yetkazilmoqda", "Topshirildi"].map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => changeRewardOrderStatus(ro.id, st)}
                            className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                              ro.status === st
                                ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                                : "soft-surface text-[var(--app-muted)]"
                            }`}
                          >
                            {st}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: SYSTEM, BACKUP & COMMUNITY MODERATION                          */}
      {/* ===================================================================== */}
      {!loadingInitial && section === "system" && (
        <motion.div
          key="sec-system"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 space-y-4"
        >
          {/* CLOUD SYNC STATUS BADGE */}
          <section className="card-surface rounded-[24px] p-3.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-extrabold">Google Firebase Cloud</div>
              <div className="text-[11px] text-[var(--app-muted)]">
                {isFirebaseConfigured()
                  ? "Ulangan • Barcha rasm va tovarlar hamma mijozlarda avtomatik yangilanadi"
                  : "Lokal rejim • Vercel Environment Variables ga Firebase kalitlarini kiriting"}
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                isFirebaseConfigured()
                  ? "bg-[var(--app-sage)]/18 text-[var(--app-sage)]"
                  : "bg-amber-500/18 text-amber-400"
              }`}
            >
              {isFirebaseConfigured() ? "✓ Faol" : "Lokal"}
            </span>
          </section>

          {/* 0. SELLER TELEGRAM PROFILE SETTING */}
          <section className="card-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[var(--app-primary)]" />
                <h3 className="text-sm font-extrabold">Sotuvchi Telegram profili</h3>
              </div>
              <span className="text-[11px] font-bold text-[var(--app-sage)]">
                @{getSellerTelegramUsername()}
              </span>
            </div>

            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              Mijozlar mahsulot ichidagi aloqa tugmasini bosganda aynan sizning Telegram
              profilingizga o‘tadi.
            </p>

            <div className="flex gap-2">
              <input
                value={sellerTgInput}
                onChange={(e) => setSellerTgInput(e.target.value)}
                placeholder="@username (masalan: @malika_shop)"
                className="flex-1 min-w-0 auth-input-glass rounded-2xl px-3.5 py-2.5 text-xs font-bold outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const saved = saveSellerTelegramUsername(sellerTgInput);
                  setSellerTgInput(saved);
                  hapticNotify("success");
                  flashNotice(`Telegram profil saqlandi: @${saved}`);
                }}
                className="shrink-0 rounded-full blossom-hero specular-rim px-4 py-2.5 text-xs font-extrabold text-white active:scale-95 transition"
              >
                Saqlash
              </button>
            </div>
          </section>

          {/* 1. BACKUP & EXPORT */}
          <section className="card-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[var(--app-primary)]" />
                <h3 className="text-sm font-extrabold">Ma’lumotlar bazasi zaxirasi</h3>
              </div>
              <span className="text-xs text-[var(--app-muted)]">{backups.length} ta</span>
            </div>

            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              Barcha mahsulotlar, buyurtmalar va mijozlar ro‘yxatini zaxiralang yoki telefoningizga{" "}
              <strong>.JSON</strong> fayl sifatida yuklab oling.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={runBackup}
                className="rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white active:scale-95 transition"
              >
                Zaxira yaratish
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={downloadJsonBackup}
                className="inline-flex items-center justify-center gap-1.5 rounded-full soft-surface py-3 text-xs font-extrabold text-[var(--app-ink)] active:scale-95 transition"
              >
                <Download className="w-4 h-4 text-[var(--app-primary)]" />
                <span>JSON yuklash</span>
              </button>
            </div>
          </section>

          {/* 2. COMMUNITY POSTS MODERATION */}
          <section className="card-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[var(--app-primary)]" />
                <h3 className="text-sm font-extrabold">Onalar postlari nazorati</h3>
              </div>
              <span className="text-xs text-[var(--app-muted)]">{communityPosts.length} ta</span>
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-0.5">
              {communityPosts.map((cp) => {
                const confirming = confirmPostDeleteId === cp.id;
                return (
                  <div key={cp.id} className="rounded-2xl soft-surface p-3 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold">
                        {cp.authorName} •{" "}
                        <span className="text-[var(--app-primary)]">{cp.category}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmPostDeleteId(confirming ? null : cp.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/12 text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="font-bold">{cp.title}</div>
                    <div className="text-[11px] text-[var(--app-muted)] line-clamp-2">
                      {cp.content}
                    </div>
                    {confirming && (
                      <div className="flex items-center justify-between rounded-xl bg-red-500/14 px-3 py-2">
                        <span className="font-bold text-red-400">Post o‘chirilsinmi?</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmPostDeleteId(null)}
                            className="rounded-full card-surface px-2.5 py-1 font-bold"
                          >
                            Yo‘q
                          </button>
                          <button
                            type="button"
                            onClick={() => removeCommunityPostAdmin(cp.id)}
                            className="rounded-full bg-red-500 px-2.5 py-1 font-extrabold text-white"
                          >
                            Ha
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. AI NEWS MODERATION */}
          <section className="card-surface rounded-[28px] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[var(--app-primary)]" />
                <h3 className="text-sm font-extrabold">AI Yangiliklar</h3>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={collectNews}
                className="inline-flex items-center gap-1.5 rounded-full soft-surface px-3 py-1.5 text-xs font-extrabold text-[var(--app-primary)]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
                <span>Yangilash</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {newsList.slice(0, 6).map((n) => (
                <div key={n.id} className="rounded-2xl soft-surface p-3 text-xs space-y-2">
                  <div className="flex justify-between text-[11px]">
                    <span className="font-bold text-[var(--app-muted)]">{n.source_name}</span>
                    <span className="font-extrabold uppercase text-[var(--app-primary)]">
                      {n.verification_status}
                    </span>
                  </div>
                  <div className="font-extrabold leading-snug">{n.title_uz}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => reviewNews(n.id, "approve")}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--app-sage)]/16 py-2 font-extrabold text-[var(--app-sage)]"
                    >
                      <Check className="w-3.5 h-3.5" /> Tasdiqlash
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewNews(n.id, "reject")}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-red-500/12 py-2 font-extrabold text-red-400"
                    >
                      <Ban className="w-3.5 h-3.5" /> Rad etish
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </motion.div>
      )}

      {/* ===================================================================== */}
      {/* ===================================================================== */}
      {/* CATEGORY STUDIO MODAL (CREATE / RENAME / ICON / REORDER / SAFE DELETE) */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {catManagerOpen && (
          <div className="fixed inset-0 z-[55] flex items-end justify-center bg-black/65 backdrop-blur-sm p-2.5">
            <motion.div
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              className="w-full max-w-md max-h-[92vh] overflow-y-auto auth-glass-shell winter-card-frost rounded-[32px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
                    Kategoriyalar studiyasi
                  </div>
                  <h2 className="text-lg font-extrabold">Do‘kon bo‘limlari</h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCatManagerOpen(false);
                    setCatFormOpen(false);
                    setCatDeleteId(null);
                  }}
                  aria-label="Yopish"
                  className="flex h-9 w-9 items-center justify-center rounded-full soft-surface"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* CREATE / EDIT FORM WITH LIVE PREVIEW */}
              {catFormOpen ? (
                <div className="card-surface rounded-[24px] p-4 space-y-3">
                  <div className="text-xs font-extrabold">
                    {catEditId ? "Kategoriyani tahrirlash" : "Yangi kategoriya qo‘shish"}
                  </div>

                  {/* Live preview chip as shoppers will see it */}
                  <div className="flex items-center gap-3 rounded-2xl soft-surface p-3">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl blossom-hero text-2xl shadow-md">
                      {catIcon || "🛍️"}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-extrabold truncate">
                        {catName.trim() || "Kategoriya nomi"}
                      </div>
                      <div className="text-[11px] text-[var(--app-muted)] truncate">
                        {catDesc.trim() || "Qisqa tavsif do‘konda shu yerda ko‘rinadi"}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[var(--app-muted)]">
                      Kategoriya nomi *
                    </label>
                    <input
                      value={catName}
                      onChange={(e) => setCatName(e.target.value)}
                      placeholder="Masalan: Qishki kiyimlar"
                      className="w-full auth-input-glass rounded-2xl px-3.5 py-3 text-[13px] font-semibold outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[var(--app-muted)]">
                      Qisqa tavsif (ixtiyoriy)
                    </label>
                    <input
                      value={catDesc}
                      onChange={(e) => setCatDesc(e.target.value)}
                      placeholder="Masalan: Issiq va yumshoq mavsumiy kiyimlar"
                      className="w-full auth-input-glass rounded-2xl px-3.5 py-2.5 text-xs outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-[var(--app-muted)]">Belgisi</label>
                    <div className="grid grid-cols-9 gap-1.5">
                      {[
                        "👶", "🧸", "🧴", "🌷", "🤰", "🏡", "📚", "🍼", "👗",
                        "🎀", "🛁", "🍎", "🧣", "🎁", "🧶", "🛍️", "✨", "❄️",
                      ].map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setCatIcon(ic);
                          }}
                          className={`flex aspect-square items-center justify-center rounded-xl text-lg transition ${
                            catIcon === ic
                              ? "bg-[var(--app-primary)]/25 ring-2 ring-[var(--app-primary)]"
                              : "soft-surface"
                          }`}
                        >
                          {ic}
                        </button>
                      ))}
                    </div>
                  </div>

                  {catError && (
                    <div className="rounded-xl bg-red-500/14 px-3 py-2 text-[11px] font-bold text-red-400">
                      {catError}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCatFormOpen(false);
                        setCatEditId(null);
                        setCatError("");
                      }}
                      className="flex-1 rounded-full soft-surface py-3 text-xs font-extrabold text-[var(--app-muted)]"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={saveCategory}
                      className="flex-[1.6] rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white active:scale-95 transition disabled:opacity-60"
                    >
                      {busy ? "Saqlanmoqda..." : catEditId ? "O‘zgarishlarni saqlash" : "Kategoriyani qo‘shish"}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={openCatCreate}
                  className="w-full flex items-center justify-center gap-2 rounded-full blossom-hero specular-rim py-3.5 text-[13px] font-extrabold text-white shadow-lg active:scale-[0.98] transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Yangi kategoriya qo‘shish</span>
                </button>
              )}

              {!catFormOpen && catError && (
                <div className="rounded-xl bg-red-500/14 px-3 py-2 text-[11px] font-bold text-red-400">
                  {catError}
                </div>
              )}

              {/* CATEGORY LIST WITH REORDER / EDIT / SAFE DELETE */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold text-[var(--app-muted)]">
                  Do‘konda shu tartibda ko‘rinadi — ↑ ↓ tugmalari bilan joyini o‘zgartiring
                </div>

                {cats.map((c, idx) => {
                  const count = catCounts[c.id] || 0;
                  const deleting = catDeleteId === c.id;
                  const others = cats.filter((o) => o.id !== c.id);
                  return (
                    <div key={c.id} className="card-surface rounded-[22px] p-3 space-y-2.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex flex-col gap-0.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveCategory(idx, -1)}
                            aria-label="Yuqoriga"
                            className="flex h-6 w-6 items-center justify-center rounded-lg soft-surface disabled:opacity-30"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === cats.length - 1}
                            onClick={() => moveCategory(idx, 1)}
                            aria-label="Pastga"
                            className="flex h-6 w-6 items-center justify-center rounded-lg soft-surface disabled:opacity-30"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl soft-surface text-xl">
                          {c.icon}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-extrabold truncate">{c.name}</div>
                          <div className="text-[10.5px] text-[var(--app-muted)] truncate">
                            {count} ta mahsulot{c.description ? ` • ${c.description}` : ""}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openCatEdit(c)}
                            aria-label="Tahrirlash"
                            className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-primary)]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={cats.length <= 1}
                            onClick={() => {
                              hapticSelect();
                              setCatError("");
                              setCatMoveTo(null);
                              setCatDeleteId(deleting ? null : c.id);
                            }}
                            aria-label="O‘chirish"
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-red-500/12 text-red-400 disabled:opacity-30"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* SAFE DELETE WITH PRODUCT MIGRATION */}
                      {deleting && (
                        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-3 space-y-2.5 text-xs">
                          {count > 0 ? (
                            <>
                              <div className="font-bold text-red-400">
                                Bu bo‘limda {count} ta mahsulot bor. Ularni qaysi bo‘limga ko‘chiramiz?
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {others.map((o) => (
                                  <button
                                    key={o.id}
                                    type="button"
                                    onClick={() => {
                                      hapticSelect();
                                      setCatMoveTo(o.id);
                                    }}
                                    className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
                                      catMoveTo === o.id
                                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                                        : "card-surface text-[var(--app-muted)]"
                                    }`}
                                  >
                                    {o.icon} {o.name}
                                  </button>
                                ))}
                              </div>
                            </>
                          ) : (
                            <div className="font-bold text-red-400">
                              Bo‘lim bo‘sh. Rostdan o‘chirilsinmi?
                            </div>
                          )}

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setCatDeleteId(null);
                                setCatMoveTo(null);
                              }}
                              className="flex-1 rounded-full card-surface py-2 text-[11px] font-bold"
                            >
                              Bekor
                            </button>
                            <button
                              type="button"
                              disabled={busy || (count > 0 && !catMoveTo)}
                              onClick={() => deleteCategory(c.id)}
                              className="flex-[1.5] rounded-full bg-red-500 py-2 text-[11px] font-extrabold text-white disabled:opacity-40"
                            >
                              {count > 0 ? "Ko‘chirib o‘chirish" : "Ha, o‘chirish"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DEDICATED PRODUCT PLACEMENT STUDIO MODAL (STEP-BY-STEP + LIVE PREVIEW)*/}
      {/* ===================================================================== */}
      <AnimatePresence>
        {studioOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm p-2.5">
            <motion.div
              initial={{ y: 48, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 48, opacity: 0 }}
              className="w-full max-w-md max-h-[92vh] overflow-y-auto auth-glass-shell winter-card-frost rounded-[32px] p-5 space-y-4"
            >
              {/* Studio Header */}
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
                    Tovar studiyasi
                  </div>
                  <h2 className="text-lg font-extrabold">
                    {editingProductId ? "Mahsulotni tahrirlash" : "Yangi mahsulot joylash"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStudioOpen(false);
                    setEditingProductId(null);
                  }}
                  aria-label="Yopish"
                  className="flex h-9 w-9 items-center justify-center rounded-full soft-surface"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={saveProduct} noValidate className="space-y-4">
                {/* STEP 1: VISUAL PHOTO DROPZONE & LIVE PREVIEW */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold">1. Mahsulot rasmi</label>
                    <button
                      type="button"
                      onClick={() => setShowUrlInput((v) => !v)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-primary)]"
                    >
                      <Link2 className="w-3 h-3" />
                      <span>{showUrlInput ? "Yopish" : "Havola (URL) orqali"}</span>
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProductImageUpload}
                    className="hidden"
                  />

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") fileInputRef.current?.click();
                    }}
                    className="relative h-44 w-full overflow-hidden rounded-[24px] soft-surface border border-dashed border-[var(--app-primary)]/40 flex flex-col items-center justify-center cursor-pointer active:scale-[0.99] transition"
                  >
                    {imageUrl ? (
                      <>
                        <img
                          src={imageUrl}
                          alt="Mahsulot rasmi"
                          className="h-full w-full object-cover"
                        />
                        {computedDiscount > 0 && (
                          <span className="newyear-pill absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white shadow">
                            -{computedDiscount}% chegirma
                          </span>
                        )}
                        {isFeatured && (
                          <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-300 backdrop-blur-md">
                            ✨ 3D Vitrina
                          </span>
                        )}
                        <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-1.5 text-[11px] font-extrabold text-white backdrop-blur-md">
                          {uploadingImg ? "Yuklanmoqda..." : "Rasmni almashtirish"}
                        </span>
                      </>
                    ) : (
                      <div className="text-center space-y-1.5 px-4">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl blossom-hero text-white shadow-md">
                          <ImagePlus className="w-6 h-6" />
                        </div>
                        <div className="text-xs font-extrabold">
                          {uploadingImg
                            ? "Rasm tayyorlanmoqda..."
                            : "Galereyadan rasm tanlash uchun bosing"}
                        </div>
                        <div className="text-[11px] text-[var(--app-muted)]">
                          JPG, PNG yoki WebP — avtomatik siqiladi
                        </div>
                      </div>
                    )}
                  </div>

                  {showUrlInput && (
                    <input
                      value={imageUrl.startsWith("data:") ? "" : imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://... rasm manzilini joylang"
                      className="w-full auth-input-glass rounded-2xl px-3.5 py-2.5 text-xs outline-none"
                    />
                  )}
                </div>

                {/* STEP 2: PRODUCT NAME & CATEGORY */}
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-extrabold">2. Mahsulot nomi</label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Masalan: Yumshoq paxtali chaqaloq kombinezoni"
                      className="w-full auth-input-glass rounded-2xl px-3.5 py-3 text-[13px] font-semibold outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-extrabold">Qaysi bo‘limga kiradi?</label>
                      <button
                        type="button"
                        onClick={() => {
                          setCatManagerOpen(true);
                          openCatCreate();
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[var(--app-primary)]"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Yangi kategoriya</span>
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {cats.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setCatId(c.id);
                          }}
                          className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                            catId === c.id
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                              : "soft-surface text-[var(--app-muted)]"
                          }`}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* STEP 3: CLEAR LABELED PRICING & TANNARX (ACCOUNTING) */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold">3. Narx, tannarx va chegirma</label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--app-muted)]">
                        Sotuv narxi (so‘m) *
                      </span>
                      <input
                        type="number"
                        value={price}
                        onChange={(e) => setPrice(e.target.value)}
                        placeholder="165000"
                        className="w-full auth-input-glass rounded-2xl px-3.5 py-3 text-[13px] font-extrabold outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-[var(--app-muted)]">
                        Tannarx / Olingan (so‘m)
                      </span>
                      <input
                        type="number"
                        value={costPrice}
                        onChange={(e) => setCostPrice(e.target.value)}
                        placeholder="100000"
                        className="w-full auth-input-glass rounded-2xl px-3.5 py-3 text-[13px] font-semibold outline-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[var(--app-muted)]">
                      Eski narxi — chegirma ko‘rsatish uchun (ixtiyoriy)
                    </span>
                    <input
                      type="number"
                      value={oldPrice}
                      onChange={(e) => setOldPrice(e.target.value)}
                      placeholder="210000"
                      className="w-full auth-input-glass rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold outline-none"
                    />
                  </div>

                  {parseInt(price, 10) > 0 && parseInt(costPrice, 10) > 0 && (
                    <div className="rounded-xl bg-[var(--app-primary)]/12 px-3 py-2 text-xs font-extrabold text-[var(--app-primary)] flex items-center justify-between">
                      <span>
                        1 donadan foyda:{" "}
                        {formatUZS(parseInt(price, 10) - parseInt(costPrice, 10))}
                      </span>
                      <span>
                        Marja:{" "}
                        {Math.round(
                          ((parseInt(price, 10) - parseInt(costPrice, 10)) /
                            parseInt(price, 10)) *
                            100
                        )}
                        %
                      </span>
                    </div>
                  )}

                  {computedDiscount > 0 && (
                    <div className="rounded-xl bg-[var(--app-sage)]/15 px-3 py-2 text-xs font-extrabold text-[var(--app-sage)]">
                      ✓ Do‘konda -{computedDiscount}% chegirma belgisi bilan chiqadi
                    </div>
                  )}
                </div>

                {/* STEP 4: STOCK STEPPER & DESCRIPTION */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold">4. Ombordagi soni</label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setStock(String(Math.max(0, (parseInt(stock, 10) || 0) - 5)))
                      }
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl soft-surface font-extrabold"
                    >
                      -5
                    </button>
                    <input
                      type="number"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="w-24 text-center auth-input-glass rounded-2xl py-2.5 text-sm font-extrabold outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setStock(String((parseInt(stock, 10) || 0) + 5))}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl soft-surface font-extrabold text-[var(--app-sage)]"
                    >
                      +5
                    </button>
                    <div className="flex gap-1 overflow-x-auto no-scrollbar">
                      {[10, 25, 50].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setStock(String(preset))}
                          className="rounded-xl soft-surface px-2.5 py-2 text-[11px] font-bold text-[var(--app-muted)]"
                        >
                          {preset} ta
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-extrabold">5. Mahsulot tavsifi</label>
                    <button
                      type="button"
                      disabled={generatingCopy}
                      onClick={generateSalesDescriptions}
                      className="inline-flex items-center gap-1.5 rounded-full blossom-hero px-3 py-1.5 text-[11px] font-extrabold text-white shadow-sm active:scale-95 transition disabled:opacity-60"
                    >
                      <Sparkles className={`w-3.5 h-3.5 ${generatingCopy ? "animate-spin" : ""}`} />
                      <span>
                        {generatingCopy ? "Yozilmoqda..." : "5 xil sotuv opisaniyasi"}
                      </span>
                    </button>
                  </div>

                  {copyVariants.length > 0 && (
                    <div className="space-y-2 rounded-2xl soft-surface p-2.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[10.5px] font-extrabold text-[var(--app-primary)]">
                          5 ta tayyor sotuv matni — o‘zingizga yoqqanini tanlang:
                        </span>
                        <button
                          type="button"
                          onClick={() => setCopyVariants([])}
                          className="text-[10px] font-bold text-[var(--app-muted)]"
                        >
                          Yopish
                        </button>
                      </div>
                      <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                        {copyVariants.map((v) => {
                          const picked = selectedCopyId === v.id;
                          return (
                            <div
                              key={v.id}
                              onClick={() => {
                                hapticSelect();
                                setSelectedCopyId(v.id);
                                setDesc(v.text);
                              }}
                              className={`cursor-pointer rounded-2xl p-3 space-y-1.5 transition ${
                                picked
                                  ? "card-surface ring-2 ring-[var(--app-primary)]"
                                  : "card-surface"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="rounded-full bg-[var(--app-primary)]/14 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary)]">
                                  {v.badge} • {v.style}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                                    picked
                                      ? "bg-[var(--app-sage)] text-white"
                                      : "soft-surface text-[var(--app-muted)]"
                                  }`}
                                >
                                  {picked ? "✓ Tanlandi" : "Tanlash"}
                                </span>
                              </div>
                              <p className="text-[11.5px] leading-relaxed whitespace-pre-line">
                                {v.text}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <textarea
                    rows={4}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="Mato tarkibi, o‘lchami va afzalliklarini yozing yoki yuqoridagi tugma bilan 5 xil tayyor sotuv opisaniyasini yarating..."
                    className="w-full auth-input-glass rounded-2xl px-3.5 py-3 text-xs leading-relaxed outline-none resize-none"
                  />
                </div>

                {/* OPTIONAL TARGET SEGMENTS & 3D SHOWCASE */}
                <div className="space-y-2">
                  <label className="text-xs font-extrabold">
                    Kimlar uchun mos? (ixtiyoriy)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(SEGMENT_LABELS).map(([segKey, segLbl]) => {
                      const active = targetSegments.includes(segKey);
                      return (
                        <button
                          key={segKey}
                          type="button"
                          onClick={() => toggleTargetSegment(segKey)}
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                            active
                              ? "bg-[var(--app-primary)] text-white"
                              : "soft-surface text-[var(--app-muted)]"
                          }`}
                        >
                          {segLbl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFeatured((v) => !v)}
                  className="flex w-full items-center justify-between rounded-2xl soft-surface px-4 py-3 text-xs"
                >
                  <div className="text-left">
                    <div className="font-extrabold">3D Vitrina (Xit mahsulot)</div>
                    <div className="text-[11px] text-[var(--app-muted)]">
                      Do‘konning eng yuqori vitrinasida aylanib turadi
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                      isFeatured ? "bg-[var(--app-primary)]" : "card-surface"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                        isFeatured ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </span>
                </button>

                {errorMsg && (
                  <div className="rounded-2xl bg-red-500/14 border border-red-500/25 px-3.5 py-2.5 text-xs font-bold text-red-400">
                    {errorMsg}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStudioOpen(false);
                      setEditingProductId(null);
                    }}
                    className="flex-1 rounded-full soft-surface py-3.5 text-xs font-extrabold text-[var(--app-muted)]"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={busy || uploadingImg}
                    className="flex-[1.8] rounded-full blossom-hero specular-rim py-3.5 text-[13px] font-extrabold text-white shadow-lg active:scale-95 transition disabled:opacity-60"
                  >
                    {busy
                      ? "Saqlanmoqda..."
                      : editingProductId
                      ? "O‘zgarishlarni saqlash"
                      : "Do‘konga joylash"}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* FULL-SCREEN IMAGE LIGHTBOX IN ADMIN */}
      <AnimatePresence>
        {zoomedPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomedPhoto(null)}
            className="fixed inset-0 z-[75] flex flex-col items-center justify-center bg-black/92 backdrop-blur-md p-4"
          >
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              aria-label="Yopish"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md"
            >
              <X className="w-5 h-5" />
            </button>
            <motion.img
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              src={zoomedPhoto.url}
              alt={zoomedPhoto.title}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <div className="mt-3 text-center text-xs font-extrabold text-white/90 px-4">
              {zoomedPhoto.title}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING BOTTOM ADMIN GLASS DOCK (EASY THUMB REACH, NATIVE APP FEEL)  */}
      {/* ===================================================================== */}
      <nav
        aria-label="Admin navigatsiya"
        className="fixed left-3.5 right-3.5 z-40 mx-auto max-w-md rounded-[28px] card-surface p-1.5 shadow-2xl"
        style={{ bottom: "calc(var(--tg-safe-area-inset-bottom, 0px) + 10px)" }}
      >
        <div className="grid grid-cols-4 gap-1">
          {(
            [
              ["analytics", "Tahlil", BarChart3, 0],
              ["products", "Tovarlar", ShoppingBag, stats?.low_stock_count || 0],
              ["orders", "Buyurtma", Package, pendingOrdersBadge],
              ["system", "Tizim", Database, 0],
            ] as const
          ).map(([key, label, Icon, badge]) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setSection(key);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="relative flex flex-col items-center justify-center gap-0.5 rounded-[22px] py-2 transition"
              >
                {active && (
                  <motion.span
                    layoutId="admin-bottom-dock"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-[22px] bg-[var(--app-ink)] shadow-md"
                  />
                )}
                <div className="relative z-10">
                  <Icon
                    className={`w-4 h-4 ${
                      active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
                    }`}
                  />
                  {badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[9px] font-extrabold text-white shadow">
                      {badge}
                    </span>
                  )}
                </div>
                <span
                  className={`relative z-10 text-[10.5px] font-extrabold ${
                    active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
