"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ShoppingBag,
  Sparkles,
  Heart,
  Plus,
  Check,
  Copy,
  BadgeCheck,
  ArrowRight,
  CheckCircle2,
  Search,
  Snowflake,
  Tag,
  CalendarDays,
  Play,
  BarChart3,
  Wind,
} from "lucide-react";
import { Article, HomeFeed, Product, SegmentOption, UserProfile } from "@/lib/types";
import { formatUZS } from "@/lib/api";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";
import {
  formatClock,
  getCurrentWeekDays,
  getTasksForDate,
  loadPlannerDb,
  PlannerDatabase,
  savePlannerDb,
  toDateKey,
} from "@/lib/plannerStore";
import { MotherPlanner } from "./MotherPlanner";
import { SpecialistHub, SpecialistRole } from "./SpecialistHub";
import { AppFooter } from "./AppFooter";
import {
  DietologLogo,
  MotherChildLogo,
  MuolajaLogo,
  OnaAiLogo,
  PsixologLogo,
  TrendsLogo,
} from "./FeminineIcons";
import { TabKey } from "./BottomNav";

interface Props {
  feed: HomeFeed | null;
  user: UserProfile | null;
  segments: SegmentOption[];
  cartCount: number;
  winterEnabled: boolean;
  onToggleWinter: () => void;
  onOpenSegmentPicker: () => void;
  onNavigate: (tab: TabKey) => void;
  onAddToCart: (productId: number) => void;
  onToggleFavorite: (productId: number) => void;
  onOpenProduct: (product: Product) => void;
  onOpenArticle: (article: Article) => void;
}

type MoodKey = "energetic" | "calm" | "tired" | "inspired";

const MOOD_PRESETS: Record<
  MoodKey,
  {
    label: string;
    emoji: string;
    eyebrow: string;
    message: string;
    actionLabel: string;
    actionTab: TabKey;
    scrim: string;
  }
> = {
  energetic: {
    label: "Quvnoq",
    emoji: "✨",
    eyebrow: "BUGUNGI ENERGIYA",
    message: "Ajoyib kayfiyat! Farzandingiz bilan 15 daqiqa ijodiy o‘yin o‘ynash uchun eng zo‘r payt.",
    actionLabel: "O‘yin g‘oyasini olish",
    actionTab: "ai",
    scrim:
      "linear-gradient(115deg, rgba(194, 58, 106, 0.88) 0%, rgba(219, 98, 140, 0.68) 55%, rgba(212, 91, 132, 0.28) 100%)",
  },
  calm: {
    label: "Xotirjam",
    emoji: "🌿",
    eyebrow: "SOKIN LAHZA",
    message: "Xotirjam ona — baxtli oila. Bugun birgalikda qisqa ertak o‘qib, tinch kun o‘tkazing.",
    actionLabel: "Bugungi maqola",
    actionTab: "content",
    scrim:
      "linear-gradient(115deg, rgba(154, 68, 108, 0.9) 0%, rgba(190, 96, 136, 0.68) 55%, rgba(190, 96, 136, 0.3) 100%)",
  },
  tired: {
    label: "Charchadim",
    emoji: "☁️",
    eyebrow: "O‘ZINGIZNI ASRANG",
    message: "Bugun hamma ishga ulgurish shart emas. 1 daqiqa chuqur nafas olib, o‘zingizga dam bering.",
    actionLabel: "OnaAI bilan suhbat",
    actionTab: "ai",
    scrim:
      "linear-gradient(115deg, rgba(118, 56, 98, 0.92) 0%, rgba(158, 82, 126, 0.72) 55%, rgba(158, 82, 126, 0.34) 100%)",
  },
  inspired: {
    label: "Ilhomli",
    emoji: "💛",
    eyebrow: "YANGI G‘OYA",
    message: "Ilhom kelgan paytda uyda daromad topish yoki yangi reja boshlash uchun 20 daqiqa ajrating.",
    actionLabel: "AI vositalarni ko‘rish",
    actionTab: "ai",
    scrim:
      "linear-gradient(115deg, rgba(188, 72, 104, 0.88) 0%, rgba(224, 114, 134, 0.68) 55%, rgba(224, 114, 134, 0.28) 100%)",
  },
};

function getCleanDisplayName(firstName?: string | null): string {
  if (!firstName) return "Aziz ona";
  const letters = firstName.match(/[a-zA-Z\u0400-\u04FF]/g);
  if (!letters || letters.length < 2) return "Aziz ona";
  return firstName.trim();
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Xayrli tong";
  if (hour >= 12 && hour < 18) return "Xayrli kun";
  if (hour >= 18 && hour < 23) return "Xayrli kech";
  return "Tinch tun";
}

export function HomeTab({
  feed,
  user,
  segments,
  cartCount,
  winterEnabled,
  onToggleWinter,
  onOpenSegmentPicker,
  onNavigate,
  onAddToCart,
  onToggleFavorite,
  onOpenProduct,
  onOpenArticle,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [plannerDb, setPlannerDb] = useState<PlannerDatabase>({});
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [activeSpecialist, setActiveSpecialist] = useState<SpecialistRole | null>(null);
  const [quickQuery, setQuickQuery] = useState("");
  const [mood, setMood] = useState<MoodKey>("calm");
  const [breathing, setBreathing] = useState(false);
  const [breathPhase, setBreathPhase] = useState<"in" | "hold" | "out">("in");

  useEffect(() => {
    setPlannerDb(loadPlannerDb());
    const savedMood = localStorage.getItem(`onalar_mood_${toDateKey(new Date())}`) as MoodKey | null;
    if (savedMood && MOOD_PRESETS[savedMood]) setMood(savedMood);
    const onRefresh = () => setPlannerDb(loadPlannerDb());
    window.addEventListener("onalar-planner-updated", onRefresh);
    return () => window.removeEventListener("onalar-planner-updated", onRefresh);
  }, []);

  useEffect(() => {
    if (!breathing) return;
    const sequence: { phase: "in" | "hold" | "out"; ms: number }[] = [
      { phase: "in", ms: 4000 },
      { phase: "hold", ms: 2000 },
      { phase: "out", ms: 4000 },
    ];
    let idx = 0;
    let timer: ReturnType<typeof setTimeout>;
    const run = () => {
      setBreathPhase(sequence[idx].phase);
      timer = setTimeout(() => {
        idx = (idx + 1) % sequence.length;
        run();
      }, sequence[idx].ms);
    };
    run();
    return () => clearTimeout(timer);
  }, [breathing]);

  const selectMood = (nextMood: MoodKey) => {
    hapticSelect();
    setMood(nextMood);
    localStorage.setItem(`onalar_mood_${toDateKey(new Date())}`, nextMood);
  };

  const updatePlannerDb = (next: PlannerDatabase) => {
    setPlannerDb(next);
    savePlannerDb(next);
  };

  if (!feed) {
    return (
      <div className="space-y-4 p-4 animate-pulse">
        <div className="h-12 rounded-full card-surface" />
        <div className="h-11 rounded-full card-surface" />
        <div className="h-44 rounded-[30px] card-surface" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-32 rounded-[26px] card-surface" />
          <div className="h-32 rounded-[26px] card-surface" />
        </div>
      </div>
    );
  }

  const displayName = getCleanDisplayName(user?.first_name);
  const timeGreeting = getTimeGreeting();
  const currentSeg = segments.find((s) => s.id === user?.segment);
  const todayKey = toDateKey(new Date());
  const todayTasks = getTasksForDate(plannerDb, todayKey);
  const completedToday = todayTasks.filter((t) => t.status === "completed").length;
  const activeTask =
    todayTasks.find((t) => t.status === "in_progress") ||
    todayTasks.find((t) => t.status === "pending");
  const weekDays = getCurrentWeekDays();
  const progressRatio = todayTasks.length > 0 ? completedToday / todayTasks.length : 0;
  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progressRatio);

  const copyPromo = () => {
    navigator.clipboard?.writeText(feed.promo.code);
    hapticNotify("success");
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const quickToggleTask = (taskId: string) => {
    const now = new Date();
    const updated = todayTasks.map((t) => {
      if (t.id !== taskId) return t;
      if (t.status === "pending") {
        hapticImpact("medium");
        return { ...t, status: "in_progress" as const, startedAt: now.toISOString(), completedAt: null };
      }
      if (t.status === "in_progress") {
        hapticNotify("success");
        const start = t.startedAt ? new Date(t.startedAt) : new Date(now.getTime() - t.durationMin * 60000);
        const mins = Math.max(1, Math.round((now.getTime() - start.getTime()) / 60000));
        return {
          ...t,
          status: "completed" as const,
          completedAt: now.toISOString(),
          actualMinutes: mins,
        };
      }
      return t;
    });
    updatePlannerDb({ ...plannerDb, [todayKey]: updated });
  };

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    hapticImpact("light");
    if (quickQuery.trim().endsWith("?")) {
      onNavigate("ai");
    } else {
      onNavigate("shop");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-4 px-4 pb-6 pt-3"
    >
      {/* LAYER 1: Clean, airy Top App Bar (Zero collisions) */}
      <header className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            hapticSelect();
            onOpenSegmentPicker();
          }}
          className="flex items-center gap-2.5 min-w-0 text-left active:opacity-80 transition"
        >
          {user?.photo_url ? (
            <img
              src={user.photo_url}
              alt={displayName}
              className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-white/80 shadow-sm"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full blossom-hero text-sm font-extrabold text-white ring-2 ring-white/75">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-[var(--app-muted)] leading-none">
              {timeGreeting}
            </div>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="text-[15px] font-extrabold tracking-tight truncate">
                {displayName}
              </span>
              {currentSeg && (
                <span className="shrink-0 rounded-full soft-surface px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                  {currentSeg.label.split(" ")[0]}
                </span>
              )}
            </div>
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleWinter}
            aria-label={winterEnabled ? "Qorni o'chirish" : "Qorni yoqish"}
            className={`flex h-9 w-9 items-center justify-center rounded-full card-surface transition active:scale-90 ${
              winterEnabled ? "text-[var(--app-primary)]" : "text-[var(--app-muted)]"
            }`}
          >
            <Snowflake
              className={`w-4 h-4 ${winterEnabled ? "animate-spin" : ""}`}
              style={{ animationDuration: "14s" }}
            />
          </button>

          <button
            type="button"
            onClick={() => {
              hapticImpact("light");
              onNavigate("shop");
            }}
            aria-label="Savatcha"
            className="relative flex h-9 w-9 items-center justify-center rounded-full card-surface text-[var(--app-text)] transition active:scale-90"
          >
            <ShoppingBag className="w-4 h-4" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--app-primary)] px-1 text-[9px] font-extrabold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* LAYER 2: Unified Super App Search & AI Bar */}
      <form
        onSubmit={handleQuickSearch}
        className="flex items-center gap-2 rounded-full card-surface p-1.5 pl-3.5"
      >
        <Search className="w-4 h-4 shrink-0 text-[var(--app-muted)]" />
        <input
          type="text"
          value={quickQuery}
          onChange={(e) => setQuickQuery(e.target.value)}
          placeholder="Mahsulot, maslahat yoki OnaAI..."
          className="flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--app-muted)]"
        />
        <button
          type="button"
          onClick={() => {
            hapticImpact("light");
            onNavigate("ai");
          }}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full ink-button active:scale-90 transition"
          aria-label="OnaAI dan so'rash"
        >
          <Sparkles className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* LAYER 3: Unique Interactive Living Mood & Calm Breathing Hero */}
      <section className="relative overflow-hidden rounded-[32px] blossom-hero specular-rim p-5 text-white">
        <img
          src="/images/hero-flowers.jpg"
          alt="Nafis atirgul foni"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[center_24%] scale-105 opacity-75 transition-transform duration-700"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-all duration-500"
          style={{ background: MOOD_PRESETS[mood].scrim }}
        />

        {/* Top Row: Eyebrow + Breathing Mode Toggle + Habit Ring */}
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/85">
                {MOOD_PRESETS[mood].eyebrow}
              </span>
              <button
                type="button"
                onClick={() => {
                  hapticImpact("light");
                  setBreathing((b) => !b);
                }}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold backdrop-blur-md border transition ${
                  breathing
                    ? "bg-white text-[#1f161a] border-white"
                    : "bg-white/18 text-white border-white/25"
                }`}
              >
                <Wind className="w-3 h-3" /> {breathing ? "To‘xtatish" : "Nafas mashqi"}
              </button>
            </div>

            {breathing ? (
              <div className="mt-4 mb-2 flex items-center gap-4">
                <motion.div
                  animate={{
                    scale: breathPhase === "in" ? 1.28 : breathPhase === "hold" ? 1.28 : 0.88,
                    opacity: breathPhase === "out" ? 0.78 : 1,
                  }}
                  transition={{ duration: breathPhase === "hold" ? 0.4 : 3.8, ease: "easeInOut" }}
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full ai-orb"
                >
                  <Wind className="w-5 h-5 text-[#b64068]" />
                </motion.div>
                <div>
                  <div className="text-base font-extrabold tracking-tight">
                    {breathPhase === "in"
                      ? "Chuqur nafas oling..."
                      : breathPhase === "hold"
                      ? "2 soniya ushlab turing"
                      : "Sekin nafas chiqaring..."}
                  </div>
                  <p className="text-[11px] text-white/85 mt-0.5">
                    Yelkangizni bo‘sh qo‘ying, ko‘zingizni bir lahza yuming
                  </p>
                </div>
              </div>
            ) : (
              <motion.p
                key={mood}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="mt-2 text-[15px] font-bold tracking-tight leading-snug"
              >
                {MOOD_PRESETS[mood].message}
              </motion.p>
            )}
          </div>

          {/* Animated Circular Habit Ring (tap opens Planner) */}
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setPlannerOpen(true);
            }}
            aria-label="Haftanoma va kunlik rejani ochish"
            className="relative flex h-14 w-14 shrink-0 items-center justify-center active:scale-95 transition"
          >
            <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.24)"
                strokeWidth="4.5"
              />
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="#ffffff"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[11px] font-extrabold leading-none">
                {completedToday}/{todayTasks.length}
              </span>
              <span className="text-[8px] text-white/80 mt-0.5">reja</span>
            </div>
          </button>
        </div>

        {/* Interactive Mood Selector Bar */}
        <div className="relative mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(Object.keys(MOOD_PRESETS) as MoodKey[]).map((key) => {
            const item = MOOD_PRESETS[key];
            const active = mood === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => selectMood(key)}
                className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                  active
                    ? "bg-white text-[#1f161a] shadow-md"
                    : "bg-white/16 text-white/95 backdrop-blur-md border border-white/22"
                }`}
              >
                <span>{item.emoji}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Context-Aware Single Action */}
        {!breathing && (
          <div className="relative mt-3.5 flex items-center justify-between pt-2.5 border-t border-white/18">
            <span className="text-[11px] text-white/80">Kayfiyatingizga mos tavsiya</span>
            <button
              type="button"
              onClick={() => {
                hapticImpact("light");
                onNavigate(MOOD_PRESETS[mood].actionTab);
              }}
              className="inline-flex items-center gap-1 text-xs font-extrabold text-white active:opacity-75"
            >
              {MOOD_PRESETS[mood].actionLabel} <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Professional Weekly Planner & Live Timeline Preview Card */}
      <section className="card-surface rounded-[28px] p-4 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-primary)]">
              <CalendarDays className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold leading-tight">Haftanoma va Kunlik Reja</h2>
              <p className="text-[10px] text-[var(--app-muted)]">
                Timeline • Aniq vaqtlar • Oylik hisobot
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setPlannerOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-full soft-surface px-3 py-1.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
          >
            <BarChart3 className="w-3 h-3" /> Hisobot
          </button>
        </div>

        {/* Compact 7-Day Strip */}
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((day) => {
            const dTasks = getTasksForDate(plannerDb, day.dateKey);
            const done = dTasks.filter((t) => t.status === "completed").length;
            const allDone = dTasks.length > 0 && done === dTasks.length;
            return (
              <button
                key={day.dateKey}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setPlannerOpen(true);
                }}
                className={`flex flex-col items-center rounded-2xl py-1.5 transition ${
                  day.isToday
                    ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                    : "soft-surface text-[var(--app-text)]"
                }`}
              >
                <span className={`text-[9px] font-semibold ${day.isToday ? "opacity-80" : "text-[var(--app-muted)]"}`}>
                  {day.dayShort}
                </span>
                <span className="text-[11px] font-extrabold mt-0.5">{day.dayNum}</span>
                <span
                  className={`mt-1 h-1.5 w-1.5 rounded-full ${
                    allDone
                      ? "bg-[var(--app-sage)]"
                      : done > 0
                      ? "bg-[var(--app-primary)]"
                      : day.isToday
                      ? "bg-current opacity-25"
                      : "bg-[var(--app-border-subtle)]"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Next / Active Timeline Task Strip */}
        {activeTask ? (
          <div className="flex items-center justify-between gap-2.5 rounded-2xl soft-surface p-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px]">
                <span className="font-extrabold text-[var(--app-primary)]">
                  {activeTask.status === "in_progress"
                    ? `⏱ Jarayonda (${formatClock(activeTask.startedAt)} dan)`
                    : `🕒 ${activeTask.plannedTime} • ${activeTask.durationMin} daq`}
                </span>
                <span className="text-[var(--app-muted)]">• {activeTask.category}</span>
              </div>
              <div className="mt-0.5 text-xs font-extrabold truncate">{activeTask.title}</div>
            </div>
            <button
              type="button"
              onClick={() => quickToggleTask(activeTask.id)}
              className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[11px] font-extrabold active:scale-95 transition ${
                activeTask.status === "in_progress"
                  ? "bg-[var(--app-sage)] text-white"
                  : "ink-button"
              }`}
            >
              {activeTask.status === "in_progress" ? (
                <>
                  <Check className="w-3.5 h-3.5" /> Yakunlash
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" /> Boshlash
                </>
              )}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setPlannerOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-emerald-500/12 px-3.5 py-2.5 text-xs font-bold text-[var(--app-sage)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> Bugungi barcha vazifalar bajarildi!
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </section>

      {/* 6 Sculpted Luminous Hub & Specialist Bento Tiles with Bespoke Feminine Logos */}
      <section className="space-y-2.5">
        <div className="grid grid-cols-3 gap-2.5">
          {[
            {
              key: "ai",
              title: "OnaAI Chat",
              sub: "Aqlli yordamchi",
              logo: <OnaAiLogo />,
              glow: "bg-pink-400/20",
              onClick: () => onNavigate("ai"),
            },
            {
              key: "content",
              title: "Ona va bola",
              sub: "Maslahatlar",
              logo: <MotherChildLogo />,
              glow: "bg-rose-300/20",
              onClick: () => onNavigate("content"),
            },
            {
              key: "news",
              title: "Yangiliklar",
              sub: "Tekshirilgan AI",
              logo: <TrendsLogo />,
              glow: "bg-purple-400/20",
              onClick: () => onNavigate("ai"),
            },
            {
              key: "dietolog",
              title: "Dietolog",
              sub: "Ovqatlanish",
              logo: <DietologLogo />,
              glow: "bg-emerald-400/18",
              onClick: () => setActiveSpecialist("dietolog"),
            },
            {
              key: "psixolog",
              title: "Psixolog",
              sub: "Ruhiy tayanch",
              logo: <PsixologLogo />,
              glow: "bg-fuchsia-400/20",
              onClick: () => setActiveSpecialist("psixolog"),
            },
            {
              key: "muolaja",
              title: "Muolaja",
              sub: "Parvarish",
              logo: <MuolajaLogo />,
              glow: "bg-sky-300/20",
              onClick: () => setActiveSpecialist("muolaja"),
            },
          ].map((tile) => (
            <button
              key={tile.key}
              type="button"
              onClick={() => {
                hapticImpact("light");
                tile.onClick();
              }}
              className="group relative overflow-hidden card-surface flex flex-col items-start rounded-[24px] p-3.5 text-left active:scale-[0.96] transition duration-200"
            >
              {/* Soft Ambient Corner Aura */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full blur-xl opacity-80 transition group-hover:opacity-100 ${tile.glow}`}
              />
              <div className="relative">{tile.logo}</div>
              <div className="relative mt-2.5 text-[12px] font-extrabold tracking-tight leading-none truncate w-full">
                {tile.title}
              </div>
              <div className="relative mt-1 text-[10px] font-medium text-[var(--app-muted)] truncate w-full">
                {tile.sub}
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* VIP Gift-Style Promo Ticket Strip */}
      <section className="relative overflow-hidden card-surface flex items-center justify-between gap-3 rounded-[24px] px-4 py-3">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-6 top-1/2 -translate-y-1/2 h-20 w-20 rounded-full bg-rose-500/20 blur-xl"
        />
        <div className="relative flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#f472b6] to-[#d45b84] text-white shadow-sm">
            <Tag className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold truncate">{feed.promo.title}</div>
            <div className="text-[10px] text-[var(--app-muted)] truncate">
              300 000 so‘mdan bepul yetkazish
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={copyPromo}
          className="relative shrink-0 inline-flex items-center gap-1 rounded-full bg-[var(--app-primary)]/15 px-3.5 py-1.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {feed.promo.code}
        </button>
      </section>

      {/* Curated Products */}
      <section>
        <div className="flex items-center justify-between mb-3 px-0.5">
          <div>
            <h2 className="text-base font-extrabold tracking-tight">Siz uchun tanlangan</h2>
            <p className="text-[11px] text-[var(--app-muted)]">300 000 so‘mdan bepul yetkazish</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("shop")}
            className="inline-flex items-center gap-1 rounded-full card-surface px-3 py-1.5 text-[11px] font-bold text-[var(--app-text)]"
          >
            Barchasi <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {feed.featured_products.slice(0, 4).map((product, index) => (
            <motion.div
              key={product.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card-surface overflow-hidden rounded-[26px] flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <img
                  src={product.image_url}
                  alt={product.title}
                  onClick={() => onOpenProduct(product)}
                  className="h-full w-full object-cover cursor-pointer transition duration-300 hover:scale-105"
                />
                {product.discount_percent > 0 && (
                  <span className="absolute left-2.5 top-2.5 rounded-full bg-[#1f161a]/80 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-md">
                    -{product.discount_percent}%
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Sevimlilarga qo'shish"
                  onClick={() => {
                    hapticImpact("light");
                    onToggleFavorite(product.id);
                  }}
                  className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/85 text-[var(--app-primary)] backdrop-blur-md shadow-sm"
                >
                  <Heart className={`w-3.5 h-3.5 ${product.is_favorite ? "fill-current" : ""}`} />
                </button>
              </div>
              <div className="p-3 flex flex-col flex-1 justify-between">
                <button
                  type="button"
                  onClick={() => onOpenProduct(product)}
                  className="text-left text-xs font-bold leading-snug line-clamp-2"
                >
                  {product.title}
                </button>
                <div className="mt-2.5 flex items-end justify-between gap-1">
                  <div>
                    <div className="text-xs font-extrabold text-[var(--app-text)]">
                      {formatUZS(product.price_uzs)}
                    </div>
                    {product.old_price_uzs && (
                      <div className="text-[10px] text-[var(--app-muted)] line-through">
                        {formatUZS(product.old_price_uzs)}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Savatchaga qo'shish"
                    onClick={() => {
                      hapticImpact("medium");
                      onAddToCart(product.id);
                    }}
                    className="flex h-8 w-8 items-center justify-center rounded-full ink-button active:scale-90 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {/* Professional Mobile/Web App Ending Footer */}
      <AppFooter
        onNavigate={onNavigate}
        onOpenPlanner={() => setPlannerOpen(true)}
      />

      {plannerOpen && (
        <MotherPlanner
          db={plannerDb}
          onUpdateDb={updatePlannerDb}
          onClose={() => setPlannerOpen(false)}
        />
      )}

      {activeSpecialist && (
        <SpecialistHub
          role={activeSpecialist}
          onClose={() => setActiveSpecialist(null)}
        />
      )}
    </motion.div>
          ))}
        </div>
      </section>

      {/* Popular Articles (Content Commerce) */}
      <section>
        <div className="flex items-center justify-between mb-3 px-0.5">
          <h2 className="text-base font-extrabold tracking-tight">Ona va bola markazi</h2>
          <button
            type="button"
            onClick={() => onNavigate("content")}
            className="inline-flex items-center gap-1 text-xs font-bold text-[var(--app-primary)]"
          >
            Barchasi <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3">
          {feed.popular_articles.slice(0, 2).map((article) => (
            <button
              key={article.id}
              type="button"
              onClick={() => onOpenArticle(article)}
              className="card-surface flex w-full gap-3 rounded-[26px] p-3 text-left transition active:scale-[0.99]"
            >
              <img
                src={article.image_url}
                alt={article.title}
                className="h-20 w-20 shrink-0 rounded-[18px] object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full soft-surface px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                    {article.category}
                  </span>
                  {article.is_expert_verified && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[var(--app-sage)]">
                      <BadgeCheck className="w-3 h-3" /> Tasdiqlangan
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-xs font-extrabold leading-snug line-clamp-2">
                  {article.title}
                </h3>
                <p className="mt-1 text-[10px] text-[var(--app-muted)] line-clamp-1">
                  {article.read_minutes} daqiqa • {article.source_name}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Verified AI News */}
      {feed.latest_news.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-2.5 px-0.5">
            <h2 className="text-base font-extrabold tracking-tight">Tekshirilgan AI yangiliklari</h2>
            <button
              type="button"
              onClick={() => onNavigate("ai")}
              className="text-xs font-bold text-[var(--app-primary)]"
            >
              Barchasi
            </button>
          </div>
          <div className="card-surface rounded-[26px] p-4 space-y-3">
            {feed.latest_news.slice(0, 2).map((item) => (
              <div
                key={item.id}
                className="border-b last:border-b-0 border-[var(--app-border-subtle)] pb-3 last:pb-0"
              >
                <div className="flex items-center justify-between text-[10px] text-[var(--app-muted)]">
                  <span className="font-bold text-[var(--app-sage)]">✓ {item.source_name}</span>
                  <span>{new Date(item.published_at).toLocaleDateString("uz-UZ")}</span>
                </div>
                <div className="mt-1 text-xs font-bold leading-snug">{item.title_uz}</div>
              </div>
            ))}
          </div>
        </section>
      )}
      {/* Professional Mobile/Web App Ending Footer */}
      <AppFooter
        onNavigate={onNavigate}
        onOpenPlanner={() => setPlannerOpen(true)}
      />

      {plannerOpen && (
        <MotherPlanner
          db={plannerDb}
          onUpdateDb={updatePlannerDb}
          onClose={() => setPlannerOpen(false)}
        />
      )}

      {activeSpecialist && (
        <SpecialistHub
          role={activeSpecialist}
          onClose={() => setActiveSpecialist(null)}
        />
      )}
    </motion.div>
  );
}
