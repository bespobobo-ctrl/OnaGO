import { normalizeUzPhone } from "./telegram";

export interface AuthSession {
  authenticated: boolean;
  role?: "user" | "admin";
  adminToken?: string | null;
  method: "telegram" | "password";
  login?: string | null;
  firstName?: string | null;
  phoneNumber?: string | null;
  isPhoneVerified: boolean;
  authenticatedAt: string;
}

export const ADMIN_LOGIN_ID = "OnaAdmin";
export const ADMIN_LOGIN_PASS = "4567Ona";

interface StoredAccount {
  login: string;
  passwordHash: string;
  firstName: string;
  phoneNumber?: string | null;
  isPhoneVerified: boolean;
  createdAt: string;
}

const SESSION_KEY = "onalar_auth_session_v1";
const ACCOUNTS_KEY = "onalar_auth_accounts_v1";

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback deterministic hash for non-secure contexts
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

export function loadAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    return parsed?.authenticated ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession) {
  if (typeof window === "undefined") return;
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SESSION_KEY);
}

function loadAccounts(): StoredAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAccount[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveAccounts(accounts: StoredAccount[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export async function registerLocalAccount(params: {
  login: string;
  password: string;
  firstName?: string;
  phoneNumber?: string;
}): Promise<StoredAccount> {
  const cleanLogin = params.login.trim().toLowerCase();
  const accounts = loadAccounts();
  if (accounts.some((a) => a.login === cleanLogin)) {
    throw new Error("Bu login allaqachon ro‘yxatdan o‘tgan. Boshqa login kiriting.");
  }
  const passwordHash = await sha256Hex(`onago_salt_${cleanLogin}_${params.password}`);
  const account: StoredAccount = {
    login: cleanLogin,
    passwordHash,
    firstName: (params.firstName || "").trim() || "Aziz ona",
    phoneNumber: params.phoneNumber ? normalizeUzPhone(params.phoneNumber) : null,
    isPhoneVerified: false,
    createdAt: new Date().toISOString(),
  };
  saveAccounts([...accounts, account]);
  return account;
}

export async function verifyLocalAccount(login: string, password: string): Promise<StoredAccount> {
  const cleanLogin = login.trim().toLowerCase();
  const accounts = loadAccounts();
  const found = accounts.find((a) => a.login === cleanLogin);
  if (!found) {
    throw new Error("Bunday login topilmadi. Avval ro‘yxatdan o‘ting.");
  }
  const passwordHash = await sha256Hex(`onago_salt_${cleanLogin}_${password}`);
  if (found.passwordHash !== passwordHash) {
    throw new Error("Parol noto‘g‘ri kiritildi. Qayta tekshiring.");
  }
  return found;
}

export function markLocalPhoneVerified(phoneNumber: string, login?: string | null) {
  const normalized = normalizeUzPhone(phoneNumber);
  if (login) {
    const accounts = loadAccounts();
    const clean = login.trim().toLowerCase();
    const updated = accounts.map((a) =>
      a.login === clean ? { ...a, phoneNumber: normalized, isPhoneVerified: true } : a
    );
    saveAccounts(updated);
  }
  const current = loadAuthSession();
  if (current) {
    saveAuthSession({
      ...current,
      phoneNumber: normalized,
      isPhoneVerified: true,
    });
  }
}
