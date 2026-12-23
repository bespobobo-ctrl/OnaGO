"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  X,
  Play,
  Check,
  Clock,
  Plus,
  CalendarDays,
  BarChart3,
  Trash2,
  Sparkles,
  Flame,
  RotateCcw,
  Pencil,
} from "lucide-react";
import {
  computeMonthlyReport,
  formatClock,
  getCurrentWeekDays,
  getTasksForDate,
  PlannerDatabase,
  PlannerTask,
  TaskCategory,
  toDateKey,
} from "@/lib/plannerStore";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";
import { awardPlannerCompletionBonus } from "@/lib/snowflakeStore";

interface Props {
  db: PlannerDatabase;
  onUpdateDb: (next: PlannerDatabase) => void;
  onClose: () => void;
}

const CATEGORIES: TaskCategory[] = ["Farzand", "O'zim uchun", "Salomatlik", "Uy-ro'zg'or"];

export function MotherPlanner({ db, onUpdateDb, onClose }: Props) {
  const todayKey = toDateKey(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [view, setView] = useState<"timeline" | "monthly">("timeline");
  const [nowTick, setNowTick] = useState<number>(Date.now());

  // Add / Edit task form state
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<TaskCategory>("Farzand");
  const [newTime, setNewTime] = useState("15:00");
  const [newDuration, setNewDuration] = useState("15");

  const weekDays = getCurrentWeekDays();
  const tasks = getTasksForDate(db, selectedDate);
  const monthly = computeMonthlyReport(db);

  const hasInProgress = tasks.some((t) => t.status === "in_progress");

  // Live 1-second ticker ONLY when a task is actively in progress (zero idle CPU!)
  useEffect(() => {
    if (!hasInProgress) return;
    const id = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [hasInProgress]);

  const mutateTasks = (updater: (list: PlannerTask[]) => PlannerTask[]) => {
    const current = getTasksForDate(db, selectedDate);
    const updated = updater(current);
    onUpdateDb({ ...db, [selectedDate]: updated });
  };

  const startTask = (taskId: string) => {
    hapticImpact("medium");
    const nowIso = new Date().toISOString();
    mutateTasks((list) =>
      list.map((t) =>
        t.id === taskId ? { ...t, status: "in_progress", startedAt: nowIso, completedAt: null } : t
      )
    );
  };

  const finishTask = (taskId: string) => {
    hapticNotify("success");
    const now = new Date();
    const current = getTasksForDate(db, selectedDate);
    const updated = current.map((t) => {
      if (t.id !== taskId) return t;
      const startTime = t.startedAt ? new Date(t.startedAt) : new Date(now.getTime() - t.durationMin * 60000);
      const mins = Math.max(1, Math.round((now.getTime() - startTime.getTime()) / 60000));
      return {
        ...t,
        status: "completed" as const,
        startedAt: t.startedAt || startTime.toISOString(),
        completedAt: now.toISOString(),
        actualMinutes: mins,
      };
    });
    onUpdateDb({ ...db, [selectedDate]: updated });
    if (selectedDate === todayKey && updated.length > 0 && updated.every((t) => t.status === "completed")) {
      awardPlannerCompletionBonus();
    }
  };

  const resetTask = (taskId: string) => {
    hapticImpact("light");
    mutateTasks((list) =>
      list.map((t) =>
        t.id === taskId
          ? { ...t, status: "pending", startedAt: null, completedAt: null, actualMinutes: null }
          : t
      )
    );
  };

  const deleteTask = (taskId: string) => {
    hapticImpact("light");
    mutateTasks((list) => list.filter((t) => t.id !== taskId));
  };

  const beginEditTask = (task: PlannerTask) => {
    hapticSelect();
    setEditingId(task.id);
    setNewTitle(task.title);
    setNewCategory(task.category);
    setNewTime(task.plannedTime);
    setNewDuration(String(task.durationMin));
    setAdding(true);
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    hapticNotify("success");
    const parsedDur = Math.max(5, parseInt(newDuration, 10) || 15);
    if (editingId) {
      mutateTasks((list) =>
        list
          .map((t) =>
            t.id === editingId
              ? {
                  ...t,
                  title: newTitle.trim(),
                  category: newCategory,
                  plannedTime: newTime || t.plannedTime,
                  durationMin: parsedDur,
                }
              : t
          )
          .sort((a, b) => a.plannedTime.localeCompare(b.plannedTime))
      );
      setEditingId(null);
    } else {
      const item: PlannerTask = {
        id: `${selectedDate}-${Date.now()}`,
        title: newTitle.trim(),
        category: newCategory,
        plannedTime: newTime || "12:00",
        durationMin: parsedDur,
        status: "pending",
      };
      mutateTasks((list) => [...list, item].sort((a, b) => a.plannedTime.localeCompare(b.plannedTime)));
    }
    setNewTitle("");
    setAdding(false);
  };

  const formatElapsed = (startedAt?: string | null) => {
    if (!startedAt) return "00:00";
    const diffSec = Math.max(0, Math.floor((nowTick - new Date(startedAt).getTime()) / 1000));
    const m = String(Math.floor(diffSec / 60)).padStart(2, "0");
    const s = String(diffSec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const completedCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#1f161a]/55 backdrop-blur-md">
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--app-primary)]">
              Onaning shaxsiy kundaligi
            </span>
            <h2 className="text-lg font-extrabold tracking-tight">Haftanoma va Oylik Hisobot</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full card-surface"
            aria-label="Yopish"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher: Kunlik Timeline vs Oylik Hisobot */}
        <div className="grid grid-cols-2 gap-1.5 rounded-full card-surface p-1">
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setView("timeline");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
              view === "timeline"
                ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                : "text-[var(--app-muted)]"
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" /> Kunlik Timeline
          </button>
          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setView("monthly");
            }}
            className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
              view === "monthly"
                ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                : "text-[var(--app-muted)]"
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" /> Oylik Hisobot
          </button>
        </div>

        {view === "timeline" ? (
          <>
            {/* 7-Day Weekly Calendar Strip */}
            <div className="grid grid-cols-7 gap-1.5">
              {weekDays.map((day) => {
                const dayTasks = getTasksForDate(db, day.dateKey);
                const done = dayTasks.filter((t) => t.status === "completed").length;
                const active = selectedDate === day.dateKey;
                const allDone = dayTasks.length > 0 && done === dayTasks.length;

                return (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setSelectedDate(day.dateKey);
                    }}
                    className={`flex flex-col items-center rounded-2xl py-2 transition ${
                      active
                        ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-md"
                        : "card-surface text-[var(--app-text)]"
                    }`}
                  >
                    <span className={`text-[10px] font-semibold ${active ? "opacity-80" : "text-[var(--app-muted)]"}`}>
                      {day.dayShort}
                    </span>
                    <span className="mt-0.5 text-xs font-extrabold">{day.dayNum}</span>
                    <span
                      className={`mt-1 h-1.5 w-1.5 rounded-full ${
                        allDone
                          ? "bg-[var(--app-sage)]"
                          : done > 0
                          ? "bg-[var(--app-primary)]"
                          : active
                          ? "bg-current opacity-25"
                          : "bg-[var(--app-border-subtle)]"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Day Summary Bar + Add Task Button */}
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-[var(--app-muted)]">
                Bajarildi:{" "}
                <strong className="text-[var(--app-text)]">
                  {completedCount}/{tasks.length}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  if (adding) {
                    setAdding(false);
                    setEditingId(null);
                    setNewTitle("");
                  } else {
                    setEditingId(null);
                    setNewTitle("");
                    setAdding(true);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-full ink-button px-3.5 py-1.5 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" /> {adding ? "Bekor qilish" : "Vazifa qo‘shish"}
              </button>
            </div>

            {/* New Task Form (100% custom mobile UI - zero ugly native select) */}
            {adding && (
              <form onSubmit={handleAddTask} className="card-surface rounded-[24px] p-4 space-y-3 text-xs">
                <input
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Vazifa nomi (masalan: Bolalar bilan rasm chizish)"
                  className="w-full rounded-2xl border border-[var(--app-border-subtle)] bg-transparent px-3.5 py-2.5 outline-none focus:border-[var(--app-primary)]"
                />

                {/* Custom Category Chips */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
                    Yo‘nalish
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CATEGORIES.map((c) => {
                      const active = newCategory === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setNewCategory(c);
                          }}
                          className={`rounded-xl py-2 px-2.5 text-[11px] font-bold transition border ${
                            active
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] border-transparent shadow-sm"
                              : "soft-surface text-[var(--app-text)] border-[var(--app-border-subtle)]"
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Time & Duration Chips */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
                      Soat
                    </div>
                    <input
                      type="time"
                      value={newTime}
                      onChange={(e) => setNewTime(e.target.value)}
                      className="w-full rounded-xl border border-[var(--app-border-subtle)] bg-transparent px-3 py-2 font-bold outline-none focus:border-[var(--app-primary)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
                      Davomiyligi (daq)
                    </div>
                    <div className="flex gap-1">
                      {["10", "15", "20", "30"].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setNewDuration(d);
                          }}
                          className={`flex-1 rounded-xl py-2 text-[11px] font-bold transition ${
                            newDuration === d
                              ? "bg-[var(--app-primary)] text-white"
                              : "soft-surface text-[var(--app-muted)]"
                          }`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-full ink-button py-3 font-extrabold active:scale-[0.98] transition"
                >
                  {editingId ? "O‘zgarishlarni saqlash" : "Timeline ga qo‘shish"}
                </button>
              </form>
            )}

            {/* Vertical Interactive Timeline */}
            <div className="relative pl-5 space-y-3">
              {/* Vertical rail */}
              <div className="absolute left-[9px] top-3 bottom-3 w-[2px] rounded-full bg-[var(--app-border-subtle)]" />

              {tasks.map((task) => {
                const isRunning = task.status === "in_progress";
                const isDone = task.status === "completed";

                return (
                  <div key={task.id} className="relative">
                    {/* Timeline Node Dot */}
                    <span
                      className={`absolute -left-[19px] top-4 flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                        isDone
                          ? "border-[var(--app-sage)] bg-[var(--app-sage)] text-white"
                          : isRunning
                          ? "border-[var(--app-primary)] bg-[var(--app-primary)] animate-pulse"
                          : "border-[var(--app-primary)] bg-[var(--app-surface-strong)]"
                      }`}
                    >
                      {isDone && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </span>

                    <div
                      className={`rounded-[22px] p-3.5 transition border ${
                        isRunning
                          ? "blossom-hero text-white border-white/30"
                          : "card-surface"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span
                              className={`inline-flex items-center gap-1 font-extrabold ${
                                isRunning ? "text-white/90" : "text-[var(--app-primary)]"
                              }`}
                            >
                              <Clock className="w-3 h-3" /> {task.plannedTime}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 font-bold ${
                                isRunning
                                  ? "bg-white/20 text-white"
                                  : "soft-surface text-[var(--app-muted)]"
                              }`}
                            >
                              {task.category}
                            </span>
                            <span className={isRunning ? "text-white/80" : "text-[var(--app-muted)]"}>
                              • {task.durationMin} daq
                            </span>
                          </div>
                          <h3
                            className={`mt-1.5 text-xs font-extrabold leading-snug ${
                              isDone ? "line-through opacity-65" : ""
                            }`}
                          >
                            {task.title}
                          </h3>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => beginEditTask(task)}
                            aria-label="Tahrirlash"
                            className={`p-1 opacity-70 hover:opacity-100 ${
                              isRunning ? "text-white" : "text-[var(--app-muted)]"
                            }`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTask(task.id)}
                            aria-label="O'chirish"
                            className={`p-1 opacity-70 hover:opacity-100 ${
                              isRunning ? "text-white" : "text-[var(--app-muted)]"
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Exact Timestamp & Live Action Controls */}
                      <div className="mt-3 flex items-center justify-between gap-2">
                        {isRunning ? (
                          <>
                            <div className="text-[11px] font-bold text-white/95">
                              Boshlandi: {formatClock(task.startedAt)} • ⏱ {formatElapsed(task.startedAt)}
                            </div>
                            <button
                              type="button"
                              onClick={() => finishTask(task.id)}
                              className="pill-pearl inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold active:scale-95 transition"
                            >
                              <Check className="w-3.5 h-3.5" /> Yakunlash
                            </button>
                          </>
                        ) : isDone ? (
                          <>
                            <div className="text-[11px] font-semibold text-[var(--app-sage)]">
                              ✓ {formatClock(task.startedAt)} — {formatClock(task.completedAt)} (
                              {task.actualMinutes || task.durationMin} daq)
                            </div>
                            <button
                              type="button"
                              onClick={() => resetTask(task.id)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--app-muted)]"
                            >
                              <RotateCcw className="w-3 h-3" /> Qaytarish
                            </button>
                          </>
                        ) : (
                          <>
                            <span className="text-[10px] text-[var(--app-muted)]">
                              Bajarishni boshlash uchun bosing
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startTask(task.id)}
                                className="inline-flex items-center gap-1 rounded-full ink-button px-3 py-1.5 text-[11px] font-bold active:scale-95 transition"
                              >
                                <Play className="w-3 h-3 fill-current" /> Boshlash
                              </button>
                              <button
                                type="button"
                                onClick={() => finishTask(task.id)}
                                aria-label="Darhol bajarildi deb belgilash"
                                className="flex h-7 w-7 items-center justify-center rounded-full soft-surface text-[var(--app-sage)]"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          /* MONTHLY REPORT VIEW */
          <div className="space-y-4">
            {/* Hero Monthly KPI Card */}
            <div className="rounded-[28px] blossom-hero specular-rim p-4 text-white flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/80">
                  Oylik natija • {monthly.monthLabel}
                </div>
                <div className="mt-1 text-2xl font-extrabold">{monthly.completionPercent}% bajarildi</div>
                <p className="mt-1 text-xs text-white/90">
                  Jami <strong>{monthly.completedTasks}</strong> ta vazifa •{" "}
                  <strong>
                    {Math.floor(monthly.totalMinutes / 60)} soat {monthly.totalMinutes % 60} daq
                  </strong>
                </p>
              </div>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-white/20 px-3.5 py-2.5 backdrop-blur-md">
                <Flame className="w-5 h-5 text-amber-200" />
                <span className="mt-0.5 text-sm font-extrabold">{monthly.activeDays} kun</span>
                <span className="text-[9px] text-white/80">faol</span>
              </div>
            </div>

            {/* Monthly Calendar Heatmap (1-31) */}
            <div className="card-surface rounded-[26px] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold">{monthly.monthLabel} kalendari</h3>
                <span className="text-[10px] text-[var(--app-muted)]">Kun ustiga bosing</span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthly.daysGrid.map((d) => {
                  const bg =
                    d.ratio >= 0.99
                      ? "bg-[var(--app-primary)] text-white"
                      : d.ratio > 0
                      ? "bg-[var(--app-primary)]/30 text-[var(--app-text)]"
                      : "soft-surface text-[var(--app-muted)]";
                  return (
                    <button
                      key={d.dateKey}
                      type="button"
                      onClick={() => {
                        hapticSelect();
                        setSelectedDate(d.dateKey);
                        setView("timeline");
                      }}
                      className={`flex h-8 items-center justify-center rounded-xl text-[11px] font-bold transition active:scale-90 ${bg}`}
                    >
                      {d.day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Distribution */}
            <div className="card-surface rounded-[26px] p-4 space-y-3">
              <h3 className="text-xs font-extrabold">Yo‘nalishlar bo‘yicha oylik tahlil</h3>
              {monthly.categoryStats.map((stat) => {
                const maxMins = Math.max(30, ...monthly.categoryStats.map((s) => s.minutes));
                const widthPct = Math.min(100, Math.round((stat.minutes / maxMins) * 100));
                return (
                  <div key={stat.category} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-bold">{stat.category}</span>
                      <span className="text-[var(--app-muted)]">
                        {stat.completed} ta • {stat.minutes} daq
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full soft-surface">
                      <div
                        className="h-full rounded-full bg-[var(--app-primary)] transition-all duration-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="mt-2 flex items-start gap-2 rounded-2xl soft-surface p-3 text-[11px] text-[var(--app-muted)]">
                <Sparkles className="w-4 h-4 shrink-0 text-[var(--app-primary)] mt-0.5" />
                <span>
                  Ajoyib intizom! Har kuni kichik qadamlar bilan o‘zingizga va farzandingizga sifatli
                  vaqt ajratayotganingiz oylik natijada yaqqol ko‘rinib turibdi.
                </span>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
