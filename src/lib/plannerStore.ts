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

export function buildPersonalizedDailyTemplate(
  answers: PsychProfileInput,
  dayOffset: number = 0,
  targetDate: Date = new Date()
): Omit<PlannerTask, "id" | "status">[] {
  const segs = answers.segments;
  const goals = answers.goal;
  const challenges = answers.challenge;
  const energy = answers.energy;
  const dow = targetDate.getDay(); // 0=Ya, 6=Sh
  const isWeekend = dow === 0 || dow === 6;

  // 1. Morning Wellness Pool (rotates every day)
  const calmMorningPool = [
    { title: "1 daqiqalik tinch nafas mashqi va iliq suv", time: "08:30", dur: 10 },
    { title: "Deraza ochib toza havoda 5 daqiqa cho‘zilish", time: "08:30", dur: 10 },
    { title: "Shoshilmasdan issiq choy va bugungi 1 ta asosiy niyat", time: "08:45", dur: 10 },
    { title: "Yelka va bo‘yin uchun 5 daqiqalik yengil mashq", time: "08:30", dur: 10 },
    { title: "Ertalabki shukronalik: bugungi 3 ta yaxshi narsa", time: "08:30", dur: 10 },
    { title: "Vitaminlar, iliq suv va telefonsiz ilk 15 daqiqa", time: "08:20", dur: 15 },
    { title: "Sevimli sokin musiqa ostida nonushta tayyorlash", time: "08:45", dur: 15 },
  ];

  const activeMorningPool = [
    { title: "Ertalabki suv, 10 daqiqa yengil badantarbiya", time: "08:00", dur: 15 },
    { title: "Kunlik 3 ta eng muhim vazifani belgilash", time: "08:30", dur: 10 },
    { title: "Toza havoda 15 daqiqa tetiklantiruvchi yurish", time: "08:30", dur: 15 },
    { title: "Sog‘lom nonushta va kunlik energiya rejasi", time: "08:15", dur: 15 },
    { title: "Yuz parvarishi va o‘ziga mehrli 10 daqiqa", time: "08:30", dur: 10 },
    { title: "Haftalik kichik maqsadni ko‘rib chiqish", time: "08:30", dur: 10 },
    { title: "Dam olish kuni — shoshilmasdan oilaviy nonushta", time: "09:30", dur: 25 },
  ];

  const morningPool =
    energy.includes("tired") || energy.includes("drained") || challenges.includes("sleep")
      ? calmMorningPool
      : activeMorningPool;
  const mPick = morningPool[dayOffset % morningPool.length];

  // 2. Child / Motherhood Stage Pool (tailored to selected stage, incl. 18+)
  let familyPool: { title: string; cat: TaskCategory; time: string; dur: number }[] = [
    { title: "Farzand bilan 15 daqiqa rasmli kitob o‘qish", cat: "Farzand", time: "11:30", dur: 15 },
    { title: "Ranglar va shakllar bo‘yicha Montessori o‘yini", cat: "Farzand", time: "11:00", dur: 15 },
    { title: "Birgalikda rasm chizish yoki plastilin mashg‘uloti", cat: "Farzand", time: "11:30", dur: 20 },
    { title: "OnaAI yordamida shaxsiy qisqa ertak to‘qish", cat: "Farzand", time: "12:00", dur: 15 },
    { title: "Bola bilan quchoqlashib 10 daqiqa samimiy suhbat", cat: "Farzand", time: "11:30", dur: 10 },
    { title: "Musiqa qo‘yib birgalikda harakatli o‘yin o‘ynash", cat: "Farzand", time: "11:00", dur: 15 },
    { title: "Oilaviy bog‘da yoki hovlida birga sayr qilish", cat: "Farzand", time: "11:30", dur: 30 },
  ];

  if (segs.includes("adult-child")) {
    familyPool = [
      { title: "Katta farzandlar bilan mehrli suhbat va hol-ahvol so‘rash", cat: "Farzand", time: "18:00", dur: 15 },
      { title: "Oilaviy dasturxon atrofida telefonsiz kechki suhbat", cat: "Farzand", time: "19:30", dur: 25 },
      { title: "Farzandning yangi g‘oya yoki rejasini tinglab qo‘llash", cat: "Farzand", time: "18:30", dur: 15 },
      { title: "Sevimli oilaviy taomni birgalikda pishirish", cat: "Uy-ro'zg'or", time: "17:30", dur: 30 },
      { title: "Yaqinlar yoki farzandlarga iliq ovozli xabar yuborish", cat: "Farzand", time: "12:00", dur: 10 },
      { title: "Oilaviy foto-albom va shirin xotiralarni eslash", cat: "Farzand", time: "19:00", dur: 20 },
      { title: "Dam olish kuni — yaqinlar bilan choy ustida uchrashuv", cat: "Farzand", time: "16:00", dur: 40 },
    ];
  } else if (segs.includes("pregnant")) {
    familyPool = [
      { title: "20 daqiqa sokin sayr va toza havo nafas mashqi", cat: "Salomatlik", time: "11:00", dur: 20 },
      { title: "Bo‘lajak chaqaloq bilan mehrli suhbat va sokin musiqa", cat: "Farzand", time: "12:00", dur: 15 },
      { title: "Bel va oyoqlar uchun yengil dam olish holati", cat: "Salomatlik", time: "15:00", dur: 15 },
      { title: "Tug‘ruqxona sumkasi ro‘yxatini ko‘rib chiqish", cat: "Uy-ro'zg'or", time: "13:00", dur: 15 },
      { title: "Homiladorlik bo‘yicha 1 ta mutaxassis maqolasini o‘qish", cat: "Salomatlik", time: "11:30", dur: 10 },
      { title: "Foydali meva-sabzavotli tushlik tayyorlash", cat: "Salomatlik", time: "13:00", dur: 20 },
      { title: "Turmush o‘rtoq bilan kechki sokin sayr", cat: "Farzand", time: "18:30", dur: 25 },
    ];
  } else if (segs.includes("0-1")) {
    familyPool = [
      { title: "Chaqaloq bilan ko‘z-ko‘zga qarab mehrli gaplashish", cat: "Farzand", time: "10:30", dur: 10 },
      { title: "Qorincha ustida yotqizish (tummy time) va massaj", cat: "Farzand", time: "11:00", dur: 10 },
      { title: "Kolyaskada 25 daqiqa toza havoda sayr qilish", cat: "Salomatlik", time: "16:00", dur: 25 },
      { title: "Kechki iliq cho‘milish va tinch uyqu marosimi", cat: "Farzand", time: "20:00", dur: 20 },
      { title: "Rangli kontrast kartochkalar bilan 10 daq mashg‘ulot", cat: "Farzand", time: "11:30", dur: 10 },
      { title: "Bola uxlagan paytda ona ham 20 daqiqa mizg‘ib olishi", cat: "O'zim uchun", time: "14:00", dur: 20 },
      { title: "Chaqaloqning haftalik o‘zgarishlarini qayd etish", cat: "Farzand", time: "17:00", dur: 10 },
    ];
  } else if (segs.includes("school")) {
    familyPool = [
      { title: "Maktab kuni haqida 3 ta ijobiy savol bilan suhbat", cat: "Farzand", time: "15:30", dur: 15 },
      { title: "Uy vazifasini bosimsiz, qo‘llab-quvvatlab tekshirish", cat: "Farzand", time: "16:30", dur: 20 },
      { title: "Birgalikda 15 daqiqa badiiy kitob o‘qish", cat: "Farzand", time: "19:30", dur: 15 },
      { title: "Mantiqiy jumboq yoki shaxmat/stol o‘yini o‘ynash", cat: "Farzand", time: "18:00", dur: 20 },
      { title: "Farzand bilan ertangi maktab kiyimi va sumkasini tayyorlash", cat: "Uy-ro'zg'or", time: "20:00", dur: 10 },
      { title: "OnaAI bilan qiziqarli fan mavzusini birga o‘rganish", cat: "Farzand", time: "17:00", dur: 15 },
      { title: "Dam olish kuni — oilaviy sayr yoki qiziqarli ijod", cat: "Farzand", time: "14:00", dur: 35 },
    ];
  }

  const fPick = familyPool[(dayOffset + (isWeekend ? 6 : 0)) % familyPool.length];

  // 3. Growth / Home / Budget Pool (varies across 30 days)
  const growthPool: { title: string; cat: TaskCategory; time: string; dur: number }[] =
    goals.includes("income") || challenges.includes("growth") || segs.includes("homemaker")
      ? [
          { title: "Canva AI da 1 ta zamonaviy post dizaynini sinab ko‘rish", cat: "O'zim uchun", time: "14:00", dur: 20 },
          { title: "OnaAI yordamida uyda daromad g‘oyasini rejalashtirish", cat: "O'zim uchun", time: "14:30", dur: 15 },
          { title: "Oilaviy budjetga bugungi kirim-chiqimlarni kiritish", cat: "Uy-ro'zg'or", time: "15:00", dur: 10 },
          { title: "CapCut AI orqali qisqa video montajini o‘rganish", cat: "O'zim uchun", time: "14:00", dur: 20 },
          { title: "O‘zbekcha kopirayting: 1 ta chiroyli matn yozib ko‘rish", cat: "O'zim uchun", time: "14:30", dur: 15 },
          { title: "Haftalik oilaviy xaridlar va tejash rejasini tuzish", cat: "Uy-ro'zg'or", time: "14:00", dur: 15 },
          { title: "O‘tgan hafta o‘rgangan ko‘nikmani mustahkamlash", cat: "O'zim uchun", time: "15:00", dur: 20 },
        ]
      : [
          { title: "10 daqiqalik tezkor tartiblash (faqat 1 ta zona)", cat: "Uy-ro'zg'or", time: "14:00", dur: 10 },
          { title: "Oilaviy budjetga bugungi xarajatlarni qayd etish", cat: "Uy-ro'zg'or", time: "14:30", dur: 10 },
          { title: "Haftalik foydali taomnoma g‘oyasini yozib qo‘yish", cat: "Uy-ro'zg'or", time: "14:00", dur: 15 },
          { title: "Toza havoda 20 daqiqa tez yurish", cat: "Salomatlik", time: "16:30", dur: 20 },
          { title: "Ona va bola markazidan 1 ta foydali maqola o‘qish", cat: "O'zim uchun", time: "14:30", dur: 10 },
          { title: "Keraksiz 5 ta narsani ajratib, uyga yengillik kiritish", cat: "Uy-ro'zg'or", time: "14:00", dur: 15 },
          { title: "Kelasi hafta uchun yengil xaridlar ro‘yxatini tuzish", cat: "Uy-ro'zg'or", time: "15:00", dur: 15 },
        ];
  const gPick = growthPool[(dayOffset * 2 + 1) % growthPool.length];

  // 4. Evening Self-Care & Emotional Recharge Pool
  const eveningPool = [
    { title: "Telefonsiz 15 daqiqa iliq choy va sokin dam olish", time: "21:00", dur: 15 },
    { title: "Bugungi 3 ta kichik yutuq uchun o‘zingizni maqtash", time: "21:15", dur: 10 },
    { title: "Yuz va qo‘l parvarishi — kechki go‘zallik marosimi", time: "21:30", dur: 15 },
    { title: "Sevimli kitobdan 10 sahifa sokin mutolaa", time: "21:00", dur: 15 },
    { title: "2 daqiqa chuqur nafas mashqi va tiniq uyquga tayyorgarlik", time: "21:45", dur: 10 },
    { title: "Ertangi kiyim va eng muhim 1 ta ishni tayyorlab qo‘yish", time: "21:00", dur: 10 },
    { title: "Sokin audio-kitob yoki podkast tinglab dam olish", time: "21:15", dur: 20 },
  ];
  const ePick = eveningPool[(dayOffset + 3) % eveningPool.length];

  const dayItems: Omit<PlannerTask, "id" | "status">[] = [
    { title: mPick.title, category: "Salomatlik", plannedTime: mPick.time, durationMin: mPick.dur },
    { title: fPick.title, category: fPick.cat, plannedTime: fPick.time, durationMin: fPick.dur },
    { title: gPick.title, category: gPick.cat, plannedTime: gPick.time, durationMin: gPick.dur },
    { title: ePick.title, category: "O'zim uchun", plannedTime: ePick.time, durationMin: ePick.dur },
  ];
  return dayItems.sort((a, b) => a.plannedTime.localeCompare(b.plannedTime));
}

export function generateMonthlyPlanFromPsych(answers: PsychProfileInput): PlannerDatabase {
  const db = loadPlannerDb();
  const today = new Date();

  // Populate 30 days forward with unique varied daily tasks per day & day-of-week
  for (let offset = 0; offset < 30; offset++) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    const key = toDateKey(d);
    const existing = db[key] || [];
    const alreadyDone = existing.filter((t) => t.status === "completed");
    const dayTemplate = buildPersonalizedDailyTemplate(answers, offset, d);

    const generated: PlannerTask[] = dayTemplate.map((tpl, idx) => ({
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
