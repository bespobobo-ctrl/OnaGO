"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  Store,
} from "lucide-react";
import { AdminStats, AINews, BackupLog, Category, Order, Product } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";

interface Props {
  categories: Category[];
  fullScreen?: boolean;
  onClose: () => void;
  onLogout?: () => void;
  onDataChanged: () => Promise<void>;
}

async function compressProductImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
    reader.onload = () => {
      const img = new Image();
      reader.onerror = () => reject(new Error("Rasm formati qo‘llab-quvvatlanmaydi."));
      img.onload = () => {
        const maxSide = 640;
        const scale = Math.max(img.width, img.height) > maxSide ? maxSide / Math.max(img.width, img.height) : 1;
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
  const [section, setSection] = useState<"analytics" | "products" | "orders" | "system">("analytics");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [newsList, setNewsList] = useState<AINews[]>([]);
  const [backups, setBackups] = useState<BackupLog[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Analytics filter
  const [userFilter, setUserFilter] = useState<"all" | "active" | "inactive">("all");

  // Orders filter
  const [orderFilter, setOrderFilter] = useState<"all" | "pending" | "delivering" | "completed">("all");

  // Product management state
  const [productSearch, setProductSearch] = useState("");
  const [addFormOpen, setAddFormOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [oldPrice, setOldPrice] = useState("");
  const [stock, setStock] = useState("20");
  const [catId, setCatId] = useState<number>(categories[0]?.id || 1);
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

  const loadAdmin = async () => {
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
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const filteredUsers = useMemo(() => {
    if (!stats?.users_list) return [];
    if (userFilter === "all") return stats.users_list;
    return stats.users_list.filter((u) => u.status === userFilter);
  }, [stats, userFilter]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) => p.title.toLowerCase().includes(q) || p.category_name.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === "all") return orders;
    if (orderFilter === "pending") {
      return orders.filter((o) => ["accepted", "confirmed", "preparing"].includes(o.status));
    }
    if (orderFilter === "delivering") return orders.filter((o) => o.status === "delivering");
    return orders.filter((o) => o.status === "completed");
  }, [orders, orderFilter]);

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

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const parsedPrice = parseInt(price, 10);
    const parsedOld = oldPrice.trim() ? parseInt(oldPrice, 10) : null;
    const parsedStock = Math.max(0, parseInt(stock, 10) || 15);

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

    setBusy(true);
    try {
      await apiRequest("/api/admin/products", {
        method: "POST",
        body: JSON.stringify({
          category_id: catId,
          title: title.trim(),
          description: desc.trim(),
          price_uzs: parsedPrice,
          old_price_uzs: parsedOld && parsedOld > parsedPrice ? parsedOld : null,
          stock: parsedStock,
          image_url: imageUrl.trim(),
          is_featured: isFeatured,
        }),
      });
      hapticNotify("success");
      setTitle("");
      setPrice("");
      setOldPrice("");
      setStock("20");
      setDesc("");
      setAddFormOpen(false);
      flashNotice("Yangi mahsulot do‘konga muvaffaqiyatli qo‘shildi!");
      await loadAdmin();
      await onDataChanged();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Mahsulot qo‘shishda xatolik.");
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

  const removeProduct = async (productId: number) => {
    hapticImpact("medium");
    await apiRequest(`/api/admin/products/${productId}`, { method: "DELETE" });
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

  const collectNews = async () => {
    setBusy(true);
    try {
      const res = await apiRequest<{ added_pending: number; skipped: number }>(
        "/api/admin/news/collect",
        { method: "POST" }
      );
      flashNotice(`Yangiliklar tekshirildi: ${res.added_pending} ta yangi, ${res.skipped} ta o‘tkazildi.`);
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
      flashNotice(`Zaxira nusxa yaratildi: ${b.filename} (${Math.max(1, Math.round(b.size_bytes / 1024))} KB)`);
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={
        fullScreen
          ? "min-h-screen w-full relative z-10 px-3.5 pt-3 pb-8"
          : "fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-sm"
      }
    >
      <motion.div
        initial={{ y: fullScreen ? 10 : 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className={
          fullScreen
            ? "w-full space-y-4"
            : "w-full max-w-md rounded-t-[32px] auth-glass-shell winter-card-frost p-4 pb-6 max-h-[94vh] overflow-y-auto space-y-4"
        }
      >
        {/* TOP HEADER */}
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
              <RefreshCw className="w-4 h-4" />
            </button>
            {fullScreen ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    onClose();
                  }}
                  aria-label="Ilovani ko‘rish"
                  title="Do‘konni mijoz ko‘zida ko‘rish"
                  className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-ink)] active:scale-90 transition"
                >
                  <Store className="w-4 h-4" />
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact("medium");
                      onLogout();
                    }}
                    aria-label="Admin hisobdan chiqish"
                    title="Chiqish"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-red-500/15 text-red-400 active:scale-90 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                aria-label="Yopish"
                className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-ink)] active:scale-90 transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* LIVE TOAST NOTICE */}
        <AnimatePresence>
          {notice && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="rounded-2xl bg-[var(--app-sage)]/15 border border-[var(--app-sage)]/25 px-3.5 py-2 text-xs font-extrabold text-[var(--app-sage)]"
            >
              {notice}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 4 MAIN ADMIN NAVIGATION TABS */}
        <div className="grid grid-cols-4 gap-1 rounded-full card-surface p-1">
          {(
            [
              ["analytics", "Analitika", BarChart3],
              ["products", "Tovar", ShoppingBag],
              ["orders", "Buyurtma", Package],
              ["system", "Tizim", Database],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = section === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setSection(key);
                }}
                className={`flex items-center justify-center gap-1 rounded-full py-2 text-[10.5px] font-extrabold transition ${
                  active
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                    : "text-[var(--app-muted)]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* ================= SECTION 1: ANALYTICS & VISITORS ================= */}
        {section === "analytics" && stats && (
          <div className="space-y-3.5">
            {/* 4 PRO KPI BENTO CARDS */}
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
                  {stats.orders_count} buyurtma • {stats.pending_orders_count} yangi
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

            {/* ACTIVE VS INACTIVE VISUAL PROPORTION BAR */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[var(--app-primary)]" />
                  Auditoriya holati ({stats.users_count} ona)
                </span>
                <span className="text-[10px] font-bold text-[var(--app-muted)]">
                  {stats.verified_users_count} tasdiqlangan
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
                    Haftalik trend
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                  {stats.weekly_visits.map((pt, i) => {
                    const heightPct = Math.max(14, Math.round((pt.visits / maxWeeklyVisits) * 100));
                    return (
                      <div key={i} className="flex flex-col items-center gap-1 h-full justify-end">
                        <span className="text-[9px] font-extrabold text-[var(--app-muted)]">
                          {pt.visits}
                        </span>
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className="w-full rounded-t-lg blossom-hero transition-all duration-500"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[9.5px] font-bold text-[var(--app-muted)]">
                          {pt.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* VISITORS / USERS LIST (ALL | ACTIVE | INACTIVE) */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold">Foydalanuvchilar</span>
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

              <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                {filteredUsers.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl soft-surface p-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold truncate">{u.name}</span>
                        {u.is_phone_verified && (
                          <ShieldCheck className="w-3 h-3 shrink-0 text-[var(--app-sage)]" />
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--app-muted)] truncate">
                        {u.username ? `@${u.username} • ` : ""}
                        {u.visits_count} tashrif • {u.orders_count} xarid
                      </div>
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
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ================= SECTION 2: PRODUCTS & INVENTORY ================= */}
        {section === "products" && (
          <div className="space-y-3">
            {/* Top Bar: Search + Add Product CTA */}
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
                  hapticImpact("medium");
                  setAddFormOpen((v) => !v);
                  setErrorMsg("");
                }}
                className="shrink-0 inline-flex items-center gap-1 rounded-full blossom-hero specular-rim px-3.5 py-2 text-xs font-extrabold text-white active:scale-95 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{addFormOpen ? "Yopish" : "Tovar qo‘shish"}</span>
              </button>
            </div>

            {/* ADD NEW PRODUCT FORM */}
            <AnimatePresence>
              {addFormOpen && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  onSubmit={addProduct}
                  noValidate
                  className="overflow-hidden card-surface rounded-[24px] p-4 space-y-2.5 text-xs"
                >
                  <div className="text-xs font-extrabold">Do‘konga yangi mahsulot olib kirish</div>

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
                    {busy ? "Saqlanmoqda..." : "Do‘konga qo‘shish"}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {/* EXISTING INVENTORY LIST */}
            <div className="space-y-2">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="card-surface rounded-[22px] p-3 flex items-center gap-3"
                >
                  <img
                    src={p.image_url}
                    alt={p.title}
                    className="h-14 w-14 rounded-2xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-extrabold truncate">{p.title}</div>
                    <div className="text-[10.5px] font-bold text-[var(--app-primary)]">
                      {formatUZS(p.price_uzs)}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[10px]">
                      {p.stock <= 10 ? (
                        <span className="inline-flex items-center gap-0.5 font-extrabold text-amber-400">
                          <AlertTriangle className="w-3 h-3" /> Kam qoldi: {p.stock} ta
                        </span>
                      ) : (
                        <span className="text-[var(--app-muted)]">Omborda: {p.stock} ta</span>
                      )}
                    </div>
                  </div>

                  {/* Quick Stock Controls & Delete */}
                  <div className="flex items-center gap-1 shrink-0">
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
                      onClick={() => removeProduct(p.id)}
                      aria-label="O‘chirish"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-red-500/12 text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ================= SECTION 3: ORDERS MANAGEMENT ================= */}
        {section === "orders" && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ["all", `Barchasi (${orders.length})`],
                  ["pending", "Yangi"],
                  ["delivering", "Yo‘lda"],
                  ["completed", "Yakunlandi"],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setOrderFilter(k);
                  }}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold transition ${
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
                Ushbu bo‘limda buyurtmalar yo‘q
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredOrders.map((ord) => (
                  <div key={ord.id} className="card-surface rounded-[22px] p-3.5 space-y-2.5 text-xs">
                    <div className="flex justify-between font-extrabold">
                      <span>
                        #{ord.order_number} • {ord.customer_name}
                      </span>
                      <span className="text-[var(--app-primary)]">{formatUZS(ord.total_uzs)}</span>
                    </div>
                    <div className="text-[11px] text-[var(--app-muted)] space-y-0.5">
                      <div>Tel: {ord.customer_phone}</div>
                      <div className="truncate">Manzil: {ord.delivery_address}</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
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
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= SECTION 4: SYSTEM (AI NEWS + BACKUPS) ================= */}
        {section === "system" && (
          <div className="space-y-4">
            {/* Database Backup */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-[var(--app-primary)]" /> Ma’lumotlar bazasi (Backup)
                </span>
                <span className="text-[10px] text-[var(--app-muted)]">{backups.length} ta</span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={runBackup}
                className="w-full rounded-full blossom-hero specular-rim py-2.5 text-xs font-extrabold text-white active:scale-[0.98] transition"
              >
                Hozir zaxira nusxa yaratish
              </button>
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

            {/* AI News Moderation */}
            <div className="card-surface rounded-[24px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <Newspaper className="w-4 h-4 text-[var(--app-primary)]" /> AI Yangiliklar
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={collectNews}
                  className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-primary)]"
                >
                  <RefreshCw className={`w-3 h-3 ${busy ? "animate-spin" : ""}`} /> RSS yig‘ish
                </button>
              </div>
              {newsList.slice(0, 5).map((n) => (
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
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
