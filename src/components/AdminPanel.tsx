"use client";

import { useEffect, useState } from "react";
import {
  X,
  Database,
  RefreshCw,
  Check,
  Ban,
  Package,
  Newspaper,
  PlusCircle,
} from "lucide-react";
import { AdminStats, AINews, BackupLog, Category, Order } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { hapticNotify } from "@/lib/telegram";

interface Props {
  categories: Category[];
  onClose: () => void;
  onDataChanged: () => Promise<void>;
}

export function AdminPanel({ categories, onClose, onDataChanged }: Props) {
  const [section, setSection] = useState<"orders" | "products" | "news" | "backups">("orders");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [newsList, setNewsList] = useState<AINews[]>([]);
  const [backups, setBackups] = useState<BackupLog[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  // Add product form
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [catId, setCatId] = useState<number>(categories[0]?.id || 1);
  const [desc, setDesc] = useState("");
  const [imageUrl, setImageUrl] = useState(
    "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80"
  );

  const loadAdmin = async () => {
    const [st, ords, nws, bks] = await Promise.all([
      apiRequest<AdminStats>("/api/admin/stats"),
      apiRequest<Order[]>("/api/admin/orders"),
      apiRequest<AINews[]>("/api/admin/news"),
      apiRequest<BackupLog[]>("/api/admin/backups"),
    ]);
    setStats(st);
    setOrders(ords);
    setNewsList(nws);
    setBackups(bks);
  };

  useEffect(() => {
    loadAdmin();
  }, []);

  const changeOrderStatus = async (orderId: number, status: string) => {
    await apiRequest(`/api/admin/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    hapticNotify("success");
    await loadAdmin();
    await onDataChanged();
  };

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiRequest("/api/admin/products", {
        method: "POST",
        body: JSON.stringify({
          category_id: catId,
          title,
          description: desc,
          price_uzs: parseInt(price, 10),
          image_url: imageUrl,
          is_featured: true,
        }),
      });
      hapticNotify("success");
      setTitle("");
      setPrice("");
      setDesc("");
      setNotice("Yangi mahsulot qo‘shildi!");
      await loadAdmin();
      await onDataChanged();
    } finally {
      setBusy(false);
    }
  };

  const collectNews = async () => {
    setBusy(true);
    setNotice("");
    try {
      const res = await apiRequest<{ added_pending: number; skipped: number }>(
        "/api/admin/news/collect",
        { method: "POST" }
      );
      setNotice(`Yangiliklar tekshirildi: ${res.added_pending} ta yangi, ${res.skipped} ta o‘tkazildi.`);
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
      setNotice(`Zaxira nusxa yaratildi: ${b.filename} (${Math.round(b.size_bytes / 1024)} KB)`);
      await loadAdmin();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-t-3xl card-surface p-5 max-h-[92vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold">Admin Panel & Backup</h2>
            <p className="text-[11px] text-[var(--app-muted)]">Platforma boshqaruvi va zaxira tizimi</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* KPI Cards */}
        {stats && (
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-2xl soft-surface p-3">
              <div className="text-[10px] text-[var(--app-muted)]">Umumiy tushum</div>
              <div className="text-sm font-extrabold text-[var(--app-primary)] mt-0.5">
                {formatUZS(stats.revenue_uzs)}
              </div>
            </div>
            <div className="rounded-2xl soft-surface p-3">
              <div className="text-[10px] text-[var(--app-muted)]">Buyurtmalar / Foydalanuvchilar</div>
              <div className="text-sm font-extrabold mt-0.5">
                {stats.orders_count} ta • {stats.users_count} ona
              </div>
            </div>
          </div>
        )}

        {notice && (
          <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-[var(--app-sage)]">
            {notice}
          </div>
        )}

        {/* Section Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-2xl soft-surface p-1 text-[11px] font-bold">
          {[
            ["orders", "Buyurtma", Package],
            ["products", "Mahsulot", PlusCircle],
            ["news", "AI News", Newspaper],
            ["backups", "Backup", Database],
          ].map(([key, label]) => (
            <button
              key={key as string}
              type="button"
              onClick={() => setSection(key as "orders" | "products" | "news" | "backups")}
              className={`rounded-xl py-2 ${
                section === key
                  ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              {label as string}
            </button>
          ))}
        </div>

        {section === "orders" && (
          <div className="space-y-2.5">
            {orders.length === 0 ? (
              <p className="text-xs text-[var(--app-muted)] text-center py-4">Buyurtmalar yo‘q</p>
            ) : (
              orders.map((ord) => (
                <div key={ord.id} className="rounded-2xl border border-[var(--app-border)] p-3 space-y-2 text-xs">
                  <div className="flex justify-between font-bold">
                    <span>#{ord.order_number} • {ord.customer_name}</span>
                    <span className="text-[var(--app-primary)]">{formatUZS(ord.total_uzs)}</span>
                  </div>
                  <div className="text-[11px] text-[var(--app-muted)]">
                    📞 {ord.customer_phone} • 📍 {ord.delivery_address}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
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
              ))
            )}
          </div>
        )}

        {section === "products" && (
          <form onSubmit={addProduct} className="space-y-2.5 text-xs">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Mahsulot nomi"
              className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2.5"
            />
            <input
              required
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="Narxi (so'm)"
              className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2.5"
            />
            <div className="flex flex-wrap gap-1.5">
              {categories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCatId(c.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                    catId === c.id
                      ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                      : "soft-surface text-[var(--app-muted)]"
                  }`}
                >
                  {c.icon} {c.name}
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mahsulot haqida batafsil ma'lumot"
              className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2.5"
            />
            <input
              required
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Rasm URL manzili"
              className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2.5"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-[var(--app-primary)] py-3 font-bold text-white"
            >
              Mahsulot qo‘shish
            </button>
          </form>
        )}

        {section === "news" && (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={collectNews}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)] py-2.5 text-xs font-bold text-white"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`} />
              Rasmiy RSS dan yangilik yig‘ish
            </button>

            <div className="space-y-2.5">
              {newsList.map((n) => (
                <div key={n.id} className="rounded-2xl border border-[var(--app-border)] p-3 text-xs space-y-2">
                  <div className="flex justify-between text-[10px]">
                    <span className="font-bold">{n.source_name}</span>
                    <span className="uppercase font-extrabold text-[var(--app-primary)]">
                      {n.verification_status}
                    </span>
                  </div>
                  <div className="font-bold">{n.title_uz}</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => reviewNews(n.id, "approve")}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500/15 py-1.5 font-bold text-[var(--app-sage)]"
                    >
                      <Check className="w-3.5 h-3.5" /> Tasdiqlash
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewNews(n.id, "reject")}
                      className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-red-500/10 py-1.5 font-bold text-red-500"
                    >
                      <Ban className="w-3.5 h-3.5" /> Rad etish
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "backups" && (
          <div className="space-y-3">
            <button
              type="button"
              disabled={busy}
              onClick={runBackup}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--app-primary)] py-3 text-xs font-bold text-white"
            >
              <Database className="w-4 h-4" />
              Hozir ma&apos;lumotlar bazasini zaxiralash (Backup)
            </button>

            <div className="space-y-2">
              {backups.length === 0 ? (
                <p className="text-xs text-[var(--app-muted)] text-center py-4">
                  Hali zaxira nusxalar yaratilmagan
                </p>
              ) : (
                backups.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-2xl border border-[var(--app-border)] p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-bold truncate">{b.filename}</div>
                      <div className="text-[10px] text-[var(--app-muted)]">
                        {b.db_engine.toUpperCase()} • {Math.max(1, Math.round(b.size_bytes / 1024))} KB •{" "}
                        {new Date(b.created_at).toLocaleString("uz-UZ")}
                      </div>
                    </div>
                    <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[var(--app-sage)]">
                      {b.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
