"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  X,
  Snowflake,
  Gift,
  Tag,
  History,
  CheckCircle2,
  Flame,
  Share2,
  Sparkles,
} from "lucide-react";
import {
  claimDailyCheckin,
  DAILY_CHECKIN_REWARDS,
  DISCOUNT_TIERS,
  EXCLUSIVE_SNOWFLAKE_REWARDS,
  getVipTier,
  isCouponActive,
  purchaseExclusiveReward,
  redeemDiscountCoupon,
  SNOWFLAKE_VALUE_UZS,
  SnowflakeRewardItem,
  snowflakesToUzs,
  SnowflakeWallet,
} from "@/lib/snowflakeStore";
import { hapticImpact, hapticNotify, hapticSelect, openExternalUrl } from "@/lib/telegram";
import { formatUZS } from "@/lib/api";

interface Props {
  wallet: SnowflakeWallet;
  initialTab?: "tasks" | "discounts" | "rewards" | "history";
  onWalletChange: (next: SnowflakeWallet) => void;
  onClose: () => void;
}

export function SnowflakeShopModal({
  wallet,
  initialTab = "tasks",
  onWalletChange,
  onClose,
}: Props) {
  const [tab, setTab] = useState<"tasks" | "discounts" | "rewards" | "history">(initialTab);
  const [historyFilter, setHistoryFilter] = useState<"all" | "in" | "out">("all");
  const [feedback, setFeedback] = useState<string>("");

  // Gift checkout mini-form
  const [orderingReward, setOrderingReward] = useState<SnowflakeRewardItem | null>(null);
  const [giftName, setGiftName] = useState("");
  const [giftPhone, setGiftPhone] = useState("+998");
  const [giftAddress, setGiftAddress] = useState("");

  const tier = getVipTier(wallet.lifetimeEarned);
  const activeCoupons = wallet.coupons.filter(isCouponActive);
  const today = new Date().toISOString().slice(0, 10);
  const checkedInToday = wallet.lastCheckinDate === today;

  // Next reachable exclusive gift progress
  const nextReward =
    EXCLUSIVE_SNOWFLAKE_REWARDS.find((r) => r.costSnowflakes > wallet.balance) ||
    EXCLUSIVE_SNOWFLAKE_REWARDS[EXCLUSIVE_SNOWFLAKE_REWARDS.length - 1];
  const rewardProgress = Math.min(100, Math.round((wallet.balance / nextReward.costSnowflakes) * 100));

  const showNotice = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(""), 3000);
  };

  const handleCheckin = () => {
    const res = claimDailyCheckin();
    if (res.ok) {
      hapticNotify("success");
      onWalletChange(res.wallet);
      showNotice(`+${res.earned} ❄️ kunlik kirish bonusi qo‘shildi!`);
    } else {
      hapticNotify("warning");
      showNotice(res.error || "Bugungi bonus olingan");
    }
  };

  const handleReferralShare = () => {
    hapticImpact("light");
    const bot = process.env.NEXT_PUBLIC_BOT_USERNAME || "OnaGo_bot";
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(
      `https://t.me/${bot}?startapp=ref_snow`
    )}&text=${encodeURIComponent(
      "OnaGo Super App ga qo‘shiling va birga ❄️ Qor parcha sovg‘alarini yig‘amiz! 🌷"
    )}`;
    openExternalUrl(shareUrl);
  };

  const handleConfirmGiftOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderingReward || !giftName.trim() || giftPhone.trim().length < 9 || giftAddress.trim().length < 5) {
      hapticNotify("error");
      showNotice("Iltimos, ism, telefon va yetkazish manzilini to‘liq kiriting.");
      return;
    }
    const res = purchaseExclusiveReward(orderingReward, {
      customerName: giftName,
      customerPhone: giftPhone,
      deliveryAddress: giftAddress,
    });
    if (res.ok) {
      hapticNotify("success");
      onWalletChange(res.wallet);
      showNotice(`Maxsus sovg‘a buyurtmasi qabul qilindi: ${orderingReward.title}!`);
      setOrderingReward(null);
      setGiftAddress("");
    }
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
              <h2 className="text-base font-extrabold leading-tight">Qor Parcha 2.0</h2>
              <p className="text-[11px] text-[var(--app-muted)]">
                1 ❄️ = {SNOWFLAKE_VALUE_UZS} so‘m • {tier.badge} {tier.name} ({tier.multiplier}×)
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

        {/* VIP Balance & Next Gift Progress Card */}
        <div className="rounded-[26px] blossom-hero specular-rim p-4 text-white space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
                Balans • {tier.badge} {tier.name}
              </div>
              <div className="mt-1 text-2xl font-extrabold leading-none">{wallet.balance} ❄️</div>
              <div className="mt-1 text-[11px] font-bold text-white/90">
                ≈ {formatUZS(snowflakesToUzs(wallet.balance))} (1 ❄️ = {SNOWFLAKE_VALUE_UZS} so‘m)
              </div>
            </div>
            <div className="rounded-2xl bg-white/20 px-3 py-2 text-center backdrop-blur-md">
              <div className="text-sm font-extrabold">{activeCoupons.length}</div>
              <div className="text-[9px] text-white/85">faol kupon</div>
            </div>
          </div>

          {/* Progress bar to next exclusive gift */}
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] text-white/90 font-semibold">
              <span className="truncate pr-2">Keyingi sovg‘a: {nextReward.title}</span>
              <span className="shrink-0">
                {wallet.balance}/{nextReward.costSnowflakes} ❄️
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-white transition-all duration-500"
                style={{ width: `${rewardProgress}%` }}
              />
            </div>
          </div>
        </div>

        {feedback && (
          <div className="flex items-center gap-2 rounded-2xl bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-[var(--app-sage)]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {/* 4 Sub-tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-full card-surface p-1">
          {[
            { id: "tasks", label: "Yig‘ish", icon: Sparkles },
            { id: "discounts", label: "Chegirma", icon: Tag },
            { id: "rewards", label: "Sovg‘a", icon: Gift },
            { id: "history", label: "Tarix", icon: History },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                hapticSelect();
                setTab(t.id as "tasks" | "discounts" | "rewards" | "history");
              }}
              className={`flex items-center justify-center gap-1 rounded-full py-2 text-[10px] font-bold transition ${
                tab === t.id
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              <t.icon className="w-3 h-3" /> {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: DAILY CHECK-IN & GAMIFICATION */}
        {tab === "tasks" && (
          <div className="space-y-3">
            {/* 7-Day Check-In Streak */}
            <div className="card-surface rounded-[24px] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-extrabold">7 kunlik kirish bonusi</div>
                  <div className="text-[10px] text-[var(--app-muted)]">
                    Ketma-ket kirib +20 ❄️ gacha oling
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-primary)]">
                  <Flame className="w-3 h-3" /> {wallet.checkinStreak} kun
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {DAILY_CHECKIN_REWARDS.map((pts, idx) => {
                  const dayNum = idx + 1;
                  const claimed = dayNum <= wallet.checkinStreak;
                  return (
                    <div
                      key={dayNum}
                      className={`flex flex-col items-center rounded-xl py-1.5 text-[10px] font-extrabold ${
                        claimed
                          ? "bg-[var(--app-primary)] text-white"
                          : "soft-surface text-[var(--app-muted)]"
                      }`}
                    >
                      <span className="text-[8px] opacity-80">{dayNum}-k</span>
                      <span>+{pts}</span>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={checkedInToday}
                onClick={handleCheckin}
                className="w-full rounded-full ink-button py-2.5 text-xs font-extrabold disabled:opacity-50 active:scale-[0.98] transition"
              >
                {checkedInToday ? "✓ Bugungi bonus olindi" : "Bugungi ❄️ bonusni olish"}
              </button>
            </div>

            {/* Other Earning Ways */}
            <div className="card-surface rounded-[24px] p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold">Dugonangizni taklif qiling</div>
                <div className="text-[10px] text-[var(--app-muted)]">
                  Har bir taklif uchun +25 ❄️ sovg‘a
                </div>
              </div>
              <button
                type="button"
                onClick={handleReferralShare}
                className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--app-primary)]/15 px-3 py-2 text-[11px] font-extrabold text-[var(--app-primary)]"
              >
                <Share2 className="w-3.5 h-3.5" /> Ulashish
              </button>
            </div>

            <div className="soft-surface rounded-[22px] p-3.5 text-[11px] space-y-1 text-[var(--app-muted)]">
              <div className="font-extrabold text-[var(--app-text)]">Qanday ❄️ yig‘iladi?</div>
              <div>• Har 25 000 so‘m xaridga: <strong>+3 ❄️ × {tier.multiplier} (VIP)</strong></div>
              <div>• Haftanoma kunlik rejasini 100% bajarish: <strong>+5 ❄️</strong></div>
              <div>• 7 kunlik kirish seriyasi: <strong>+51 ❄️ gacha</strong></div>
            </div>
          </div>
        )}

        {/* TAB 2: DISCOUNT COUPONS WITH MIN ORDER & 14-DAY VALIDITY */}
        {tab === "discounts" && (
          <div className="space-y-3">
            {DISCOUNT_TIERS.map((t) => {
              const canAfford = wallet.balance >= t.costSnowflakes;
              return (
                <div
                  key={t.id}
                  className="card-surface rounded-[22px] p-3.5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-extrabold">{t.title}</div>
                    <div className="text-[10px] text-[var(--app-muted)] mt-0.5">
                      Min. xarid: {formatUZS(t.minOrderUzs)} • {t.validDays} kun amal qiladi
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const res = redeemDiscountCoupon(t);
                      if (res.ok) {
                        hapticNotify("success");
                        onWalletChange(res.wallet);
                        showNotice(`${t.title} kuponi olindi! Savatchada qo‘llang.`);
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
                    {t.costSnowflakes} ❄️
                  </button>
                </div>
              );
            })}

            {activeCoupons.length > 0 && (
              <div className="space-y-2 pt-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                  Faol kuponlaringiz
                </div>
                {activeCoupons.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-2xl bg-emerald-500/12 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-[var(--app-sage)]">{c.title}</div>
                      <div className="text-[10px] text-[var(--app-muted)]">
                        Min. {formatUZS(c.minOrderUzs)} • {new Date(c.expiresAt).toLocaleDateString("uz-UZ")} gacha
                      </div>
                    </div>
                    <span className="rounded-full card-surface px-2.5 py-0.5 text-[10px] font-extrabold">
                      {c.code}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: EXCLUSIVE GIFTS WITH FULL DELIVERY FORM */}
        {tab === "rewards" && (
          <div className="space-y-3">
            {orderingReward ? (
              <form onSubmit={handleConfirmGiftOrder} noValidate className="card-surface rounded-[24px] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-extrabold">Sovg‘ani yetkazish ma&apos;lumotlari</div>
                  <button
                    type="button"
                    onClick={() => setOrderingReward(null)}
                    className="text-[11px] font-bold text-[var(--app-muted)]"
                  >
                    Bekor
                  </button>
                </div>
                <div className="flex items-center gap-2.5 rounded-2xl soft-surface p-2.5">
                  <img
                    src={orderingReward.imageUrl}
                    alt={orderingReward.title}
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold line-clamp-1">{orderingReward.title}</div>
                    <div className="text-[11px] font-extrabold text-[var(--app-primary)]">
                      {orderingReward.costSnowflakes} ❄️ (0 so‘m)
                    </div>
                  </div>
                </div>
                <input
                  value={giftName}
                  onChange={(e) => setGiftName(e.target.value)}
                  placeholder="Ismingiz"
                  className="w-full rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
                />
                <input
                  value={giftPhone}
                  onChange={(e) => setGiftPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="w-full rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
                />
                <input
                  value={giftAddress}
                  onChange={(e) => setGiftAddress(e.target.value)}
                  placeholder="Yetkazib berish manzili"
                  className="w-full rounded-2xl soft-surface px-3.5 py-2.5 text-xs outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-full bg-[var(--app-primary)] py-3 text-xs font-extrabold text-white"
                >
                  {orderingReward.costSnowflakes} ❄️ evaziga tasdiqlash
                </button>
              </form>
            ) : (
              <>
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
                            hapticSelect();
                            setOrderingReward(item);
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

                {wallet.rewardOrders.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-muted)]">
                      Sovg‘a buyurtmalaringiz
                    </div>
                    {wallet.rewardOrders.map((ro) => (
                      <div
                        key={ro.id}
                        className="rounded-2xl soft-surface p-3 text-xs space-y-0.5"
                      >
                        <div className="flex justify-between font-extrabold">
                          <span>#{ro.id} • {ro.title}</span>
                          <span className="text-[var(--app-sage)]">{ro.status}</span>
                        </div>
                        <div className="text-[10px] text-[var(--app-muted)]">
                          📍 {ro.deliveryAddress} • 📞 {ro.customerPhone}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 4: FULL SNOWFLAKE HISTORY LEDGER (WITH IN/OUT FILTER + UZS VALUE) */}
        {tab === "history" && (
          <div className="space-y-3">
            {(() => {
              const totalIn = wallet.history
                .filter((h) => h.delta > 0)
                .reduce((a, h) => a + h.delta, 0);
              const totalOut = wallet.history
                .filter((h) => h.delta < 0)
                .reduce((a, h) => a + Math.abs(h.delta), 0);
              const filteredHist = wallet.history.filter((h) => {
                if (historyFilter === "in") return h.delta > 0;
                if (historyFilter === "out") return h.delta < 0;
                return true;
              });

              return (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl soft-surface p-3">
                      <div className="text-[10px] font-bold text-[var(--app-muted)]">
                        Jami yig‘ilgan
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-[var(--app-sage)]">
                        +{totalIn} ❄️
                      </div>
                      <div className="text-[10px] font-semibold text-[var(--app-muted)]">
                        = {formatUZS(snowflakesToUzs(totalIn))}
                      </div>
                    </div>
                    <div className="rounded-2xl soft-surface p-3">
                      <div className="text-[10px] font-bold text-[var(--app-muted)]">
                        Jami sarflangan
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-[var(--app-primary)]">
                        -{totalOut} ❄️
                      </div>
                      <div className="text-[10px] font-semibold text-[var(--app-muted)]">
                        = {formatUZS(snowflakesToUzs(totalOut))}
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex rounded-full card-surface p-1 text-[10.5px] font-extrabold">
                    {(
                      [
                        ["all", `Barchasi (${wallet.history.length})`],
                        ["in", "Yig‘ilgan (+)"],
                        ["out", "Sarflangan (-)"],
                      ] as const
                    ).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          hapticSelect();
                          setHistoryFilter(k);
                        }}
                        className={`rounded-full px-3 py-1 transition ${
                          historyFilter === k
                            ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                            : "text-[var(--app-muted)]"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {filteredHist.length === 0 ? (
                    <div className="rounded-2xl soft-surface p-5 text-center text-xs text-[var(--app-muted)]">
                      Bu bo‘limda hali harakatlar yo‘q
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredHist.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-center justify-between gap-2.5 rounded-2xl soft-surface px-3.5 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold leading-snug">{h.reason}</div>
                            <div className="text-[10px] text-[var(--app-muted)]">
                              {new Date(h.createdAt).toLocaleString("uz-UZ")}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div
                              className={`font-extrabold ${
                                h.delta > 0 ? "text-[var(--app-sage)]" : "text-[var(--app-primary)]"
                              }`}
                            >
                              {h.delta > 0 ? `+${h.delta}` : h.delta} ❄️
                            </div>
                            <div className="text-[9.5px] font-semibold text-[var(--app-muted)]">
                              {h.delta > 0 ? "+" : "-"}
                              {formatUZS(snowflakesToUzs(Math.abs(h.delta)))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </motion.div>
    </div>
  );
}
