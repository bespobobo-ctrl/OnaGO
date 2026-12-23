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
  Snowflake,
  Gift,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { AuthSession, saveAuthSession } from "@/lib/authStore";
import { fireWinterCelebration } from "@/lib/festiveFx";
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

const GARLAND_BULBS = [
  { left: "6%", top: "10px", color: "#fde68a", delay: "0s" },
  { left: "16%", top: "17px", color: "#f9a8d4", delay: "0.4s" },
  { left: "26%", top: "21px", color: "#ffffff", delay: "0.8s" },
  { left: "38%", top: "23px", color: "#fde68a", delay: "1.2s" },
  { left: "50%", top: "24px", color: "#f9a8d4", delay: "0.2s" },
  { left: "62%", top: "23px", color: "#ffffff", delay: "0.6s" },
  { left: "74%", top: "21px", color: "#fde68a", delay: "1.0s" },
  { left: "84%", top: "17px", color: "#f9a8d4", delay: "1.4s" },
  { left: "94%", top: "10px", color: "#ffffff", delay: "0.3s" },
];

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
      fireWinterCelebration();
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
        setTgPhoneStep(true);
        setTgHint(
          "Telegram raqamingiz botga yuborildi! Profilda ko‘rinishi uchun raqamingizni bir marta tasdiqlang:"
        );
        setTgLoading(false);
        return;
      }

      if (result.status === "cancelled") {
        setError(
          "Telegram raqamini ulashish bekor qilindi. Qayta urinishingiz yoki login bilan kirishingiz mumkin."
        );
        hapticNotify("warning");
        setTgLoading(false);
        return;
      }

      const tg = getTelegramWebApp();
      setTgPhoneStep(true);
      setTgHint(
        tg?.initData
          ? "Telegram klientingiz eskiroq versiyada. Raqamingizni qo‘lda kiriting:"
          : "Telegram ichida bu tugma 1 bosishda avtomatik ishlaydi. Brauzerda raqamingizni kiriting:"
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
      fireWinterCelebration();
      onAuthenticated(authedUser, session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kirishda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 pt-2 pb-7 relative z-10 overflow-hidden">
      {/* TOP DELICATE NEW YEAR FAIRY LIGHTS GARLAND */}
      <div className="pointer-events-none relative h-8 w-full">
        <svg
          viewBox="0 0 400 32"
          preserveAspectRatio="none"
          className="w-full h-8 opacity-45"
          aria-hidden="true"
        >
          <path
            d="M 0 6 Q 200 34 400 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            className="text-[var(--app-primary)]"
          />
        </svg>
        {GARLAND_BULBS.map((b, idx) => (
          <span
            key={idx}
            className="ny-garland-bulb absolute -translate-x-1/2"
            style={{
              left: b.left,
              top: b.top,
              backgroundColor: b.color,
              boxShadow: `0 0 10px ${b.color}, 0 0 18px ${b.color}`,
              animationDelay: b.delay,
            }}
          />
        ))}
      </div>

      {/* CENTER CONTENT */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="my-auto space-y-5"
      >
        {/* LUXURY EDITORIAL BRAND HEADER (NO HEAVY BOX) */}
        <div className="relative text-center space-y-3 pt-1">
          {/* Ambient Winter Aurora Glow */}
          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 h-32 w-56 rounded-full bg-[var(--app-primary)]/25 blur-3xl" />

          {/* Festive Shimmer Pill */}
          <div className="relative inline-flex items-center gap-1.5 rounded-full newyear-pill px-3.5 py-1 text-[10px] font-extrabold tracking-wider text-white shadow-md">
            <Snowflake className="w-3 h-3" />
            <span>QISHKI YANGI YIL • 2027</span>
            <Sparkles className="w-3 h-3 text-amber-100" />
          </div>

          {/* Bespoke Feminine Blossom-Snowflake Emblem */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.08, type: "spring", stiffness: 260, damping: 20 }}
            className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-[24px] blossom-hero specular-rim"
          >
            <svg
              viewBox="0 0 48 48"
              className="w-9 h-9 text-white drop-shadow"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M24 6C26.5 14 34 21.5 42 24C34 26.5 26.5 34 24 42C21.5 34 14 26.5 6 24C14 21.5 21.5 14 24 6Z"
                fill="currentColor"
                fillOpacity="0.92"
              />
              <circle cx="24" cy="24" r="4" fill="#fde68a" />
              <circle cx="12" cy="12" r="2" fill="#ffffff" fillOpacity="0.85" />
              <circle cx="36" cy="12" r="1.6" fill="#fde68a" fillOpacity="0.9" />
              <circle cx="36" cy="36" r="2" fill="#ffffff" fillOpacity="0.8" />
            </svg>
          </motion.div>

          <div className="relative space-y-1">
            <h1 className="text-[28px] leading-none font-extrabold tracking-tight">OnaGo</h1>
            <p className="text-xs text-[var(--app-muted)] max-w-[270px] mx-auto leading-relaxed">
              Onalar uchun qishki sehr, aqlli yordamchi va sevimli do‘kon
            </p>
          </div>

          {/* Subtle Festive Welcome Perks */}
          <div className="relative flex items-center justify-center gap-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-muted)]">
              <Gift className="w-3 h-3 text-[var(--app-primary)]" /> +35 ❄️ sovg‘a
            </span>
            <span className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-muted)]">
              <Sparkles className="w-3 h-3 text-amber-400" /> OnaAI 24/7
            </span>
            <span className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-muted)]">
              <ShieldCheck className="w-3 h-3 text-[var(--app-sage)]" /> Xavfsiz
            </span>
          </div>
        </div>

        {/* UNIFIED FROSTED LIQUID GLASS AUTH CARD */}
        <div className="auth-glass-shell winter-card-frost rounded-[32px] p-5 space-y-4">
          {/* 1-TAP TELEGRAM HERO BUTTON (CLEAN ALIGNED LAYOUT + SHIMMER) */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={tgLoading}
              onClick={handleOneTapTelegram}
              className="w-full relative overflow-hidden rounded-[22px] tg-cta-premium text-white px-4 py-3.5 text-left active:scale-[0.98] transition disabled:opacity-60"
            >
              <span className="shimmer-overlay" />
              <div className="relative flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-md">
                  <Send className="w-4 h-4 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-extrabold leading-tight">
                    {tgLoading ? "Telegram tekshirilmoqda..." : "Telegram orqali kirish"}
                  </div>
                  <div className="mt-0.5 text-[11px] text-white/85 truncate">
                    1 bosishda raqamingiz bilan tasdiqlash
                  </div>
                </div>
                <ShieldCheck className="w-5 h-5 shrink-0 text-white/90" />
              </div>
            </button>

            {/* Graceful Phone Step for Browser Preview / Older Clients */}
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
                      <div className="relative flex-1 auth-input-glass rounded-xl">
                        <Phone className="w-3.5 h-3.5 text-[var(--app-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="tel"
                          value={manualPhone}
                          onChange={(e) => setManualPhone(e.target.value)}
                          placeholder="+998 90 123 45 67"
                          className="w-full bg-transparent pl-8 pr-3 py-2.5 text-xs font-bold outline-none"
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

          {/* ELEGANT DIVIDER */}
          <div className="flex items-center gap-3 px-1">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--app-border-subtle)] to-[var(--app-border-subtle)]" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--app-muted)]">
              yoki login bilan
            </span>
            <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[var(--app-border-subtle)] to-[var(--app-border-subtle)]" />
          </div>

          {/* SPRING SLIDING SEGMENTED CONTROL */}
          <div className="relative grid grid-cols-2 rounded-full soft-surface p-1">
            {(
              [
                ["login", "Kirish"],
                ["register", "Ro‘yxatdan o‘tish"],
              ] as const
            ).map(([key, label]) => {
              const active = mode === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setMode(key);
                    setError("");
                  }}
                  className="relative z-10 rounded-full py-2 text-xs font-extrabold transition-colors"
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[var(--app-ink)] shadow-sm"
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* LOGIN / REGISTER FORM */}
          <form onSubmit={handleFormSubmit} noValidate className="space-y-2.5">
            <AnimatePresence initial={false}>
              {mode === "register" && (
                <motion.div
                  key="first-name-field"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="relative auth-input-glass rounded-2xl">
                    <Sparkles className="w-4 h-4 text-[var(--app-primary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Ismingiz (masalan: Malika)"
                      autoComplete="given-name"
                      className="w-full bg-transparent pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="relative auth-input-glass rounded-2xl">
              <UserIcon className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                placeholder="Login (masalan: malika_ona)"
                autoComplete="username"
                className="w-full bg-transparent pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
              />
            </div>

            <div className="relative auth-input-glass rounded-2xl">
              <Lock className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Parol (kamida 6 belgi)"
                autoComplete={mode === "register" ? "new-password" : "current-password"}
                className="w-full bg-transparent pl-10 pr-10 py-3 text-xs font-semibold outline-none"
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

            <AnimatePresence initial={false}>
              {mode === "register" && (
                <motion.div
                  key="confirm-password-field"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="relative auth-input-glass rounded-2xl">
                    <CheckCircle2 className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Parolni qayta kiriting"
                      autoComplete="new-password"
                      className="w-full bg-transparent pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl bg-red-500/12 border border-red-500/20 px-3.5 py-2.5 text-[11px] font-bold text-red-400"
              >
                {error}
              </motion.div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full relative overflow-hidden flex items-center justify-center gap-2 rounded-full blossom-hero specular-rim py-3.5 text-xs font-extrabold text-white active:scale-[0.98] transition disabled:opacity-60 mt-1"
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
        </div>

        {/* MINIMAL PRIVACY FOOTER */}
        <p className="text-center text-[10px] leading-relaxed text-[var(--app-muted)] px-4">
          🔒 Ma’lumotlaringiz shifrlangan. Kirgandan so‘ng ham istalgan vaqt Telegram raqamingizni
          tasdiqlashingiz mumkin.
        </p>
      </motion.div>
    </div>
  );
}
