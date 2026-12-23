export type TaskCategory = "Farzand" | "O'zim uchun" | "Salomatlik" | "Uy-ro'zg'or";
export type TaskStatus = "pending" | "in_progress" | "completed";

export interface PlannerTask {
  id: string;
  title: string;
  category: TaskCategory;
  plannedTime: string; // e.g. "09:30"
  durationMin: number;
  status: TaskStatus;
  startedAt?: string | null; // ISO timestamp
  completedAt?: string | null; // ISO timestamp
  actualMinutes?: number | null;
}

export type PlannerDatabase = Record<string, PlannerTask[]>; // key: YYYY-MM-DD

const STORAGE_KEY = "onalar_mother_planner_v1";

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatClock(iso?: string | null): string {
  if (!iso) return "";
  const dt = new Date(iso);
  return dt.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
}

export function getDefaultTasksForDate(dateKey: string): PlannerTask[] {
  return [
    {
      id: `${dateKey}-water`,
      title: "Ertalabki toza suv va vitaminlar",
      category: "Salomatlik",
      plannedTime: "08:30",
      durationMin: 10,
      status: "pending",
    },
    {
      id: `${dateKey}-read`,
      title: "Farzand bilan 15 daqiqa kitob o‘qish",
      category: "Farzand",
      plannedTime: "11:00",
      durationMin: 15,
      status: "pending",
    },
    {
      id: `${dateKey}-walk`,
      title: "Toza havoda 20 daqiqa sayr qilish",
      category: "Salomatlik",
      plannedTime: "16:30",
      durationMin: 20,
      status: "pending",
    },
    {
      id: `${dateKey}-self`,
      title: "O‘zim uchun 15 daqiqa tinch dam olish",
      category: "O'zim uchun",
      plannedTime: "21:00",
      durationMin: 15,
      status: "pending",
    },
  ];
}

export function loadPlannerDb(): PlannerDatabase {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw) as PlannerDatabase;
    } catch {
      // reset
    }
  }

  // Seed realistic recent 3 days so Monthly Report looks immediately meaningful
  const db: PlannerDatabase = {};
  const today = new Date();
  for (let offset = 1; offset <= 3; offset++) {
    const past = new Date(today);
    past.setDate(today.getDate() - offset);
    const key = toDateKey(past);
    const tasks = getDefaultTasksForDate(key).map((t, idx) => {
      const done = offset === 1 ? idx < 3 : idx < 4;
      if (!done) return t;
      const start = new Date(past);
      start.setHours(9 + idx * 3, 0, 0, 0);
      const end = new Date(start.getTime() + t.durationMin * 60000);
      return {
        ...t,
        status: "completed" as TaskStatus,
        startedAt: start.toISOString(),
        completedAt: end.toISOString(),
        actualMinutes: t.durationMin,
      };
    });
    db[key] = tasks;
  }

  const todayKey = toDateKey(today);
  db[todayKey] = getDefaultTasksForDate(todayKey);
  savePlannerDb(db);
  return db;
}

export interface PsychProfileInput {
  segments: string[];
  energy: string[];
  challenge: string[];
  selfTime: string[];
  support: string[];
  goal: string[];
}

export function buildPersonalizedDailyTemplate(answers: PsychProfileInput): Omit<PlannerTask, "id" | "status">[] {
  const tasks: Omit<PlannerTask, "id" | "status">[] = [];
  const segs = answers.segments;
  const goals = answers.goal;
  const challenges = answers.challenge;
  const energy = answers.energy;

  // 1. Morning wellness / calm anchor
  if (energy.includes("tired") || energy.includes("drained") || challenges.includes("sleep")) {
    tasks.push({
      title: "1 daqiqalik tinch nafas mashqi va iliq suv",
      category: "Salomatlik",
      plannedTime: "08:30",
      durationMin: 10,
    });
  } else {
    tasks.push({
      title: "Ertalabki suv, cho‘zilish va kunlik niyat",
      category: "Salomatlik",
      plannedTime: "08:30",
      durationMin: 15,
    });
  }

  // 2. Child / Motherhood stage task (including 18+)
  if (segs.includes("pregnant")) {
    tasks.push({
      title: "20 daqiqa sokin sayr va bo‘lajak chaqaloq bilan muloqot",
      category: "Salomatlik",
      plannedTime: "11:00",
      durationMin: 20,
    });
  } else if (segs.includes("0-1")) {
    tasks.push({
      title: "Chaqaloq bilan ko‘z-ko‘zga qarab muloqot va massaj",
      category: "Farzand",
      plannedTime: "11:00",
      durationMin: 15,
    });
  } else if (segs.includes("1-3") || segs.includes("3-6")) {
    tasks.push({
      title: "Farzand bilan 15 daqiqa Montessori / rasmli kitob",
      category: "Farzand",
      plannedTime: "11:30",
      durationMin: 15,
    });
  } else if (segs.includes("school")) {
    tasks.push({
      title: "Farzand bilan maktab kuni haqida samimiy suhbat",
      category: "Farzand",
      plannedTime: "15:30",
      durationMin: 15,
    });
  } else if (segs.includes("adult-child")) {
    tasks.push({
      title: "Katta farzandlar bilan mehrli suhbat va qo‘llab-quvvatlash",
      category: "Farzand",
      plannedTime: "18:00",
      durationMin: 15,
    });
  }

  // 3. Goal-driven growth / budget / smart home task
  if (goals.includes("income") || challenges.includes("growth") || segs.includes("homemaker")) {
    tasks.push({
      title: "OnaAI vositalari orqali 20 daqiqa shaxsiy rivojlanish",
      category: "O'zim uchun",
      plannedTime: "14:00",
      durationMin: 20,
    });
  } else if (goals.includes("smart_shop") || challenges.includes("time")) {
    tasks.push({
      title: "Haftalik xarid va uy rejalarini 10 daqiqada tartiblash",
      category: "Uy-ro'zg'or",
      plannedTime: "14:00",
      durationMin: 10,
    });
  } else {
    tasks.push({
      title: "Toza havoda 20 daqiqa piyoda yurish",
      category: "Salomatlik",
      plannedTime: "16:30",
      durationMin: 20,
    });
  }

  // 4. Evening self-care / emotional recharge
  if (answers.selfTime.includes("zero") || goals.includes("calm")) {
    tasks.push({
      title: "Kechki sokin pauza: telefonsiz 15 daqiqa choy va dam olish",
      category: "O'zim uchun",
      plannedTime: "21:00",
      durationMin: 15,
    });
  } else {
    tasks.push({
      title: "Kunning 3 ta shukronaligi va sevimli kitob o‘qish",
      category: "O'zim uchun",
      plannedTime: "21:15",
      durationMin: 20,
    });
  }

  return tasks;
}

export function generateMonthlyPlanFromPsych(answers: PsychProfileInput): PlannerDatabase {
  const db = loadPlannerDb();
  const template = buildPersonalizedDailyTemplate(answers);
  const today = new Date();

  // Populate 30 days forward (today + next 29 days) while preserving completed tasks
  for (let offset = 0; offset < 30; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const key = toDateKey(d);
    const existing = db[key] || [];
    const alreadyDone = existing.filter((t) => t.status === "completed");

    const generated: PlannerTask[] = template.map((tpl, idx) => ({
      id: `${key}-ai-${idx + 1}`,
      title: tpl.title,
      category: tpl.category,
      plannedTime: tpl.plannedTime,
      durationMin: tpl.durationMin,
      status: "pending",
    }));

    db[key] = alreadyDone.length > 0 ? [...alreadyDone, ...generated.slice(alreadyDone.length)] : generated;
  }

  savePlannerDb(db);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("onalar-planner-updated"));
  }
  return db;
}

export function savePlannerDb(db: PlannerDatabase): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  }
}

export function getTasksForDate(db: PlannerDatabase, dateKey: string): PlannerTask[] {
  return db[dateKey] ?? getDefaultTasksForDate(dateKey);
}

export function getCurrentWeekDays(anchorDate: Date = new Date()): {
  dateKey: string;
  dayShort: string;
  dayNum: number;
  isToday: boolean;
}[] {
  const labels = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
  const todayKey = toDateKey(new Date());
  const d = new Date(anchorDate);
  const day = d.getDay(); // 0=Sun, 1=Mon
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMon);

  return Array.from({ length: 7 }, (_, i) => {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    const key = toDateKey(cur);
    return {
      dateKey: key,
      dayShort: labels[i],
      dayNum: cur.getDate(),
      isToday: key === todayKey,
    };
  });
}

export interface MonthlyReportData {
  monthLabel: string;
  totalTasks: number;
  completedTasks: number;
  completionPercent: number;
  totalMinutes: number;
  activeDays: number;
  daysGrid: { day: number; dateKey: string; ratio: number; completed: number; total: number }[];
  categoryStats: { category: TaskCategory; completed: number; minutes: number }[];
}

const UZ_MONTHS = [
  "Yanvar",
  "Fevral",
  "Mart",
  "Aprel",
  "May",
  "Iyun",
  "Iyul",
  "Avgust",
  "Sentabr",
  "Oktabr",
  "Noyabr",
  "Dekabr",
];

export function computeMonthlyReport(db: PlannerDatabase, refDate: Date = new Date()): MonthlyReportData {
  const year = refDate.getFullYear();
  const month = refDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  let totalTasks = 0;
  let completedTasks = 0;
  let totalMinutes = 0;
  let activeDays = 0;

  const catMap: Record<TaskCategory, { completed: number; minutes: number }> = {
    Farzand: { completed: 0, minutes: 0 },
    "O'zim uchun": { completed: 0, minutes: 0 },
    Salomatlik: { completed: 0, minutes: 0 },
    "Uy-ro'zg'or": { completed: 0, minutes: 0 },
  };

  const daysGrid: MonthlyReportData["daysGrid"] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const tasks = db[dateKey];
    if (tasks && tasks.length > 0) {
      const doneList = tasks.filter((t) => t.status === "completed");
      const doneCount = doneList.length;
      totalTasks += tasks.length;
      completedTasks += doneCount;
      if (doneCount > 0) activeDays += 1;
      for (const t of doneList) {
        const mins = t.actualMinutes || t.durationMin || 10;
        totalMinutes += mins;
        if (catMap[t.category]) {
          catMap[t.category].completed += 1;
          catMap[t.category].minutes += mins;
        }
      }
      daysGrid.push({
        day,
        dateKey,
        ratio: doneCount / tasks.length,
        completed: doneCount,
        total: tasks.length,
      });
    } else {
      daysGrid.push({ day, dateKey, ratio: 0, completed: 0, total: 0 });
    }
  }

  return {
    monthLabel: `${UZ_MONTHS[month]} ${year}`,
    totalTasks,
    completedTasks,
    completionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    totalMinutes,
    activeDays,
    daysGrid,
    categoryStats: (Object.keys(catMap) as TaskCategory[]).map((category) => ({
      category,
      completed: catMap[category].completed,
      minutes: catMap[category].minutes,
    })),
  };
}
