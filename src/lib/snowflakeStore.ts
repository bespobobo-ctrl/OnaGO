export interface SnowflakeCoupon {
  id: string;
  code: string;
  title: string;
  discountUzs: number;
  minOrderUzs: number;
  costSnowflakes: number;
  used: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface SnowflakeRewardOrder {
  id: string;
  rewardId: string;
  title: string;
  costSnowflakes: number;
  imageUrl: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  status: string;
  createdAt: string;
}

export interface SnowflakeHistoryItem {
  id: string;
  delta: number;
  reason: string;
  createdAt: string;
}

export interface SnowflakeWallet {
  balance: number;
  lifetimeEarned: number;
  checkinStreak: number;
  lastCheckinDate: string | null; // YYYY-MM-DD
  lastPlannerBonusDate: string | null; // YYYY-MM-DD
  coupons: SnowflakeCoupon[];
  rewardOrders: SnowflakeRewardOrder[];
  history: SnowflakeHistoryItem[];
}

export interface SnowflakeRewardItem {
  id: string;
  title: string;
  subtitle: string;
  costSnowflakes: number;
  imageUrl: string;
  tag: string;
}

export interface DiscountTier {
  id: string;
  codePrefix: string;
  title: string;
  discountUzs: number;
  minOrderUzs: number;
  costSnowflakes: number;
  validDays: number;
}

export interface VipTierInfo {
  name: string;
  badge: string;
  multiplier: number;
  nextTierName: string | null;
  nextTierAt: number | null;
  progressPercent: number;
}

export const SNOWFLAKE_VALUE_UZS = 100;

export function snowflakesToUzs(count: number): number {
  return Math.max(0, Math.round(count)) * SNOWFLAKE_VALUE_UZS;
}

export const DAILY_CHECKIN_REWARDS = [2, 3, 4, 5, 7, 10, 20];

export const DISCOUNT_TIERS: DiscountTier[] = [
  {
    id: "tier-15k",
    codePrefix: "QOR15",
    title: "15 000 so‘m chegirma",
    discountUzs: 15000,
    minOrderUzs: 100000,
    costSnowflakes: 150,
    validDays: 14,
  },
  {
    id: "tier-30k",
    codePrefix: "QOR30",
    title: "30 000 so‘m chegirma",
    discountUzs: 30000,
    minOrderUzs: 200000,
    costSnowflakes: 300,
    validDays: 14,
  },
  {
    id: "tier-50k",
    codePrefix: "QOR50",
    title: "50 000 so‘m VIP chegirma",
    discountUzs: 50000,
    minOrderUzs: 300000,
    costSnowflakes: 500,
    validDays: 14,
  },
];

export const EXCLUSIVE_SNOWFLAKE_REWARDS: SnowflakeRewardItem[] = [
  {
    id: "rew-tales",
    title: "Qishki ertaklar audio & PDF to‘plami",
    subtitle: "O‘zbek tilida 15 ta tinchlantiruvchi kechki ertak",
    costSnowflakes: 150,
    imageUrl: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80",
    tag: "Raqamli sovg‘a",
  },
  {
    id: "rew-socks",
    title: "Yumshoq qishki chaqaloq paypoqchalari",
    subtitle: "100% tabiiy jun-paxta, sovg‘a o‘ramida",
    costSnowflakes: 250,
    imageUrl: "https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=600&q=80",
    tag: "Maxsus sovg‘a",
  },
  {
    id: "rew-spa",
    title: "Onalar uchun qishki SPA parvarish qutisi",
    subtitle: "Qo‘l kremi, tabiiy lavanda tuzi va xushbo‘y sham",
    costSnowflakes: 500,
    imageUrl: "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80",
    tag: "VIP onalar uchun",
  },
  {
    id: "rew-montessori",
    title: "Montessori maxsus yog‘och sovg‘a to‘plami",
    subtitle: "Faqat Qor parcha egalari uchun cheklangan seriya",
    costSnowflakes: 900,
    imageUrl: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80",
    tag: "Eksklyuziv",
  },
];

const STORAGE_KEY = "onalar_snowflake_wallet_v2";

function todayIsoDate(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getVipTier(lifetimeEarned: number): VipTierInfo {
  if (lifetimeEarned >= 300) {
    return {
      name: "Brilliant VIP",
      badge: "👑",
      multiplier: 2.0,
      nextTierName: null,
      nextTierAt: null,
      progressPercent: 100,
    };
  }
  if (lifetimeEarned >= 100) {
    return {
      name: "Oltin ona",
      badge: "🌟",
      multiplier: 1.5,
      nextTierName: "Brilliant VIP",
      nextTierAt: 300,
      progressPercent: Math.min(100, Math.round(((lifetimeEarned - 100) / 200) * 100)),
    };
  }
  return {
    name: "Kumush ona",
    badge: "❄️",
    multiplier: 1.0,
    nextTierName: "Oltin ona",
    nextTierAt: 100,
    progressPercent: Math.min(100, Math.round((lifetimeEarned / 100) * 100)),
  };
}

export function loadSnowflakeWallet(): SnowflakeWallet {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("onalar_snowflake_wallet_v1");
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<SnowflakeWallet>;
        const balance = parsed.balance ?? 35;
        return {
          balance,
          lifetimeEarned: parsed.lifetimeEarned ?? Math.max(35, balance),
          checkinStreak: parsed.checkinStreak ?? 0,
          lastCheckinDate: parsed.lastCheckinDate ?? null,
          lastPlannerBonusDate: parsed.lastPlannerBonusDate ?? null,
          coupons: (parsed.coupons ?? []).map((c) => ({
            ...c,
            minOrderUzs: c.minOrderUzs ?? 100000,
            expiresAt:
              c.expiresAt ??
              new Date(Date.now() + 14 * 86400000).toISOString(),
          })),
          rewardOrders: parsed.rewardOrders ?? [],
          history: parsed.history ?? [],
        };
      } catch {
        // reset
      }
    }
  }
  const initial: SnowflakeWallet = {
    balance: 35,
    lifetimeEarned: 35,
    checkinStreak: 0,
    lastCheckinDate: null,
    lastPlannerBonusDate: null,
    coupons: [],
    rewardOrders: [],
    history: [
      {
        id: "welcome-snow",
        delta: 35,
        reason: "Xush kelibsiz sovg‘asi ❄️",
        createdAt: new Date().toISOString(),
      },
    ],
  };
  saveSnowflakeWallet(initial);
  return initial;
}

export function saveSnowflakeWallet(wallet: SnowflakeWallet): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wallet));
    window.dispatchEvent(new Event("onalar-snowflake-updated"));
  }
}

export function calculateEarnedSnowflakes(subtotalUzs: number, lifetimeEarned = 35): number {
  const tier = getVipTier(lifetimeEarned);
  const base = Math.max(10, Math.round((subtotalUzs / 25000) * 3));
  return Math.round(base * tier.multiplier);
}

export function awardSnowflakesForOrder(orderNumber: string, subtotalUzs: number): {
  earned: number;
  wallet: SnowflakeWallet;
} {
  const wallet = loadSnowflakeWallet();
  const earned = calculateEarnedSnowflakes(subtotalUzs, wallet.lifetimeEarned);
  wallet.balance += earned;
  wallet.lifetimeEarned += earned;
  wallet.history.unshift({
    id: `earn-${Date.now()}`,
    delta: earned,
    reason: `Buyurtma #${orderNumber} (${getVipTier(wallet.lifetimeEarned).multiplier}× VIP)`,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { earned, wallet };
}

export function claimDailyCheckin(): {
  ok: boolean;
  earned: number;
  wallet: SnowflakeWallet;
  error?: string;
} {
  const wallet = loadSnowflakeWallet();
  const today = todayIsoDate();
  if (wallet.lastCheckinDate === today) {
    return { ok: false, earned: 0, wallet, error: "Bugungi kunlik sovg‘a allaqachon olingan" };
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yKey = `${yesterdayDate.getFullYear()}-${String(yesterdayDate.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(yesterdayDate.getDate()).padStart(2, "0")}`;

  const nextStreak =
    wallet.lastCheckinDate === yKey ? (wallet.checkinStreak % 7) + 1 : 1;
  const earned = DAILY_CHECKIN_REWARDS[nextStreak - 1] ?? 2;

  wallet.checkinStreak = nextStreak;
  wallet.lastCheckinDate = today;
  wallet.balance += earned;
  wallet.lifetimeEarned += earned;
  wallet.history.unshift({
    id: `checkin-${Date.now()}`,
    delta: earned,
    reason: `Kunlik kirish bonusi (${nextStreak}-kun) ❄️`,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { ok: true, earned, wallet };
}

export function awardCustomSnowflakes(amount: number, reason: string): SnowflakeWallet {
  const wallet = loadSnowflakeWallet();
  wallet.balance += amount;
  wallet.lifetimeEarned += amount;
  wallet.history.unshift({
    id: `quest-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    delta: amount,
    reason,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return wallet;
}

export function awardPlannerCompletionBonus(): { awarded: boolean; wallet: SnowflakeWallet } {
  const wallet = loadSnowflakeWallet();
  const today = todayIsoDate();
  if (wallet.lastPlannerBonusDate === today) {
    return { awarded: false, wallet };
  }
  wallet.lastPlannerBonusDate = today;
  wallet.balance += 5;
  wallet.lifetimeEarned += 5;
  wallet.history.unshift({
    id: `planner-${Date.now()}`,
    delta: 5,
    reason: "Haftanoma kunlik rejasi 100% bajarildi 🌷",
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { awarded: true, wallet };
}

export function isCouponActive(c: SnowflakeCoupon): boolean {
  return !c.used && new Date(c.expiresAt).getTime() > Date.now();
}

export function redeemDiscountCoupon(tier: DiscountTier): {
  ok: boolean;
  error?: string;
  wallet: SnowflakeWallet;
  coupon?: SnowflakeCoupon;
} {
  const wallet = loadSnowflakeWallet();
  if (wallet.balance < tier.costSnowflakes) {
    return { ok: false, error: "Qor parchalaringiz yetarli emas", wallet };
  }
  const expiresAt = new Date(Date.now() + tier.validDays * 86400000).toISOString();
  const coupon: SnowflakeCoupon = {
    id: `cpn-${Date.now()}`,
    code: `${tier.codePrefix}-${Math.floor(100 + Math.random() * 900)}`,
    title: tier.title,
    discountUzs: tier.discountUzs,
    minOrderUzs: tier.minOrderUzs,
    costSnowflakes: tier.costSnowflakes,
    used: false,
    expiresAt,
    createdAt: new Date().toISOString(),
  };
  wallet.balance -= tier.costSnowflakes;
  wallet.coupons.unshift(coupon);
  wallet.history.unshift({
    id: `spend-cpn-${Date.now()}`,
    delta: -tier.costSnowflakes,
    reason: `Chegirma kuponi: ${tier.title}`,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { ok: true, wallet, coupon };
}

export function markCouponUsed(couponId: string): void {
  const wallet = loadSnowflakeWallet();
  wallet.coupons = wallet.coupons.map((c) => (c.id === couponId ? { ...c, used: true } : c));
  saveSnowflakeWallet(wallet);
}

export function purchaseExclusiveReward(
  item: SnowflakeRewardItem,
  delivery: { customerName: string; customerPhone: string; deliveryAddress: string }
): {
  ok: boolean;
  error?: string;
  wallet: SnowflakeWallet;
} {
  const wallet = loadSnowflakeWallet();
  if (wallet.balance < item.costSnowflakes) {
    return { ok: false, error: "Qor parchalaringiz yetarli emas", wallet };
  }
  wallet.balance -= item.costSnowflakes;
  wallet.rewardOrders.unshift({
    id: `QOR-${String(Date.now()).slice(-5)}`,
    rewardId: item.id,
    title: item.title,
    costSnowflakes: item.costSnowflakes,
    imageUrl: item.imageUrl,
    customerName: delivery.customerName.trim(),
    customerPhone: delivery.customerPhone.trim(),
    deliveryAddress: delivery.deliveryAddress.trim(),
    status: "Qabul qilindi",
    createdAt: new Date().toISOString(),
  });
  wallet.history.unshift({
    id: `spend-rew-${Date.now()}`,
    delta: -item.costSnowflakes,
    reason: `Maxsus sovg‘a buyurtmasi: ${item.title}`,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { ok: true, wallet };
}

export function updateSnowflakeRewardOrderStatus(orderId: string, nextStatus: string): SnowflakeWallet {
  const wallet = loadSnowflakeWallet();
  wallet.rewardOrders = wallet.rewardOrders.map((ro) =>
    ro.id === orderId ? { ...ro, status: nextStatus } : ro
  );
  saveSnowflakeWallet(wallet);
  return wallet;
}
