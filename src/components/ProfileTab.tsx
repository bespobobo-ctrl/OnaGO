"use client";

import { useEffect, useState } from "react";
import {
  Package,
  Wallet,
  Bell,
  Shield,
  SlidersHorizontal,
  Trash2,
  Plus,
  Award,
  Snowflake,
} from "lucide-react";
import { BudgetSummary, Order, SegmentOption, UserProfile } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";
import { loadSnowflakeWallet, SnowflakeWallet } from "@/lib/snowflakeStore";
import { SnowflakeShopModal } from "./SnowflakeShopModal";

interface Props {
  user: UserProfile | null;
  segments: SegmentOption[];
  orders: Order[];
  budget: BudgetSummary | null;
  onChangeSegment: () => void;
  onUserUpdated: (u: UserProfile) => void;
  onBudgetUpdated: () => Promise<void>;
  onOpenAdmin: () => void;
}

const ORDER_STEPS = [
  { key: "accepted", label: "Qabul qilindi" },
  { key: "confirmed", label: "Tasdiqlandi" },
  { key: "preparing", label: "Tayyorlanmoqda" },
  { key: "delivering", label: "Yetkazilmoqda" },
  { key: "completed", label: "Yakunlandi" },
];

export function ProfileTab({
  user,
  segments,
  orders,
  budget,
  onChangeSegment,
  onUserUpdated,
  onBudgetUpdated,
  onOpenAdmin,
}: Props) {
  const [entryType, setEntryType] = useState<"expense" | "income">("expense");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Oziq-ovqat");
  const [amount, setAmount] = useState("");
  const [wallet, setWallet] = useState<SnowflakeWallet>(() => loadSnowflakeWallet());
  const [snowOpen, setSnowOpen] = useState(false);

  useEffect(() => {
    setWallet(loadSnowflakeWallet());
    const sync = () => setWallet(loadSnowflakeWallet());
    window.addEventListener("onalar-snowflake-updated", sync);
    return () => window.removeEventListener("onalar-snowflake-updated", sync);
  }, []);

  if (!user) return null;

  const currentSeg = segments.find((s) => s.id === user.segment);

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
    const num = parseInt(amount, 10);
    if (!title.trim() || !num || num <= 0) return;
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
    await apiRequest(`/api/ai/budget/${id}`, { method: "DELETE" });
    await onBudgetUpdated();
  };

  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      {/* Profile Header */}
      <section className="card-surface rounded-[28px] p-4 flex items-center gap-3.5">
        <div className="flex h-14 w-14 items-center justify-center rounded-full blossom-hero text-xl font-extrabold text-white">
          {user.first_name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-extrabold truncate">
            {user.first_name} {user.last_name || ""}
          </h1>
          <div className="text-xs text-[var(--app-muted)]">
            {currentSeg ? `${currentSeg.emoji} ${currentSeg.label}` : "Segment tanlanmagan"}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-0.5 text-[11px] font-bold text-[var(--app-primary)]">
              <Award className="w-3.5 h-3.5" /> {formatUZS(user.bonus_points)}
            </span>
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setSnowOpen(true);
              }}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--app-primary)]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
            >
              <Snowflake className="w-3 h-3" /> {wallet.balance} Qor parcha
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onChangeSegment}
          className="rounded-xl soft-surface p-2.5 text-[var(--app-primary)]"
          title="Segmentni o'zgartirish"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </section>

      {/* Admin Panel Shortcut */}
      {user.is_admin && (
        <button
          type="button"
          onClick={onOpenAdmin}
          className="w-full flex items-center justify-between rounded-[26px] bg-[#1f161a] p-4 text-white shadow-xl"
        >
          <div className="flex items-center gap-3">
            <Shield className="w-5 h-5 text-rose-300" />
            <div className="text-left">
              <div className="text-sm font-extrabold">Admin Panel & Backup</div>
              <div className="text-[11px] text-white/75">
                Buyurtmalar, mahsulotlar, AI yangiliklar va zaxira nusxalar
              </div>
            </div>
          </div>
          <span className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-bold">Ochish</span>
        </button>
      )}

      {/* Orders & Live Status Timeline (includes both Shop & Qor Parcha Gift Orders!) */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2">
          <Package className="w-4 h-4 text-[var(--app-primary)]" />
          <h2 className="text-base font-extrabold">
            Buyurtmalarim ({orders.length + wallet.rewardOrders.length})
          </h2>
        </div>

        {orders.length === 0 && wallet.rewardOrders.length === 0 ? (
          <div className="card-surface rounded-2xl p-4 text-xs text-[var(--app-muted)] text-center">
            Hali buyurtma bermagansiz. Do‘kon bo‘limidan ilk xaridingizni qiling!
          </div>
        ) : (
          <div className="space-y-3">
            {wallet.rewardOrders.map((ro) => (
              <div key={ro.id} className="card-surface winter-card-frost rounded-2xl p-3.5 space-y-1.5">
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
              return (
                <div key={order.id} className="card-surface rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">#{order.order_number}</span>
                    <span className="rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                      {order.status_label}
                    </span>
                  </div>

                  {/* Progress Timeline */}
                  <div className="flex items-center gap-1">
                    {ORDER_STEPS.map((s, idx) => (
                      <div
                        key={s.key}
                        className={`h-1.5 flex-1 rounded-full ${
                          idx <= stepIndex ? "bg-[var(--app-primary)]" : "bg-[var(--app-border)]"
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--app-muted)]">
                      {order.items.length} xil mahsulot
                    </span>
                    <span className="font-extrabold">{formatUZS(order.total_uzs)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Family Budget Tracker */}
      <section className="card-surface rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[var(--app-primary)]" />
          <h2 className="text-base font-extrabold">Oilaviy budjet</h2>
        </div>

        {budget && (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-500/10 p-2">
              <div className="text-[10px] text-[var(--app-muted)]">Kirim</div>
              <div className="text-xs font-extrabold text-[var(--app-sage)]">
                {budget.total_income_uzs.toLocaleString("ru-RU")}
              </div>
            </div>
            <div className="rounded-xl bg-rose-500/10 p-2">
              <div className="text-[10px] text-[var(--app-muted)]">Chiqim</div>
              <div className="text-xs font-extrabold text-[var(--app-primary)]">
                {budget.total_expense_uzs.toLocaleString("ru-RU")}
              </div>
            </div>
            <div className="rounded-xl soft-surface p-2">
              <div className="text-[10px] text-[var(--app-muted)]">Qoldiq</div>
              <div className="text-xs font-extrabold">
                {budget.balance_uzs.toLocaleString("ru-RU")}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={addBudget} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setEntryType("expense")}
              className={`rounded-xl py-1.5 text-xs font-bold border ${
                entryType === "expense"
                  ? "border-[var(--app-primary)] bg-rose-500/10 text-[var(--app-primary)]"
                  : "border-[var(--app-border)] text-[var(--app-muted)]"
              }`}
            >
              Chiqim (-)
            </button>
            <button
              type="button"
              onClick={() => setEntryType("income")}
              className={`rounded-xl py-1.5 text-xs font-bold border ${
                entryType === "income"
                  ? "border-[var(--app-sage)] bg-emerald-500/10 text-[var(--app-sage)]"
                  : "border-[var(--app-border)] text-[var(--app-muted)]"
              }`}
            >
              Kirim (+)
            </button>
          </div>
          <div className="flex gap-2">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nomi (masalan: Mevalar)"
              className="flex-1 rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-xs outline-none"
            />
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Summa"
              className="w-28 rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-xs outline-none"
            />
            <button
              type="submit"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--app-primary)] text-white shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </form>

        {budget && budget.entries.length > 0 && (
          <div className="space-y-1.5 pt-1">
            {budget.entries.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-xs py-1 border-b last:border-b-0 border-[var(--app-border)]"
              >
                <div>
                  <span className="font-semibold">{entry.title}</span>
                  <span className="ml-1.5 text-[10px] text-[var(--app-muted)]">{entry.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-bold ${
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
                    className="text-[var(--app-muted)] hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Notification Preferences */}
      <section className="card-surface rounded-3xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-[var(--app-primary)]" />
          <h2 className="text-base font-extrabold">Telegram bildirishnomalar</h2>
        </div>
        {(
          [
            ["notify_daily_tip", "Har kungi foydali maslahat"],
            ["notify_discounts", "Haftalik chegirmalar va aksiyalar"],
            ["notify_orders", "Buyurtma holati o‘zgarishlari"],
            ["notify_news", "Tekshirilgan AI yangiliklari"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex items-center justify-between text-xs cursor-pointer">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={user[key]}
              onChange={() => toggleNotify(key)}
              className="h-4 w-4 accent-[var(--app-primary)]"
            />
          </label>
        ))}
      </section>
      {snowOpen && (
        <SnowflakeShopModal
          wallet={wallet}
          onWalletChange={setWallet}
          onClose={() => setSnowOpen(false)}
        />
      )}
    </div>
  );
}
