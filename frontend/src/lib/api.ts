import { getTelegramWebApp } from "./telegram";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  const tg = getTelegramWebApp();
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (tg?.initData) {
    headers.set("X-Telegram-Init-Data", tg.initData);
  }
  if (options.idempotencyKey) {
    headers.set("Idempotency-Key", options.idempotencyKey);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let detail = "Server bilan aloqada xatolik yuz berdi";
    try {
      const errJson = await res.json();
      if (errJson.detail) detail = errJson.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export function formatUZS(amount: number): string {
  return `${amount.toLocaleString("ru-RU")} so‘m`;
}
