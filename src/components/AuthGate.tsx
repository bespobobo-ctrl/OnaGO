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
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { ADMIN_LOGIN_ID, AuthSession, saveAuthSession } from "@/lib/authStore";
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

// Quadratic Bezier points along M 0 4 Q 200 32 400 4 so every bulb socket sits flush on the wire
const GARLAND_BULBS = [0.07, 0.18, 0.29, 0.4, 0.5, 0.6, 0.71, 0.82, 0.93].map((t, idx) => {
  const x = 400 * t;
  const y = (1 - t) * (1 - t) * 4 + 2 * (1 - t) * t * 32 + t * t * 4;
  const palette = ["#fde68a", "#f9a8d4", "#ffffff"];
  return {
    x,
    y,
    color: palette[idx % palette.length],
    delay: `${(idx * 0.35) % 2.1}s`,
  };
});

function getNewYearBadgeText(): string {
  const now = new Date();
  const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  const target = new Date(nextYear, 0, 1, 0, 0, 0);
  const diffDays = Math.ceil((target.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays > 0 && diffDays <= 45) {
    return `YANGI YILGA ${diffDays} KUN • ${nextYear}`;
  }
  return `QISHKI YANGI YIL • ${nextYear}`;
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
        role: "user",
        adminToken: null,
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
      // Dedicated Admin Login Gate (strictly login + password, never Telegram)
      if (mode === "login" && cleanLogin.toLowerCase() === ADMIN_LOGIN_ID.toLowerCase()) {
        const adminRes = await apiRequest<{
          role: "admin";
          admin_token: string;
          user: UserProfile;
        }>("/api/auth/admin-login", {
          method: "POST",
          body: JSON.stringify({ login: cleanLogin, password }),
        });

        const adminSession: AuthSession = {
          authenticated: true,
          role: "admin",
          adminToken: adminRes.admin_token,
          method: "password",
          login: ADMIN_LOGIN_ID,
          firstName: adminRes.user.first_name,
          phoneNumber: adminRes.user.phone_number || null,
          isPhoneVerified: true,
          authenticatedAt: new Date().toISOString(),
        };
        saveAuthSession(adminSession);
        hapticNotify("success");
        fireWinterCelebration();
        onAuthenticated({ ...adminRes.user, is_admin: true }, adminSession);
        return;
      }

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
        role: "user",
        adminToken: null,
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
      onAuthenticated({ ...authedUser, is_admin: false }, session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kirishda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 pt-2 pb-7 relative z-10 overflow-hidden">
      {/* TOP 2-LAYER BOKEH NEW YEAR FAIRY LIGHTS GARLAND (BULBS ATTACHED FLUSH TO WIRE) */}
      <div className="pointer-events-none relative h-11 w-full">
        <svg
          viewBox="0 0 400 42"
          preserveAspectRatio="none"
          className="w-full h-11 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <filter id="bokehGlow" x="-120%" y="-120%" width="340%" height="340%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {/* Delicate Champagne-Rose Wire */}
          <path
            d="M 0 4 Q 200 32 400 4"
            fill="none"
            stroke="rgba(253, 230, 138, 0.38)"
            strokeWidth="1.2"
          />
          {GARLAND_BULBS.map((b, idx) => (
            <g key={idx}>
              {/* Ambient soft bokeh halo */}
              <circle
                cx={b.x}
                cy={b.y + 5}
                r="9.5"
                fill={b.color}
                fillOpacity="0.16"
                className="ny-garland-bulb"
                style={{ animationDelay: b.delay, transformOrigin: `${b.x}px ${b.y + 5}px` }}
              />
              {/* Tiny gold lamp socket flush on wire */}
              <rect
                x={b.x - 1.5}
                y={b.y - 0.5}
                width="3"
                height="3.2"
                rx="0.8"
                fill="#d6b36a"
                fillOpacity="0.9"
              />
              {/* Glowing bulb */}
              <circle
                cx={b.x}
                cy={b.y + 5}
                r="2.9"
                fill={b.color}
                filter="url(#bokehGlow)"
                className="ny-garland-bulb"
                style={{ animationDelay: b.delay, transformOrigin: `${b.x}px ${b.y + 5}px` }}
              />
            </g>
          ))}
        </svg>
      </div>

      {/* CENTER CONTENT */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="my-auto space-y-5"
      >
        {/* LUXURY EDITORIAL BRAND HEADER */}
        <div className="relative text-center space-y-3.5 pt-0.5">
          {/* Dual Ambient Winter Aurora Glow */}
          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 h-36 w-60 rounded-full bg-[var(--app-primary)]/22 blur-3xl" />
          <div className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 h-24 w-36 rounded-full bg-amber-200/12 blur-2xl" />

          {/* Frosted Champagne Live New Year Countdown Badge */}
          <div className="relative inline-flex items-center gap-1.5 rounded-full champagne-badge px-3.5 py-1 text-[10px] font-extrabold tracking-[0.12em]">
            <Snowflake className="w-3 h-3 opacity-90" />
            <span>{getNewYearBadgeText()}</span>
          </div>

          {/* 3D Crystal Snow-Globe Medallion with Spinning Champagne-Rose Orbital Ring */}
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.08, type: "spring", stiffness: 240, damping: 20 }}
            className="relative mx-auto h-[78px] w-[78px] flex items-center justify-center"
          >
            {/* Spinning Orbital Halo */}
            <div className="orbital-ring-spin absolute inset-0 rounded-full p-[1.5px] opacity-85">
              <div className="h-full w-full rounded-full bg-[var(--app-bg)]" />
            </div>

            {/* Inner 3D Frosted Crystal Sphere */}
            <div className="crystal-medallion relative flex h-[68px] w-[68px] items-center justify-center rounded-full">
              {/* Top-left specular glass reflection */}
              <div className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-6 -rotate-25 rounded-full bg-white/45 blur-[1.5px]" />

              {/* Bespoke Motherhood Blossom + Snowflake Filigree Emblem */}
              <svg
                viewBox="0 0 48 48"
                className="w-9 h-9 text-white drop-shadow-[0_2px_8px_rgba(255,255,255,0.45)]"
                fill="none"
                aria-hidden="true"
              >
                {/* Delicate 6-petal winter blossom */}
                <path
                  d="M24 7C26.2 13.4 29.8 17 24 24C18.2 17 21.8 13.4 24 7Z"
                  fill="currentColor"
                  fillOpacity="0.95"
                />
                <path
                  d="M24 41C21.8 34.6 18.2 31 24 24C29.8 31 26.2 34.6 24 41Z"
                  fill="currentColor"
                  fillOpacity="0.72"
                />
                <path
                  d="M7 24C13.4 21.8 17 18.2 24 24C17 29.8 13.4 26.2 7 24Z"
                  fill="currentColor"
                  fillOpacity="0.82"
                />
                <path
                  d="M41 24C34.6 26.2 31 29.8 24 24C31 18.2 34.6 21.8 41 24Z"
                  fill="currentColor"
                  fillOpacity="0.82"
                />
                {/* Champagne-gold heart pearl core */}
                <circle cx="24" cy="24" r="4.2" fill="#fef3c7" />
                <circle cx="24" cy="24" r="2" fill="#f472b6" />
                {/* Fine frost sparkles */}
                <circle cx="13" cy="13" r="1.4" fill="#fef3c7" fillOpacity="0.9" />
                <circle cx="35" cy="13" r="1.1" fill="#ffffff" fillOpacity="0.85" />
                <circle cx="35" cy="35" r="1.4" fill="#fef3c7" fillOpacity="0.85" />
                <circle cx="13" cy="35" r="1.1" fill="#ffffff" fillOpacity="0.75" />
              </svg>
            </div>
          </motion.div>

          {/* Pearl & Rose-Gold Metallic Wordmark + Clean Single-Line Subtitle */}
          <div className="relative space-y-1">
            <h1 className="text-[31px] leading-none font-extrabold tracking-[-0.03em]">
              <span>Ona</span>
              <span className="wordmark-rose-gold">Go</span>
            </h1>
            <p className="text-[11.5px] font-medium text-[var(--app-muted)] tracking-tight">
              Onalar uchun qishki sehr va aqlli yordamchi
            </p>
          </div>

          {/* Unified Frosted Glass Trust Bar (Zero System Emojis) */}
          <div className="relative inline-flex items-center rounded-full trust-glass-bar px-3.5 py-1.5 text-[10.5px] font-bold text-[var(--app-muted)]">
            <span className="inline-flex items-center gap-1 pr-2.5">
              <Snowflake className="w-3 h-3 text-[var(--app-primary)]" />
              <span>+35 Qor</span>
            </span>
            <span className="h-3 w-px bg-[var(--app-border-subtle)]" />
            <span className="inline-flex items-center gap-1 px-2.5">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>OnaAI 24/7</span>
            </span>
            <span className="h-3 w-px bg-[var(--app-border-subtle)]" />
            <span className="inline-flex items-center gap-1 pl-2.5">
              <ShieldCheck className="w-3 h-3 text-[var(--app-sage)]" />
              <span>Tasdiqlangan</span>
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
