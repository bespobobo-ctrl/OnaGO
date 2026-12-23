"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  ShieldCheck,
  Lock,
  User as UserIcon,
  Eye,
  EyeOff,
  Phone,
  Sparkles,
  CheckCircle2,
  ArrowRight,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { AuthSession, saveAuthSession } from "@/lib/authStore";
import {
  getTelegramWebApp,
  hapticImpact,
  hapticNotify,
  hapticSelect,
  normalizeUzPhone,
  requestTelegramContact,
} from "@/lib/telegram";
import { UserProfile } from "@/lib/types";

interface Props {
  onAuthenticated: (user: UserProfile, session: AuthSession) => void;
}

export function AuthGate({ onAuthenticated }: Props) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [tgPhoneStep, setTgPhoneStep] = useState(false);
  const [manualPhone, setManualPhone] = useState("+998");
  const [tgHint, setTgHint] = useState("");

  const [loading, setLoading] = useState(false);
  const [tgLoading, setTgLoading] = useState(false);
  const [error, setError] = useState("");

  const completeTelegramPhoneAuth = async (phoneRaw: string) => {
    const normalized = normalizeUzPhone(phoneRaw);
    if (normalized.replace(/\D/g, "").length < 9) {
      setError("Iltimos, to‘g‘ri telefon raqamini kiriting (masalan: +998901234567).");
      hapticNotify("error");
      return;
    }

    setTgLoading(true);
    setError("");
    try {
      const updatedUser = await apiRequest<UserProfile>("/api/auth/verify-phone", {
        method: "POST",
        body: JSON.stringify({
          phone_number: normalized,
          source: "telegram_contact",
        }),
      });
      const session: AuthSession = {
        authenticated: true,
        method: "telegram",
        login: updatedUser.login || updatedUser.username || null,
        firstName: updatedUser.first_name,
        phoneNumber: updatedUser.phone_number || normalized,
        isPhoneVerified: true,
        authenticatedAt: new Date().toISOString(),
      };
      saveAuthSession(session);
      hapticNotify("success");
      onAuthenticated(updatedUser, session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Raqamni tasdiqlashda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setTgLoading(false);
    }
  };

  const handleOneTapTelegram = async () => {
    hapticImpact("medium");
    setError("");
    setTgHint("");
    setTgLoading(true);

    try {
      const result = await requestTelegramContact();

      if (result.status === "sent") {
        if (result.phoneNumber) {
          await completeTelegramPhoneAuth(result.phoneNumber);
          return;
        }
        // Telegram sent contact to bot, but older client omitted responseUnsafe.contact
        setTgPhoneStep(true);
        setTgHint(
          "Telegram raqamingiz botga yuborildi! Profilda ko‘rinishi uchun raqamingizni bir marta tasdiqlang:"
        );
        setTgLoading(false);
        return;
      }

      if (result.status === "cancelled") {
        setError("Telegram raqamini ulashish bekor qilindi. Qayta urinishingiz yoki login bilan kirishingiz mumkin.");
        hapticNotify("warning");
        setTgLoading(false);
        return;
      }

      // Opened outside Telegram (e.g., web browser preview)
      const tg = getTelegramWebApp();
      setTgPhoneStep(true);
      setTgHint(
        tg?.initData
          ? "Telegram klientingiz eskiroq versiyada. Raqamingizni qo‘lda kiriting:"
          : "Brauzer rejimida ochilgan. Telegram ichida bu tugma 1 bosishda avtomatik raqamni tasdiqlaydi — hozircha raqamingizni kiriting:"
      );
      setTgLoading(false);
    } catch {
      setTgPhoneStep(true);
      setTgHint("Telefon raqamingizni kiritib tasdiqlang:");
      setTgLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanLogin = login.trim();
    if (cleanLogin.length < 3) {
      setError("Login kamida 3 ta belgidan iborat bo‘lishi kerak.");
      hapticNotify("error");
      return;
    }
    if (password.length < 6) {
      setError("Parol kamida 6 ta belgidan iborat bo‘lishi kerak.");
      hapticNotify("error");
      return;
    }

    if (mode === "register") {
      if (firstName.trim().length < 2) {
        setError("Iltimos, ismingizni kiriting.");
        hapticNotify("error");
        return;
      }
      if (password !== confirmPassword) {
        setError("Parollar bir-biriga mos kelmadi.");
        hapticNotify("error");
        return;
      }
    }

    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? { login: cleanLogin, password, first_name: firstName.trim() }
          : { login: cleanLogin, password };

      const authedUser = await apiRequest<UserProfile>(endpoint, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const session: AuthSession = {
        authenticated: true,
        method: "password",
        login: authedUser.login || cleanLogin.toLowerCase(),
        firstName: authedUser.first_name,
        phoneNumber: authedUser.phone_number || null,
        isPhoneVerified: Boolean(authedUser.is_phone_verified),
        authenticatedAt: new Date().toISOString(),
      };
      saveAuthSession(session);
      hapticNotify("success");
      onAuthenticated(authedUser, session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kirishda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center px-4 py-8 relative z-10">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="space-y-4"
      >
        {/* TOP BRAND HERO */}
        <div className="relative overflow-hidden rounded-[30px] blossom-hero specular-rim p-6 text-white text-center space-y-2.5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/20 blur-2xl" />
          <div className="pointer-events-none absolute -left-8 -bottom-10 h-28 w-28 rounded-full bg-white/15 blur-2xl" />

          <div className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-[20px] bg-white/22 backdrop-blur-md shadow-lg ring-1 ring-white/50">
            <Sparkles className="w-7 h-7 text-white" />
          </div>
          <div className="relative">
            <h1 className="text-2xl font-extrabold tracking-tight">OnaGo</h1>
            <p className="mt-0.5 text-xs text-white/90">
              Onalar uchun yagona aqlli ekotizim • Do‘kon • AI • Haftanoma
            </p>
          </div>
        </div>

        {/* MAIN AUTH CARD */}
        <div className="card-surface rounded-[30px] p-5 space-y-4">
          {/* 1-TAP TELEGRAM REGISTRATION & PHONE VERIFICATION */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={tgLoading}
              onClick={handleOneTapTelegram}
              className="w-full relative overflow-hidden rounded-[22px] bg-[#229ED9] hover:bg-[#1e90c8] text-white px-4 py-3.5 shadow-md active:scale-[0.98] transition disabled:opacity-60"
            >
              <div className="flex items-center justify-center gap-2.5">
                <Send className="w-4 h-4 shrink-0" />
                <span className="text-xs font-extrabold tracking-wide">
                  {tgLoading
                    ? "Telegram raqam tekshirilmoqda..."
                    : "Telegram orqali kirish va tasdiqlash"}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-center gap-1 text-[10px] text-white/90 font-medium">
                <ShieldCheck className="w-3 h-3" />
                <span>1 bosishda Telegram raqamingiz bilan profil tasdiqlanadi</span>
              </div>
            </button>

            {/* Fallback / Manual Phone Confirmation when outside Telegram or older client */}
            <AnimatePresence>
              {tgPhoneStep && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="rounded-2xl soft-surface p-3.5 space-y-2.5">
                    <div className="text-[11px] leading-relaxed text-[var(--app-muted)]">
                      {tgHint}
                    </div>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Phone className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={manualPhone}
                          onChange={(e) => setManualPhone(e.target.value)}
                          placeholder="+998 90 123 45 67"
                          className="w-full rounded-xl card-surface pl-8 pr-3 py-2.5 text-xs font-bold outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={tgLoading}
                        onClick={() => completeTelegramPhoneAuth(manualPhone)}
                        className="rounded-xl ink-button px-3.5 py-2.5 text-xs font-extrabold shrink-0 active:scale-95 transition"
                      >
                        Tasdiqlash
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* DIVIDER */}
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--app-border-subtle)]" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
              yoki login va parol bilan
            </span>
            <div className="h-px flex-1 bg-[var(--app-border-subtle)]" />
          </div>

          {/* SEGMENTED SWITCH: KIRISH / RO'YXATDAN O'TISH */}
          <div className="grid grid-cols-2 gap-1 rounded-full soft-surface p-1">
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setMode("login");
                setError("");
              }}
              className={`rounded-full py-2 text-xs font-extrabold transition ${
                mode === "login"
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              Kirish
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setMode("register");
                setError("");
              }}
              className={`rounded-full py-2 text-xs font-extrabold transition ${
                mode === "register"
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                  : "text-[var(--app-muted)]"
              }`}
            >
              Ro‘yxatdan o‘tish
            </button>
          </div>

          {/* LOGIN / REGISTER FORM */}
          <form onSubmit={handleFormSubmit} noValidate className="space-y-3">
            {mode === "register" && (
              <div className="relative">
                <Sparkles className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Ismingiz (masalan: Malika)"
                  autoComplete="given-name"
                  className="w-full rounded-2xl soft-surface pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
                />
              </div>
            )}

            <div className="relative">
              <UserIcon className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Login (masalan: malika_ona)"
                autoComplete="username"
                className="w-full rounded-2xl soft-surface pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Parol (kamida 6 belgi)"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                className="w-full rounded-2xl soft-surface pl-10 pr-10 py-3 text-xs font-semibold outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((p) => !p)}
                aria-label={showPassword ? "Parolni yashirish" : "Parolni ko‘rsatish"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--app-muted)] p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {mode === "register" && (
              <div className="relative">
                <CheckCircle2 className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Parolni qayta kiriting"
                  autoComplete="new-password"
                  className="w-full rounded-2xl soft-surface pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-red-500/12 px-3.5 py-2.5 text-[11px] font-bold text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-full ink-button py-3.5 text-xs font-extrabold shadow-md active:scale-[0.98] transition disabled:opacity-60"
            >
              <span>
                {loading
                  ? "Tekshirilmoqda..."
                  : mode === "login"
                  ? "Hisobga kirish"
                  : "Ro‘yxatdan o‘tish"}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="text-center text-[10px] leading-relaxed text-[var(--app-muted)]">
            Ma’lumotlaringiz shifrlangan holda saqlanadi. Profil ichida istalgan vaqt Telegram
            raqamingizni tasdiqlashingiz mumkin.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
