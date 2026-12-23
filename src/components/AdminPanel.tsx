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
  TrendingUp,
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
  Award,
  Sparkles,
} from "lucide-react";
import { AdminStats, AINews, BackupLog, Category, Order, Product } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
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

const SEGMENT_LABELS: Record<string, string> = {
  pregnant: "Homilador",
  "0-1": "0–1 yosh",
  "1-3": "1–3 yosh",
  "3-6": "3–6 yosh",
  school: "Maktab",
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
  tashkent: "Toshkent",
  region: "Viloyat",
  pickup: "Olib ketish",
};

async function compressProductImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
    reader.onload = () => {
      const img = new Image();
      reader.onerror = () => reject(new Error("Rasm formati qo‘llab-quvvatlanmaydi."));
      img.onload = () => {
        const maxSide = 640;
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
        resolve(canvas.toDataURL("image/jpeg", 0.8));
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

  // Analytics filters
  const [userFilter, setUserFilter] = useState<"all" | "active" | "inactive">("all");
  const [userSearch, setUserSearch] = useState("");

  // Orders filters & state
  const [orderSource, setOrderSource] = useState<"shop" | "rewards">("shop");
  const [orderFilter, setOrderFilter] = useState<
    "all" | "pending" | "delivering" | "completed" | "cancelled"
  >("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<number | null>(null);

  // Products filters, edit & delete confirmation state
  const [productSearch, setProductSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<"all" | "low" | "out" | "featured">("all");
  const [catFilter, setCatFilter] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [confirmPostDeleteId, setConfirmPostDeleteId] = useState<string | null>(null);
  const [newsFilter, setNewsFilter] = useState<"all" | "pending">("all");

  // Unified Add / Edit Product Form
  const [formOpen, setFormOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [stock, setStock] = useState("20");
  const [catId, setCatId] = useState<number>(categories[0]?.id || 1);
  const [targetSegments, setTargetSegments] = useState<string[]>([]);
  const [desc, setDesc] = useState("");
  const [isFeatured, setIsFeatured] = useState(true);
  const [imageUrl, setImageUrl] = useState(
    "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80"
  );
  const [uploadingImg, setUploadingImg] = useState(false);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3200);
  };

  const loadAdmin = useCallback(async () => {
    try {
      setLoadError("");
      const [st, prods, ords, nws, bks] = await Promise.all([
        apiRequest<AdminStats>("/api/admin/stats"),
        apiRequest<Product[]>("/api/shop/products"),
        apiRequest<Order[]>("/api/admin/orders"),
        apiRequest<AINews[]>("/api/admin/news"),
        apiRequest<BackupLog[]>("/api/admin/backups"),
      ]);
      setStats(st);
      setProducts(prods);
      setOrders(ords);
      setNewsList(nws);
      setBackups(bks);
      setRewardOrders(loadSnowflakeWallet().rewardOrders);
      setCommunityPosts(loadCommunityState().posts);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Admin ma’lumotlarini yuklashda xatolik yuz berdi."
      );
    } finally {
      setLoadingInitial(false);
    }
  }, []);

  useEffect(() => {
    loadAdmin();
  }, [loadAdmin]);

  // Derived lists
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
      if (orderFilter === "cancelled" && o.status !== "cancelled") return false;
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.customer_phone.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredNews = useMemo(() => {
    if (newsFilter === "pending") {
      return newsList.filter((n) => n.verification_status === "pending");
    }
    return newsList;
  }, [newsList, newsFilter]);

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

  const maxWeeklyVisits = useMemo(() => {
    if (!stats?.weekly_visits?.length) return 1;
    return Math.max(1, ...stats.weekly_visits.map((d) => d.visits));
  }, [stats]);

  // Product Form Helpers
  const openCreateProduct = () => {
    hapticImpact("medium");
    setEditingProductId(null);
    setTitle("");
    setPrice("");
    setOldPrice("");
    setStock("20");
    setCatId(categories[0]?.id || 1);
    setTargetSegments([]);
    setDesc("");
    setIsFeatured(true);
    setImageUrl(
      "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80"
    );
    setErrorMsg("");
    setFormOpen(true);
  };

  const openEditProduct = (p: Product) => {
    hapticSelect();
    setEditingProductId(p.id);
    setTitle(p.title);
    setPrice(String(p.price_uzs));
    setOldPrice(p.old_price_uzs ? String(p.old_price_uzs) : "");
    setStock(String(p.stock));
    setCatId(p.category_id);
    setTargetSegments(p.target_segments || []);
    setDesc(p.description);
    setIsFeatured(p.is_featured);
    setImageUrl(p.image_url);
    setErrorMsg("");
    setFormOpen(true);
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
      setErrorMsg("Faqat rasm faylini tanlang (JPG, PNG, WebP).");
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
    const parsedOld = oldPrice.trim() ? parseInt(oldPrice, 10) : 0;
    const parsedStock = Math.max(0, parseInt(stock, 10) || 0);

    if (title.trim().length < 3) {
      setErrorMsg("Mahsulot nomi kamida 3 ta harf bo‘lishi kerak.");
      hapticNotify("error");
      return;
    }
    if (!parsedPrice || parsedPrice <= 0) {
      setErrorMsg("To‘g‘ri narx kiriting (so‘m).");
      hapticNotify("error");
      return;
    }
    if (desc.trim().length < 5) {
      setErrorMsg("Mahsulot haqida qisqa tavsif yozing.");
      hapticNotify("error");
      return;
    }
    if (!imageUrl.trim()) {
      setErrorMsg("Mahsulot rasmini yuklang yoki havola kiriting.");
      hapticNotify("error");
      return;
    }

    const payload = {
      category_id: catId,
      title: title.trim(),
      description: desc.trim(),
      price_uzs: parsedPrice,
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
        flashNotice("Mahsulot ma’lumotlari yangilandi!");
      } else {
        await apiRequest("/api/admin/products", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        flashNotice("Yangi mahsulot do‘konga qo‘shildi!");
      }
      hapticNotify("success");
      setFormOpen(false);
      setEditingProductId(null);
      await loadAdmin();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Mahsulot saqlashda xatolik.");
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

  const removeProductConfirmed = async (productId: number) => {
    hapticImpact("medium");
    await apiRequest(`/api/admin/products/${productId}`, { method: "DELETE" });
    setConfirmDeleteId(null);
    flashNotice("Mahsulot katalogdan olib tashlandi.");
    await loadAdmin();
    await onDataChanged();
  };

  const changeOrderStatus = async (orderId: number, status: string) => {
    await apiRequest(`/api/admin/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    hapticNotify("success");
    flashNotice("Buyurtma holati yangilandi.");
    await loadAdmin();
    await onDataChanged();
  };

  const changeRewardOrderStatus = (id: string, nextStatus: string) => {
    hapticNotify("success");
    const updatedWallet = updateSnowflakeRewardOrderStatus(id, nextStatus);
    setRewardOrders(updatedWallet.rewardOrders);
    flashNotice("Qor parcha sovg‘a holati yangilandi.");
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
      flashNotice(
        `Yangiliklar tekshirildi: ${res.added_pending} ta yangi, ${res.skipped} ta o‘tkazildi.`
      );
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
        `Zaxira nusxa yaratildi: ${b.filename} (${Math.max(1, Math.round(b.size_bytes / 1024))} KB)`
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
      a.download = `onago_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      hapticNotify("success");
      flashNotice("To‘liq JSON zaxira fayli yuklab olindi!");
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
    flashNotice("Jamiyat posti moderatsiya orqali o‘chirildi.");
  };

  const pendingOrdersTotal =
    (stats?.pending_orders_count || 0) +
    rewardOrders.filter((r) => r.status === "Qabul qilindi").length;

  return (
    <div
      className={
        fullScreen
          ? "min-h-screen w-full relative z-10 px-3.5 pt-2 -mb-20 pb-6"
          : "fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm"
      }
    >
      <motion.div
        initial={{ y: fullScreen ? 8 : 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className={
          fullScreen
            ? "w-full space-y-3.5"
            : "w-full max-w-md rounded-t-[32px] auth-glass-shell winter-card-frost p-4 pb-6 max-h-[94vh] overflow-y-auto space-y-3.5"
        }
      >
        {/* STICKY TOP CONTROL BAR + SPRING SLIDING NAVIGATION */}
        <div className="sticky top-0 z-30 -mx-3.5 px-3.5 pt-1.5 pb-2.5 backdrop-blur-xl bg-[var(--app-bg)]/80 space-y-2.5 border-b border-[var(--app-border-subtle)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
                <ShieldCheck className="w-3 h-3" />
                <span>OnaGo Control Center</span>
              </div>
              <h2 className="text-base font-extrabold leading-tight">Professional Admin Panel</h2>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  loadAdmin();
                }}
                aria-label="Yangilash"
                className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-muted)] active:scale-90 transition"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
              </button>
              {fullScreen ? (
                onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact("medium");
                      onLogout();
                    }}
                    aria-label="Admin hisobdan chiqish"
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-red-500/15 px-3 text-xs font-extrabold text-red-400 active:scale-90 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Chiqish</span>
                  </button>
                )
              ) : (
                onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Yopish"
                    className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-ink)] active:scale-90 transition"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )
              )}
            </div>
          </div>

          {/* 4 SPRING SLIDING NAVIGATION TABS WITH LIVE BADGES */}
          <div className="relative grid grid-cols-4 gap-1 rounded-full card-surface p-1">
            {(
              [
                ["analytics", "Analitika", BarChart3, 0],
                ["products", "Tovar", ShoppingBag, stats?.low_stock_count || 0],
                ["orders", "Buyurtma", Package, pendingOrdersTotal],
                ["system", "Tizim", Database, stats?.pending_news_count || 0],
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
                  }}
                  className="relative z-10 flex items-center justify-center gap-1 rounded-full py-2 text-[10.5px] font-extrabold transition-colors"
                >
                  {active && (
                    <motion.span
                      layoutId="admin-nav-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[var(--app-ink)] shadow-sm"
                    />
                  )}
                  <span
                    className={`relative z-10 inline-flex items-center gap-1 ${
                      active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                    {badge > 0 && (
                      <span
                        className={`ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-extrabold ${
                          active
                            ? "bg-[var(--app-primary)] text-white"
                            : "bg-[var(--app-primary)]/18 text-[var(--app-primary)]"
                        }`}
                      >
                        {badge}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* LIVE TOAST NOTICE */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="rounded-2xl bg-[var(--app-sage)]/15 border border-[var(--app-sage)]/25 px-3.5 py-2.5 text-xs font-extrabold text-[var(--app-sage)]"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>

        {/* LOAD ERROR BANNER */}
        {loadError && (
          <div className="rounded-2xl bg-red-500/12 border border-red-500/25 p-3.5 text-xs space-y-2">
            <div className="font-extrabold text-red-400">{loadError}</div>
            <button
              type="button"
              onClick={loadAdmin}
              className="rounded-full ink-button px-3.5 py-1.5 text-[11px] font-extrabold"
            >
              Qayta urinish
            </button>
          </div>
        )}

        {/* INITIAL SKELETON LOADER */}
        {loadingInitial && (
          <div className="space-y-3 animate-pulse">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-20 rounded-[22px] card-surface" />
              <div className="h-20 rounded-[22px] card-surface" />
              <div className="h-20 rounded-[22px] card-surface" />
              <div className="h-20 rounded-[22px] card-surface" />
            </div>
            <div className="h-36 rounded-[24px] card-surface" />
            <div className="h-44 rounded-[24px] card-surface" />
          </div>
        )}

        {/* ================= SECTION 1: ANALYTICS & VISITORS ================= */}
        {!loadingInitial && section === "analytics" && stats && (
          <div className="space-y-3.5">
            {/* 4 PRIMARY PRO KPI BENTO CARDS */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="card-surface rounded-[22px] p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[var(--app-muted)]">
                  <span>Jami tashriflar</span>
                  <Eye className="w-3.5 h-3.5 text-[var(--app-primary)]" />
                </div>
                <div className="text-lg font-extrabold leading-none">{stats.total_visits}</div>
                <div className="text-[10px] font-bold text-[var(--app-sage)]">
                  Bugun: +{stats.today_visits} tashrif
                </div>
              </div>

              <div className="card-surface rounded-[22px] p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[var(--app-muted)]">
                  <span>Umumiy tushum</span>
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-sm font-extrabold leading-tight text-[var(--app-primary)]">
                  {formatUZS(stats.revenue_uzs)}
                </div>
                <div className="text-[10px] font-semibold text-[var(--app-muted)]">
                  {stats.orders_count} xarid • {pendingOrdersTotal} yangi
                </div>
              </div>

              <div className="card-surface rounded-[22px] p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[var(--app-muted)]">
                  <span>Aktiv foydalanuvchi</span>
                  <UserCheck className="w-3.5 h-3.5 text-[var(--app-sage)]" />
                </div>
                <div className="text-lg font-extrabold leading-none text-[var(--app-sage)]">
                  {stats.active_users_count}
                </div>
                <div className="text-[10px] font-semibold text-[var(--app-muted)]">
                  Oxirgi 7 kunda ({activePercent}%)
                </div>
              </div>

              <div className="card-surface rounded-[22px] p-3.5 space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold text-[var(--app-muted)]">
                  <span>Nofaol (uxlayotgan)</span>
                  <UserX className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-lg font-extrabold leading-none text-amber-400">
                  {stats.inactive_users_count}
                </div>
                <div className="text-[10px] font-semibold text-[var(--app-muted)]">
                  7+ kun kirmaganlar
                </div>
              </div>
            </div>

            {/* EXECUTIVE SECONDARY KPI STRIP: AVG ORDER • CONVERSION • LOW STOCK ALERT */}
            <div className="grid grid-cols-3 gap-2">
              <div className="card-surface rounded-[18px] p-2.5 text-center">
                <div className="text-[9.5px] font-bold text-[var(--app-muted)]">O‘rtacha chek</div>
                <div className="mt-0.5 text-[11px] font-extrabold truncate">
                  {stats.avg_order_uzs > 0
                    ? `${Math.round(stats.avg_order_uzs / 1000)}k so‘m`
                    : "0 so‘m"}
                </div>
              </div>
              <div className="card-surface rounded-[18px] p-2.5 text-center">
                <div className="text-[9.5px] font-bold text-[var(--app-muted)]">Konversiya</div>
                <div className="mt-0.5 text-[11px] font-extrabold text-[var(--app-sage)]">
                  {stats.conversion_rate ?? 0}%
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setStockFilter("low");
                  setSection("products");
                }}
                className="card-surface rounded-[18px] p-2.5 text-center active:scale-95 transition"
              >
                <div className="text-[9.5px] font-bold text-[var(--app-muted)]">Kam qoldiq</div>
                <div
                  className={`mt-0.5 text-[11px] font-extrabold ${
                    stats.low_stock_count > 0 ? "text-amber-400" : "text-[var(--app-sage)]"
                  }`}
                >
                  {stats.low_stock_count} ta tovar →
                </div>
              </button>
            </div>

            {/* ACTIVE VS INACTIVE VISUAL PROPORTION BAR */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--app-primary)]" />
                  Auditoriya holati ({stats.users_count} ona)
                </span>
                <span className="text-[10px] font-bold text-[var(--app-muted)]">
                  {stats.verified_users_count} raqam tasdiqlangan
                </span>
              </div>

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

              <div className="flex items-center justify-between text-[10.5px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-[var(--app-sage)]">
                  <span className="h-2 w-2 rounded-full bg-[var(--app-sage)]" />
                  Aktiv: {stats.active_users_count} ({activePercent}%)
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-400">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Nofaol: {stats.inactive_users_count} ({Math.max(0, 100 - activePercent)}%)
                </span>
              </div>
            </div>

            {/* 7-DAY VISITS BAR CHART */}
            {stats.weekly_visits && stats.weekly_visits.length > 0 && (
              <div className="card-surface rounded-[24px] p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">7 kunlik tashriflar dinamikasi</span>
                  <span className="text-[10px] font-bold text-[var(--app-primary)]">
                    Kunlik tarix
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                  {stats.weekly_visits.map((pt, i) => {
                    const isToday = i === stats.weekly_visits.length - 1;
                    const heightPct = Math.max(14, Math.round((pt.visits / maxWeeklyVisits) * 100));
                    return (
                      <div key={i} className="flex flex-col items-center gap-1 h-full justify-end">
                        <span
                          className={`text-[9px] font-extrabold ${
                            isToday ? "text-[var(--app-primary)]" : "text-[var(--app-muted)]"
                          }`}
                        >
                          {pt.visits}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-lg transition-all duration-500 ${
                              isToday
                                ? "blossom-hero ring-1 ring-white/50"
                                : "bg-[var(--app-primary)]/45"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[9.5px] font-bold ${
                            isToday ? "text-[var(--app-primary)]" : "text-[var(--app-muted)]"
                          }`}
                        >
                          {isToday ? "Bugun" : pt.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TOP SELLING PRODUCTS LEADERBOARD */}
            {stats.top_products && stats.top_products.length > 0 && (
              <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-400" /> Top sotilayotgan tovarlar
                  </span>
                  <span className="text-[10px] font-bold text-[var(--app-muted)]">Top 4</span>
                </div>
                <div className="space-y-2">
                  {stats.top_products.map((tp, idx) => (
                    <div
                      key={tp.id}
                      className="flex items-center gap-2.5 rounded-2xl soft-surface p-2"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--app-primary)]/15 text-[10px] font-extrabold text-[var(--app-primary)]">
                        {idx + 1}
                      </span>
                      <img
                        src={tp.image_url}
                        alt={tp.title}
                        className="h-9 w-9 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-extrabold truncate">{tp.title}</div>
                        <div className="text-[9.5px] text-[var(--app-muted)]">
                          {tp.sold_count} dona sotildi • Qoldiq: {tp.stock}
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-[10.5px] font-extrabold text-[var(--app-primary)]">
                        {Math.round(tp.revenue_uzs / 1000)}k
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* VISITORS / USERS CRM LIST WITH SEARCH */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold">
                  Foydalanuvchilar ({filteredUsers.length})
                </span>
                <div className="inline-flex rounded-full soft-surface p-0.5 text-[10px] font-extrabold">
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
                      className={`rounded-full px-2.5 py-0.5 transition ${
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

              {/* User Search Input */}
              <div className="relative auth-input-glass rounded-full">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Ism, @nick yoki telefon orqali qidirish..."
                  className="w-full bg-transparent pl-8 pr-3 py-2 text-xs font-semibold outline-none"
                />
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {filteredUsers.length === 0 ? (
                  <div className="py-4 text-center text-[11px] text-[var(--app-muted)]">
                    Mos foydalanuvchi topilmadi
                  </div>
                ) : (
                  filteredUsers.map((u) => (
                    <div
                      key={u.id}
                      className="rounded-2xl soft-surface p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold truncate">{u.name}</span>
                          {u.is_phone_verified && (
                            <ShieldCheck className="w-3 h-3 shrink-0 text-[var(--app-sage)]" />
                          )}
                          {u.segment && (
                            <span className="rounded-full card-surface px-1.5 py-0.5 text-[8.5px] font-bold text-[var(--app-primary)] shrink-0">
                              {SEGMENT_LABELS[u.segment] || u.segment}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[var(--app-muted)] truncate">
                          {u.username ? `@${u.username} • ` : ""}
                          {u.visits_count} tashrif • {u.orders_count} xarid
                        </div>
                        {u.phone_number && (
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] font-bold text-[var(--app-primary)]">
                            <a href={`tel:${u.phone_number}`} className="hover:underline">
                              {u.phone_number}
                            </a>
                            <button
                              type="button"
                              onClick={() => copyText(u.phone_number!, "Telefon raqam")}
                              className="text-[var(--app-muted)]"
                              aria-label="Raqamni nusxalash"
                            >
                              <Copy className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ${
                            u.status === "active"
                              ? "bg-[var(--app-sage)]/15 text-[var(--app-sage)]"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {u.status === "active" ? "Aktiv" : "Nofaol"}
                        </span>
                        <div className="text-[9px] text-[var(--app-muted)] mt-0.5">
                          {formatRelativeTime(u.last_active_at)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= SECTION 2: PRODUCTS & INVENTORY ================= */}
        {!loadingInitial && section === "products" && (
          <div className="space-y-3">
            {/* Search + Add Product Button */}
            <div className="flex gap-2">
              <div className="relative flex-1 auth-input-glass rounded-full">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Tovar qidirish..."
                  className="w-full bg-transparent pl-8 pr-3 py-2 text-xs font-semibold outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (formOpen) {
                    setFormOpen(false);
                    setEditingProductId(null);
                  } else {
                    openCreateProduct();
                  }
                }}
                className="shrink-0 inline-flex items-center gap-1 rounded-full blossom-hero specular-rim px-3.5 py-2 text-xs font-extrabold text-white active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{formOpen ? "Yopish" : "Tovar qo‘shish"}</span>
              </button>
            </div>

            {/* Inventory Status Filter Chips */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ["all", `Barchasi (${products.length})`],
                  ["low", `Kam qolgan (${products.filter((p) => p.stock > 0 && p.stock <= 10).length})`],
                  ["out", `Tugagan (${products.filter((p) => p.stock === 0).length})`],
                  ["featured", "3D Vitrina"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setStockFilter(k);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1 text-[10.5px] font-bold transition ${
                    stockFilter === k
                      ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                      : "soft-surface text-[var(--app-muted)]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            {/* Category Filter Chips */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setCatFilter(null);
                }}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                  catFilter === null
                    ? "bg-[var(--app-primary)] text-white"
                    : "card-surface text-[var(--app-muted)]"
                }`}
              >
                Barcha toifalar
              </button>
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setCatFilter(c.id);
                  }}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                    catFilter === c.id
                      ? "bg-[var(--app-primary)] text-white"
                      : "card-surface text-[var(--app-muted)]"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            {/* UNIFIED ADD / EDIT PRODUCT FORM */}
            <AnimatePresence>
              {formOpen && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  onSubmit={saveProduct}
                  noValidate
                  className="overflow-hidden card-surface rounded-[24px] p-4 space-y-2.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">
                      {editingProductId
                        ? "Mahsulotni tahrirlash"
                        : "Do‘konga yangi mahsulot olib kirish"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFormOpen(false);
                        setEditingProductId(null);
                      }}
                      className="text-[11px] font-bold text-[var(--app-muted)]"
                    >
                      Bekor qilish
                    </button>
                  </div>

                  {/* Photo Upload or URL */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleProductImageUpload}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2.5">
                    {imageUrl && (
                      <img
                        src={imageUrl}
                        alt="Preview"
                        className="h-14 w-14 rounded-2xl object-cover shrink-0"
                      />
                    )}
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <button
                        type="button"
                        disabled={uploadingImg}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl soft-surface py-2 text-[11px] font-extrabold text-[var(--app-primary)]"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{uploadingImg ? "Siqilmoqda..." : "Galereyadan rasm yuklash"}</span>
                      </button>
                      <input
                        value={imageUrl.startsWith("data:") ? "" : imageUrl}
                        onChange={(e) => setImageUrl(e.target.value)}
                        placeholder="yoki rasm URL manzilini kiriting"
                        className="w-full auth-input-glass rounded-xl px-3 py-1.5 text-[11px] outline-none"
                      />
                    </div>
                  </div>

                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Mahsulot nomi (masalan: Qishki kombinezon)"
                    className="w-full auth-input-glass rounded-2xl px-3.5 py-2.5 text-xs font-semibold outline-none"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="Narxi (so‘m)"
                      className="auth-input-glass rounded-2xl px-3 py-2.5 text-xs font-semibold outline-none"
                    />
                    <input
                      type="number"
                      value={oldPrice}
                      onChange={(e) => setOldPrice(e.target.value)}
                      placeholder="Eski narx"
                      className="auth-input-glass rounded-2xl px-3 py-2.5 text-xs font-semibold outline-none"
                    />
                    <input
                      type="number"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      placeholder="Soni (dona)"
                      className="auth-input-glass rounded-2xl px-3 py-2.5 text-xs font-semibold outline-none"
                    />
                  </div>

                  {computedDiscount > 0 && (
                    <div className="text-[10.5px] font-extrabold text-[var(--app-sage)]">
                      Chegirma avtomatik hisoblandi: -{computedDiscount}%
                    </div>
                  )}

                  {/* Category Chips */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-[var(--app-muted)]">Kategoriya</div>
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setCatId(c.id);
                          }}
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                            catId === c.id
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                              : "soft-surface text-[var(--app-muted)]"
                          }`}
                        >
                          {c.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Target Age Segments Multi-Select */}
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold text-[var(--app-muted)]">
                      Mos ona-bola yosh toifasi (bir nechta tanlash mumkin)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Object.entries(SEGMENT_LABELS).map(([segKey, segLbl]) => {
                        const active = targetSegments.includes(segKey);
                        return (
                          <button
                            key={segKey}
                            type="button"
                            onClick={() => toggleTargetSegment(segKey)}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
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

                  <textarea
                    rows={2}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="Mahsulot haqida batafsil ma’lumot..."
                    className="w-full auth-input-glass rounded-2xl px-3.5 py-2.5 text-xs outline-none resize-none"
                  />

                  {/* Featured Toggle */}
                  <button
                    type="button"
                    onClick={() => setIsFeatured((v) => !v)}
                    className="flex w-full items-center justify-between rounded-2xl soft-surface px-3.5 py-2 text-xs"
                  >
                    <span className="font-bold">3D Vitrina va Xit bo‘limida ko‘rsatish</span>
                    <span
                      className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                        isFeatured ? "bg-[var(--app-primary)]" : "card-surface"
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                          isFeatured ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </span>
                  </button>

                  {errorMsg && (
                    <div className="rounded-xl bg-red-500/12 px-3 py-2 text-[11px] font-bold text-red-400">
                      {errorMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy || uploadingImg}
                    className="w-full rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white active:scale-[0.98] transition disabled:opacity-60"
                  >
                    {busy
                      ? "Saqlanmoqda..."
                      : editingProductId
                      ? "O‘zgarishlarni saqlash"
                      : "Do‘konga qo‘shish"}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {/* EXISTING INVENTORY LIST */}
            {filteredProducts.length === 0 ? (
              <div className="card-surface rounded-[24px] p-6 text-center text-xs text-[var(--app-muted)]">
                Filtr bo‘yicha tovar topilmadi
              </div>
            ) : (
              <div className="space-y-2">
                {filteredProducts.map((p) => {
                  const isConfirming = confirmDeleteId === p.id;
                  return (
                    <div key={p.id} className="card-surface rounded-[22px] p-3 space-y-2">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.image_url}
                          alt={p.title}
                          className="h-14 w-14 rounded-2xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-extrabold truncate">{p.title}</span>
                            {p.is_featured && (
                              <Sparkles className="w-3 h-3 shrink-0 text-amber-400" />
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10.5px]">
                            <span className="font-extrabold text-[var(--app-primary)]">
                              {formatUZS(p.price_uzs)}
                            </span>
                            {p.discount_percent > 0 && (
                              <span className="rounded-full bg-[var(--app-sage)]/15 px-1.5 py-0.2 text-[9px] font-extrabold text-[var(--app-sage)]">
                                -{p.discount_percent}%
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                            {p.stock === 0 ? (
                              <span className="font-extrabold text-red-400">Tugagan (0 ta)</span>
                            ) : p.stock <= 10 ? (
                              <span className="inline-flex items-center gap-0.5 font-extrabold text-amber-400">
                                <AlertTriangle className="w-3 h-3" /> Kam qoldi: {p.stock} ta
                              </span>
                            ) : (
                              <span className="text-[var(--app-muted)]">Omborda: {p.stock} ta</span>
                            )}
                          </div>
                        </div>

                        {/* Edit, Stock Controls & Safe Delete */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            aria-label="Tahrirlash"
                            className="flex h-7 w-7 items-center justify-center rounded-full soft-surface text-[var(--app-primary)]"
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustProductStock(p, -1)}
                            aria-label="Kamaytirish"
                            className="flex h-7 w-7 items-center justify-center rounded-full soft-surface"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustProductStock(p, 5)}
                            aria-label="5 ta qo‘shish"
                            className="flex h-7 w-7 items-center justify-center rounded-full soft-surface text-[var(--app-sage)]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              hapticSelect();
                              setConfirmDeleteId(isConfirming ? null : p.id);
                            }}
                            aria-label="O‘chirish"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/12 text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Safe 2-Step Delete Confirmation Bar */}
                      {isConfirming && (
                        <div className="flex items-center justify-between rounded-xl bg-red-500/12 px-3 py-2 text-[11px]">
                          <span className="font-bold text-red-400">Rostdan o‘chirilsinmi?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold"
                            >
                              Yo‘q
                            </button>
                            <button
                              type="button"
                              onClick={() => removeProductConfirmed(p.id)}
                              className="rounded-full bg-red-500 px-2.5 py-1 text-[10px] font-extrabold text-white"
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

        {/* ================= SECTION 3: ORDERS & SNOWFLAKE GIFTS ================= */}
        {!loadingInitial && section === "orders" && (
          <div className="space-y-3">
            {/* Switch: Shop Orders vs Snowflake Gift Orders */}
            <div className="grid grid-cols-2 gap-1 rounded-full card-surface p-1 text-[11px] font-extrabold">
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setOrderSource("shop");
                }}
                className={`rounded-full py-1.5 transition ${
                  orderSource === "shop"
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                    : "text-[var(--app-muted)]"
                }`}
              >
                Do‘kon ({orders.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  setOrderSource("rewards");
                }}
                className={`inline-flex items-center justify-center gap-1 rounded-full py-1.5 transition ${
                  orderSource === "rewards"
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                    : "text-[var(--app-muted)]"
                }`}
              >
                <Snowflake className="w-3 h-3" />
                <span>Qor sovg‘alar ({rewardOrders.length})</span>
              </button>
            </div>

            {orderSource === "shop" ? (
              <>
                {/* Order Search */}
                <div className="relative auth-input-glass rounded-full">
                  <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="#Buyurtma raqami, ism yoki telefon..."
                    className="w-full bg-transparent pl-8 pr-3 py-2 text-xs font-semibold outline-none"
                  />
                </div>

                {/* Status Filter Chips (incl. Cancelled) */}
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      ["all", `Barchasi (${orders.length})`],
                      ["pending", "Yangi"],
                      ["delivering", "Yo‘lda"],
                      ["completed", "Yakunlandi"],
                      ["cancelled", "Bekor"],
                    ] as const
                  ).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => {
                        hapticSelect();
                        setOrderFilter(k);
                      }}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-[10.5px] font-bold transition ${
                        orderFilter === k
                          ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                          : "soft-surface text-[var(--app-muted)]"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="card-surface rounded-[24px] p-6 text-center text-xs text-[var(--app-muted)]">
                    Ushbu bo‘limda buyurtmalar topilmadi
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredOrders.map((ord) => {
                      const expanded = expandedOrderId === ord.id;
                      return (
                        <div
                          key={ord.id}
                          className="card-surface rounded-[22px] p-3.5 space-y-2.5 text-xs"
                        >
                          {/* Top Summary Header */}
                          <button
                            type="button"
                            onClick={() => {
                              hapticSelect();
                              setExpandedOrderId(expanded ? null : ord.id);
                            }}
                            className="w-full text-left space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold">
                                #{ord.order_number} • {ord.customer_name}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-extrabold text-[var(--app-primary)]">
                                  {formatUZS(ord.total_uzs)}
                                </span>
                                {expanded ? (
                                  <ChevronUp className="w-4 h-4 text-[var(--app-muted)]" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-[var(--app-muted)]" />
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className="rounded-full soft-surface px-2 py-0.5 font-bold text-[var(--app-primary)]">
                                {ord.items.length} xil tovar
                              </span>
                              <span className="rounded-full soft-surface px-2 py-0.5 font-bold text-[var(--app-muted)]">
                                {PAYMENT_LABELS[ord.payment_method] || ord.payment_method}
                              </span>
                              <span className="rounded-full soft-surface px-2 py-0.5 font-bold text-[var(--app-muted)]">
                                {ZONE_LABELS[ord.delivery_zone] || ord.delivery_zone}
                              </span>
                              <span className="text-[var(--app-muted)]">
                                • {new Date(ord.created_at).toLocaleDateString("uz-UZ")}
                              </span>
                            </div>
                          </button>

                          {/* Customer Contact & Quick Call / Copy */}
                          <div className="rounded-2xl soft-surface p-2.5 space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold">{ord.customer_phone}</span>
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={`tel:${ord.customer_phone}`}
                                  className="inline-flex items-center gap-1 rounded-full card-surface px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-sage)]"
                                >
                                  <Phone className="w-3 h-3" /> Qo‘ng‘iroq
                                </a>
                                <button
                                  type="button"
                                  onClick={() => copyText(ord.customer_phone, "Telefon")}
                                  className="inline-flex items-center gap-1 rounded-full card-surface px-2 py-1 text-[10px] font-bold text-[var(--app-muted)]"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                            <div className="text-[var(--app-muted)] leading-snug">
                              Manzil: {ord.delivery_address}
                            </div>
                            {ord.note && (
                              <div className="text-amber-400 font-semibold">
                                Izoh: {ord.note}
                              </div>
                            )}
                          </div>

                          {/* EXPANDABLE FULL ORDER ITEMS RECEIPT */}
                          <AnimatePresence>
                            {expanded && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden border-t border-[var(--app-border-subtle)] pt-2.5 space-y-1.5"
                              >
                                <div className="text-[10.5px] font-extrabold text-[var(--app-muted)]">
                                  Buyurtma tarkibi:
                                </div>
                                {ord.items.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="flex items-center justify-between text-[11px]"
                                  >
                                    <span className="pr-2">
                                      {item.product_title}{" "}
                                      <strong className="text-[var(--app-primary)]">
                                        × {item.quantity}
                                      </strong>
                                    </span>
                                    <span className="font-bold shrink-0">
                                      {formatUZS(item.line_total_uzs)}
                                    </span>
                                  </div>
                                ))}
                                <div className="border-t border-[var(--app-border-subtle)] pt-1.5 text-[10.5px] text-[var(--app-muted)] space-y-0.5">
                                  <div className="flex justify-between">
                                    <span>Yetkazib berish:</span>
                                    <span>{formatUZS(ord.delivery_fee_uzs)}</span>
                                  </div>
                                  {ord.discount_uzs > 0 && (
                                    <div className="flex justify-between text-[var(--app-sage)] font-bold">
                                      <span>Chegirma / Bonus:</span>
                                      <span>-{formatUZS(ord.discount_uzs)}</span>
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>

                          {/* Status Selector Pills */}
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {[
                              ["accepted", "Qabul qilindi"],
                              ["confirmed", "Tasdiqlandi"],
                              ["preparing", "Tayyorlanmoqda"],
                              ["delivering", "Yetkazilmoqda"],
                              ["completed", "Yakunlandi"],
                              ["cancelled", "Bekor"],
                            ].map(([stKey, stLabel]) => (
                              <button
                                key={stKey}
                                type="button"
                                onClick={() => changeOrderStatus(ord.id, stKey)}
                                className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                                  ord.status === stKey
                                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                                    : "soft-surface text-[var(--app-muted)]"
                                }`}
                              >
                                {stLabel}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              /* SNOWFLAKE REWARD ORDERS FULFILLMENT */
              <div className="space-y-2.5">
                {rewardOrders.length === 0 ? (
                  <div className="card-surface rounded-[24px] p-6 text-center text-xs text-[var(--app-muted)]">
                    Hali Qor parcha sovg‘a buyurtmalari yo‘q
                  </div>
                ) : (
                  rewardOrders.map((ro) => (
                    <div
                      key={ro.id}
                      className="card-surface winter-card-frost rounded-[22px] p-3.5 space-y-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold">
                          #{ro.id} • {ro.customerName}
                        </span>
                        <span className="inline-flex items-center gap-1 font-extrabold text-[var(--app-primary)]">
                          <Snowflake className="w-3.5 h-3.5" /> {ro.costSnowflakes}
                        </span>
                      </div>
                      <div className="font-bold">{ro.title}</div>
                      <div className="rounded-2xl soft-surface p-2.5 text-[11px] space-y-1">
                        <div className="flex items-center justify-between">
                          <span>Tel: {ro.customerPhone}</span>
                          <a
                            href={`tel:${ro.customerPhone}`}
                            className="font-extrabold text-[var(--app-sage)]"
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
                              className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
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
          </div>
        )}

        {/* ================= SECTION 4: SYSTEM (COMMUNITY MODERATION + BACKUP + AI NEWS) ================= */}
        {!loadingInitial && section === "system" && (
          <div className="space-y-3.5">
            {/* 1. DATABASE BACKUP + REAL JSON DOWNLOAD */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-[var(--app-primary)]" /> Zaxira va Eksport (Backup)
                </span>
                <span className="text-[10px] text-[var(--app-muted)]">{backups.length} ta log</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={runBackup}
                  className="rounded-full blossom-hero specular-rim py-2.5 text-[11px] font-extrabold text-white active:scale-[0.98] transition"
                >
                  Server Backup
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={downloadJsonBackup}
                  className="inline-flex items-center justify-center gap-1.5 rounded-full soft-surface py-2.5 text-[11px] font-extrabold text-[var(--app-ink)] active:scale-[0.98] transition"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--app-primary)]" />
                  <span>JSON yuklash</span>
                </button>
              </div>

              {backups.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl soft-surface px-3 py-2 text-[11px]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-bold truncate">{b.filename}</div>
                    <div className="text-[9.5px] text-[var(--app-muted)]">
                      {b.db_engine.toUpperCase()} • {Math.max(1, Math.round(b.size_bytes / 1024))} KB
                    </div>
                  </div>
                  <span className="rounded-full bg-[var(--app-sage)]/15 px-2 py-0.5 text-[9.5px] font-extrabold text-[var(--app-sage)]">
                    {b.status}
                  </span>
                </div>
              ))}
            </div>

            {/* 2. COMMUNITY POSTS MODERATION */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[var(--app-primary)]" /> Onalar postlari moderatsiyasi
                </span>
                <span className="text-[10px] font-bold text-[var(--app-muted)]">
                  {communityPosts.length} ta post
                </span>
              </div>

              {communityPosts.length === 0 ? (
                <div className="text-[11px] text-[var(--app-muted)] text-center py-3">
                  Hozircha postlar yo‘q
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                  {communityPosts.map((cp) => {
                    const confirming = confirmPostDeleteId === cp.id;
                    return (
                      <div key={cp.id} className="rounded-2xl soft-surface p-2.5 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-extrabold">{cp.authorName}</span>
                            <span className="text-[10px] text-[var(--app-muted)]">
                              {" "}
                              • {cp.category} • {cp.likes} yoqdi
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmPostDeleteId(confirming ? null : cp.id)
                            }
                            aria-label="Postni o‘chirish"
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-500/12 text-red-400"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="font-bold text-[11px]">{cp.title}</div>
                        <div className="text-[10.5px] text-[var(--app-muted)] line-clamp-2">
                          {cp.content}
                        </div>
                        {confirming && (
                          <div className="flex items-center justify-between rounded-xl bg-red-500/12 px-2.5 py-1.5 text-[10.5px]">
                            <span className="font-bold text-red-400">Post o‘chirilsinmi?</span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmPostDeleteId(null)}
                                className="rounded-full card-surface px-2 py-0.5 font-bold"
                              >
                                Yo‘q
                              </button>
                              <button
                                type="button"
                                onClick={() => removeCommunityPostAdmin(cp.id)}
                                className="rounded-full bg-red-500 px-2 py-0.5 font-extrabold text-white"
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
              )}
            </div>

            {/* 3. AI NEWS MODERATION */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <Newspaper className="w-4 h-4 text-[var(--app-primary)]" /> AI Yangiliklar
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setNewsFilter((prev) => (prev === "all" ? "pending" : "all"))
                    }
                    className="rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-muted)]"
                  >
                    {newsFilter === "all" ? "Faqat kutilayotgan" : "Barchasi"}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={collectNews}
                    className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-primary)]"
                  >
                    <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} /> RSS
                  </button>
                </div>
              </div>

              {filteredNews.length === 0 ? (
                <div className="text-[11px] text-[var(--app-muted)] text-center py-3">
                  Ko‘rib chiqiladigan yangiliklar yo‘q
                </div>
              ) : (
                filteredNews.slice(0, 8).map((n) => (
                  <div key={n.id} className="rounded-2xl soft-surface p-3 text-xs space-y-2">
                    <div className="flex justify-between text-[10px]">
                      <span className="font-bold">{n.source_name}</span>
                      <span className="uppercase font-extrabold text-[var(--app-primary)]">
                        {n.verification_status}
                      </span>
                    </div>
                    <div className="font-bold leading-snug">{n.title_uz}</div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => reviewNews(n.id, "approve")}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--app-sage)]/15 py-1.5 text-[11px] font-extrabold text-[var(--app-sage)]"
                      >
                        <Check className="w-3.5 h-3.5" /> Tasdiqlash
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewNews(n.id, "reject")}
                        className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-red-500/12 py-1.5 text-[11px] font-extrabold text-red-400"
                      >
                        <Ban className="w-3.5 h-3.5" /> Rad etish
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
