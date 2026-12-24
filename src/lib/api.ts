import { getTelegramWebApp } from "./telegram";
import { handleStandaloneRequest } from "./standaloneStore";
import { handleFirebaseRequest } from "./firebaseStore";
import { isFirebaseConfigured } from "./firebase";
import { loadAuthSession } from "./authStore";

const CONFIGURED_API = process.env.NEXT_PUBLIC_API_URL || "";

function shouldUseLiveBackend(): boolean {
  if (CONFIGURED_API) return true;
  if (typeof window !== "undefined") {
    return window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
  }
  return false;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {}
): Promise<T> {
  if (isFirebaseConfigured() && !CONFIGURED_API) {
    return handleFirebaseRequest<T>(path, options);
  }
  if (!shouldUseLiveBackend()) {
    return handleStandaloneRequest<T>(path, options);
  }

  const baseUrl = CONFIGURED_API || "http://localhost:8000";
  const tg = getTelegramWebApp();
  const headers = new Headers(options.headers || {});
  headers.set("Content-Type", "application/json");
  if (tg?.initData) {
    headers.set("X-Telegram-Init-Data", tg.initData);
  }
  const session = loadAuthSession();
  if (session?.adminToken) {
    headers.set("X-Admin-Token", session.adminToken);
  }
  if (options.idempotencyKey) {
    headers.set("Idempotency-Key", options.idempotencyKey);
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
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

    return (await res.json()) as T;
  } catch (err) {
    // Graceful fallback if backend is not yet deployed alongside Vercel frontend
    if (typeof window !== "undefined" && window.location.hostname.endsWith("vercel.app")) {
      return handleStandaloneRequest<T>(path, options);
    }
    throw err;
  }
}

export function formatUZS(amount: number): string {
  return `${amount.toLocaleString("ru-RU")} so‘m`;
}
