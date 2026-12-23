"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X, Snowflake, Gift, Tag, History, CheckCircle2 } from "lucide-react";
import {
  DISCOUNT_TIERS,
  EXCLUSIVE_SNOWFLAKE_REWARDS,
  purchaseExclusiveReward,
  redeemDiscountCoupon,
  SnowflakeWallet,
} from "@/lib/snowflakeStore";
import { hapticNotify, hapticSelect } from "@/lib/telegram";

interface Props {
  wallet: SnowflakeWallet;
  onWalletChange: (next: SnowflakeWallet) => void;
  onClose: () => void;
}

export function SnowflakeShopModal({ wallet, onWalletChange, onClose }: Props) {
  const [tab, setTab] = useState<"discounts" | "rewards" | "history">("discounts");
  const [feedback, setFeedback] = useState<string>("");

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 2600);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#171015]/65 backdrop-blur-md">
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full blossom-hero text-white">
              <Snowflake className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight">Qor Parcha Markazi</h2>
              <p className="text-[11px] text-[var(--app-muted)]">
                Har bir buyurtma uchun ❄️ yig‘ing va sovg‘a oling
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Balance Hero Card */}
        <div className="rounded-[26px] blossom-hero specular-rim p-4 text-white flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
              Sizning balansingiz
            </div>
            <div className="mt-1 text-2xl font-extrabold">{wallet.balance} ❄️</div>
            <div className="mt-0.5 text-[11px] text-white/85">
              Har mahsulot: +10 ❄️ • Har buyurtma: +15 ❄️
            </div>
          </div>
          <div className="rounded-2xl bg-white/20 px-3 py-2 text-center backdrop-blur-md">
            <div className="text-sm font-extrabold">
              {wallet.coupons.filter((c) => !c.used).length}
            </div>
            <div className="text-[9px] text-white/85">faol kupon</div>
          </div>
        </div>

        {feedback && (
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-[var(--app-sage)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* Sub-tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-full card-surface p-1">
          {[
            { id: "discounts", label: "Chegirmalar", icon: Tag },
            { id: "rewards", label: "Maxsus sovg‘a", icon: Gift },
            { id: "history", label: "Tarix", icon: History },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                hapticSelect();
                setTab(t.id as "discounts" | "rewards" | "history");
              }}
              className={`flex items-center justify-center gap-1 rounded-full py-2 text-[11px] font-bold transition ${
                tab === t.id
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>

        {tab === "discounts" && (
          <div className="space-y-3">
            {DISCOUNT_TIERS.map((tier) => {
              const canAfford = wallet.balance >= tier.costSnowflakes;
              return (
                <div
                  key={tier.id}
                  className="card-surface rounded-[22px] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-extrabold">{tier.title}</div>
                    <div className="text-[11px] text-[var(--app-muted)] mt-0.5">
                      Savatchada 1 bosishda qo‘llanadi
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const res = redeemDiscountCoupon(tier);
                      if (res.ok) {
                        hapticNotify("success");
                        onWalletChange(res.wallet);
                        showNotice(`${tier.title} olindi! Savatchada 1 bosishda qo‘llang.`);
                      } else {
                        hapticNotify("error");
                      }
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-extrabold transition ${
                      canAfford
                        ? "bg-[var(--app-primary)] text-white active:scale-95"
                        : "soft-surface text-[var(--app-muted)] opacity-60"
                    }`}
                  >
                    {tier.costSnowflakes} ❄️
                  </button>
                </div>
              );
            })}

            {wallet.coupons.filter((c) => !c.used).length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                  Sizning faol kuponlaringiz
                </div>
                {wallet.coupons
                  .filter((c) => !c.used)
                  .map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-2xl bg-emerald-500/12 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-extrabold text-[var(--app-sage)]">{c.title}</span>
                      <span className="rounded-full card-surface px-2.5 py-0.5 text-[10px] font-extrabold">
                        {c.code}
                      </span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        {tab === "rewards" && (
          <div className="space-y-3">
            {EXCLUSIVE_SNOWFLAKE_REWARDS.map((item) => {
              const canAfford = wallet.balance >= item.costSnowflakes;
              return (
                <div
                  key={item.id}
                  className="card-surface rounded-[24px] p-3 flex items-center gap-3"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-16 w-16 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="rounded-full soft-surface px-2 py-0.5 text-[9px] font-extrabold text-[var(--app-primary)]">
                      {item.tag}
                    </span>
                    <div className="mt-1 text-xs font-extrabold leading-snug line-clamp-1">
                      {item.title}
                    </div>
                    <div className="text-[10px] text-[var(--app-muted)] line-clamp-1">
                      {item.subtitle}
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        const res = purchaseExclusiveReward(item);
                        if (res.ok) {
                          hapticNotify("success");
                          onWalletChange(res.wallet);
                          showNotice(`Maxsus buyurtma rasmiylashtirildi: ${item.title}!`);
                        } else {
                          hapticNotify("error");
                        }
                      }}
                      className={`mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        canAfford
                          ? "ink-button active:scale-95"
                          : "soft-surface text-[var(--app-muted)] opacity-60"
                      }`}
                    >
                      {item.costSnowflakes} ❄️ evaziga olish
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-2">
            {wallet.history.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between rounded-2xl soft-surface px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{h.reason}</div>
                  <div className="text-[10px] text-[var(--app-muted)]">
                    {new Date(h.createdAt).toLocaleString("uz-UZ")}
                  </div>
                </div>
                <span
                  className={`shrink-0 font-extrabold ${
                    h.delta > 0 ? "text-[var(--app-sage)]" : "text-[var(--app-primary)]"
                  }`}
                >
                  {h.delta > 0 ? `+${h.delta}` : h.delta} ❄️
                </span>
              </div>
            ))}
          </div>
        )}
      </motion.div>
    </div>
  );
}
