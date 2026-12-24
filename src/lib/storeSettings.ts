import { fetchSellerTelegramFromFirebase, saveSellerTelegramToFirebase } from "./firebaseStore";

const SELLER_TG_KEY = "onalar_seller_telegram_v1";

export function getSellerTelegramUsername(): string {
  const fallback = (
    process.env.NEXT_PUBLIC_SELLER_TELEGRAM ||
    process.env.NEXT_PUBLIC_BOT_USERNAME ||
    "OnaGo_bot"
  )
    .trim()
    .replace(/^@+/, "");

  if (typeof window === "undefined") return fallback;
  const saved = (localStorage.getItem(SELLER_TG_KEY) || "").trim().replace(/^@+/, "");
  return saved || fallback;
}

export function saveSellerTelegramUsername(raw: string): string {
  const clean = raw
    .trim()
    .replace(/^https?:\/\/(t\.me|telegram\.me)\//i, "")
    .replace(/^@+/, "")
    .replace(/[^a-zA-Z0-9_]/g, "");

  if (typeof window !== "undefined") {
    if (clean) {
      localStorage.setItem(SELLER_TG_KEY, clean);
      void saveSellerTelegramToFirebase(clean).catch(() => {});
    } else {
      localStorage.removeItem(SELLER_TG_KEY);
    }
    window.dispatchEvent(new Event("onalar-seller-tg-updated"));
  }
  return clean || getSellerTelegramUsername();
}

export async function syncSellerTelegramFromCloud(): Promise<void> {
  const cloudVal = await fetchSellerTelegramFromFirebase();
  if (cloudVal && typeof window !== "undefined") {
    localStorage.setItem(SELLER_TG_KEY, cloudVal);
    window.dispatchEvent(new Event("onalar-seller-tg-updated"));
  }
}

export function getSellerTelegramUrl(): string {
  return `https://t.me/${getSellerTelegramUsername()}`;
}
