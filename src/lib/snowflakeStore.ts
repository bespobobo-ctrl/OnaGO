export interface SnowflakeCoupon {
  id: string;
  code: string;
  title: string;
  discountUzs: number;
  costSnowflakes: number;
  used: boolean;
  createdAt: string;
}

export interface SnowflakeRewardOrder {
  id: string;
  rewardId: string;
  title: string;
  costSnowflakes: number;
  imageUrl: string;
  createdAt: string;
}

export interface SnowflakeHistoryItem {
  id: string;
  delta: number; // + earned, - spent
  reason: string;
  createdAt: string;
}

export interface SnowflakeWallet {
  balance: number;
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
  costSnowflakes: number;
}

export const DISCOUNT_TIERS: DiscountTier[] = [
  {
    id: "tier-15k",
    codePrefix: "QOR15",
    title: "15 000 so‘m chegirma kuponi",
    discountUzs: 15000,
    costSnowflakes: 30,
  },
  {
    id: "tier-35k",
    codePrefix: "QOR35",
    title: "35 000 so‘m chegirma kuponi",
    discountUzs: 35000,
    costSnowflakes: 60,
  },
  {
    id: "tier-70k",
    codePrefix: "QOR70",
    title: "70 000 so‘m VIP chegirma kuponi",
    discountUzs: 70000,
    costSnowflakes: 100,
  },
];

export const EXCLUSIVE_SNOWFLAKE_REWARDS: SnowflakeRewardItem[] = [
  {
    id: "rew-socks",
    title: "Yumshoq qishki chaqaloq paypoqchalari",
    subtitle: "100% tabiiy jun-paxta, sovg‘a o‘ramida",
    costSnowflakes: 45,
    imageUrl: "https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=600&q=80",
    tag: "Maxsus sovg‘a",
  },
  {
    id: "rew-tales",
    title: "Qishki ertaklar audio & PDF to‘plami",
    subtitle: "O‘zbek tilida 15 ta tinchlantiruvchi kechki ertak",
    costSnowflakes: 75,
    imageUrl: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=600&q=80",
    tag: "Raqamli sovg‘a",
  },
  {
    id: "rew-spa",
    title: "Onalar uchun qishki SPA parvarish qutisi",
    subtitle: "Qo‘l kremi, tabiiy lavanda tuzi va xushbo‘y sham",
    costSnowflakes: 120,
    imageUrl: "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=600&q=80",
    tag: "VIP onalar uchun",
  },
  {
    id: "rew-montessori",
    title: "Montessori maxsus yog‘och sovg‘a to‘plami",
    subtitle: "Faqat Qor parcha egalari uchun cheklangan seriya",
    costSnowflakes: 180,
    imageUrl: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=600&q=80",
    tag: "Eksklyuziv",
  },
];

const STORAGE_KEY = "onalar_snowflake_wallet_v1";

export function loadSnowflakeWallet(): SnowflakeWallet {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        return JSON.parse(raw) as SnowflakeWallet;
      } catch {
        // reset
      }
    }
  }
  const initial: SnowflakeWallet = {
    balance: 35,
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

export function calculateEarnedSnowflakes(itemsCount: number): number {
  return itemsCount * 10 + 15;
}

export function awardSnowflakesForOrder(orderNumber: string, itemsCount: number): {
  earned: number;
  wallet: SnowflakeWallet;
} {
  const wallet = loadSnowflakeWallet();
  const earned = calculateEarnedSnowflakes(itemsCount);
  wallet.balance += earned;
  wallet.history.unshift({
    id: `earn-${Date.now()}`,
    delta: earned,
    reason: `Buyurtma #${orderNumber} (${itemsCount} ta mahsulot)`,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { earned, wallet };
}

export function redeemDiscountCoupon(tier: DiscountTier): { ok: boolean; error?: string; wallet: SnowflakeWallet; coupon?: SnowflakeCoupon } {
  const wallet = loadSnowflakeWallet();
  if (wallet.balance < tier.costSnowflakes) {
    return { ok: false, error: "Qor parchalaringiz yetarli emas", wallet };
  }
  const coupon: SnowflakeCoupon = {
    id: `cpn-${Date.now()}`,
    code: `${tier.codePrefix}-${Math.floor(100 + Math.random() * 900)}`,
    title: tier.title,
    discountUzs: tier.discountUzs,
    costSnowflakes: tier.costSnowflakes,
    used: false,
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

export function purchaseExclusiveReward(item: SnowflakeRewardItem): {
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
    createdAt: new Date().toISOString(),
  });
  wallet.history.unshift({
    id: `spend-rew-${Date.now()}`,
    delta: -item.costSnowflakes,
    reason: `Maxsus buyurtma: ${item.title}`,
    createdAt: new Date().toISOString(),
  });
  saveSnowflakeWallet(wallet);
  return { ok: true, wallet };
}
