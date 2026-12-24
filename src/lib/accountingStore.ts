import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { getFirebaseDb } from "./firebase";

export type ExpenseCategory =
  | "ads"
  | "packaging"
  | "logistics"
  | "salary_rent"
  | "other";

export interface AccountingExpense {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount_uzs: number;
  date_iso: string;
  created_at: string;
}

export interface AccountingSettings {
  taxRate: 0 | 4 | 12 | 15;
  defaultCostRatio: number; // e.g. 60 means 60% of selling price when exact tannarx is not entered
}

export const EXPENSE_CATEGORIES: { id: ExpenseCategory; label: string; emoji: string }[] = [
  { id: "ads", label: "Reklama / Target", emoji: "📣" },
  { id: "packaging", label: "Qadoqlash", emoji: "📦" },
  { id: "logistics", label: "Kuryer / Logistika", emoji: "🚚" },
  { id: "salary_rent", label: "Ijara / Xodim", emoji: "🏢" },
  { id: "other", label: "Boshqa xarajat", emoji: "🧾" },
];

export const TAX_REGIMES: { rate: 0 | 4 | 12 | 15; label: string; desc: string }[] = [
  { rate: 0, label: "0%", desc: "Ichki hisob" },
  { rate: 4, label: "4%", desc: "Aylanma (YATT)" },
  { rate: 12, label: "12%", desc: "QQS (NDS)" },
  { rate: 15, label: "15%", desc: "Foyda solig‘i" },
];

const EXPENSES_KEY = "onago_accounting_expenses_v1";
const SETTINGS_KEY = "onago_accounting_settings_v1";

const DEFAULT_SETTINGS: AccountingSettings = {
  taxRate: 4,
  defaultCostRatio: 60,
};

export function loadLocalAccountingSettings(): AccountingSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
    if (raw && typeof raw.taxRate === "number" && typeof raw.defaultCostRatio === "number") {
      return {
        taxRate: ([0, 4, 12, 15].includes(raw.taxRate) ? raw.taxRate : 4) as 0 | 4 | 12 | 15,
        defaultCostRatio: Math.min(90, Math.max(20, raw.defaultCostRatio)),
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

export async function fetchAccountingSettings(): Promise<AccountingSettings> {
  const local = loadLocalAccountingSettings();
  const db = getFirebaseDb();
  if (!db) return local;
  try {
    const snap = await getDoc(doc(db, "settings", "accounting"));
    if (snap.exists()) {
      const d = snap.data();
      const merged: AccountingSettings = {
        taxRate: ([0, 4, 12, 15].includes(d.taxRate) ? d.taxRate : local.taxRate) as
          | 0
          | 4
          | 12
          | 15,
        defaultCostRatio:
          typeof d.defaultCostRatio === "number"
            ? Math.min(90, Math.max(20, d.defaultCostRatio))
            : local.defaultCostRatio,
      };
      if (typeof window !== "undefined") {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      }
      return merged;
    }
  } catch {
    // ignore
  }
  return local;
}

export async function saveAccountingSettings(next: AccountingSettings): Promise<AccountingSettings> {
  if (typeof window !== "undefined") {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  }
  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(
        doc(db, "settings", "accounting"),
        { ...next, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    } catch {
      // ignore offline
    }
  }
  return next;
}

export function loadLocalExpenses(): AccountingExpense[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(EXPENSES_KEY) || "[]");
    if (Array.isArray(raw)) return raw;
  } catch {
    // ignore
  }
  return [];
}

export async function fetchAccountingExpenses(): Promise<AccountingExpense[]> {
  const local = loadLocalExpenses();
  const db = getFirebaseDb();
  if (!db) return local;
  try {
    const snap = await getDocs(collection(db, "accounting_expenses"));
    const list = snap.docs
      .map((d) => d.data() as AccountingExpense)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (typeof window !== "undefined") {
      localStorage.setItem(EXPENSES_KEY, JSON.stringify(list));
    }
    return list;
  } catch {
    return local;
  }
}

export async function addAccountingExpense(
  payload: Omit<AccountingExpense, "id" | "created_at">
): Promise<AccountingExpense> {
  const entry: AccountingExpense = {
    ...payload,
    id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    created_at: new Date().toISOString(),
  };

  const prev = loadLocalExpenses();
  const next = [entry, ...prev];
  if (typeof window !== "undefined") {
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(next));
  }

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "accounting_expenses", entry.id), entry);
    } catch {
      // ignore offline
    }
  }
  return entry;
}

export async function removeAccountingExpense(id: string): Promise<void> {
  const prev = loadLocalExpenses().filter((e) => e.id !== id);
  if (typeof window !== "undefined") {
    localStorage.setItem(EXPENSES_KEY, JSON.stringify(prev));
  }
  const db = getFirebaseDb();
  if (db) {
    try {
      await deleteDoc(doc(db, "accounting_expenses", id));
    } catch {
      // ignore offline
    }
  }
}

export function downloadAccountingCsv(data: {
  periodLabel: string;
  taxRate: number;
  grossRevenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  totalExpenses: number;
  taxAmount: number;
  netProfit: number;
  netMarginPct: number;
  inventoryCostValue: number;
  inventoryRetailValue: number;
  inventoryPotentialProfit: number;
  skuRows: {
    title: string;
    category: string;
    price: number;
    cost: number;
    isExactCost: boolean;
    unitProfit: number;
    marginPct: number;
    soldQty: number;
    soldRevenue: number;
    soldProfit: number;
    stock: number;
    stockCapital: number;
  }[];
  expenses: AccountingExpense[];
}): void {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines: string[] = [];

  lines.push(esc("ONAGO DO'KONI — BUXGALTERIYA VA FOYDA HISOBOTI"));
  lines.push(`${esc("Davr:")},${esc(data.periodLabel)}`);
  lines.push(`${esc("Sana:")},${esc(new Date().toISOString().slice(0, 16).replace("T", " "))}`);
  lines.push("");

  lines.push(`${esc("1. FOYDA VA ZARAR (P&L)")},${esc("Summa (so'm)")}`);
  lines.push(`${esc("Yalpi tushum (Savdo)")},${data.grossRevenue}`);
  lines.push(`${esc("Sotilgan tovarlar tannarxi (COGS)")},${data.cogs}`);
  lines.push(`${esc("Yalpi foyda")},${data.grossProfit}`);
  lines.push(`${esc("Yalpi marja (%)")},${data.grossMarginPct}%`);
  lines.push(`${esc("Operatsion xarajatlar (OPEX)")},${data.totalExpenses}`);
  lines.push(`${esc(`Soliq (${data.taxRate}%)`)},${data.taxAmount}`);
  lines.push(`${esc("SOF FOYDA (Net Profit)")},${data.netProfit}`);
  lines.push(`${esc("Sof rentabellik (%)")},${data.netMarginPct}%`);
  lines.push("");

  lines.push(`${esc("2. OMBOR BALANSI VA KAPITAL")},${esc("Summa (so'm)")}`);
  lines.push(`${esc("Ombordagi kapital (Tannarxda)")},${data.inventoryCostValue}`);
  lines.push(`${esc("Chakana sotuv qiymati")},${data.inventoryRetailValue}`);
  lines.push(`${esc("Kutilayotgan yalpi foyda")},${data.inventoryPotentialProfit}`);
  lines.push("");

  lines.push(
    [
      "Tovar nomi",
      "Bo'lim",
      "Sotuv narxi",
      "Tannarx",
      "Tannarx turi",
      "1 dona foyda",
      "Marja %",
      "Sotilgan (dona)",
      "Tushum",
      "Yalpi foyda",
      "Ombor qoldig'i",
      "Ombor kapitali",
    ]
      .map(esc)
      .join(",")
  );
  for (const r of data.skuRows) {
    lines.push(
      [
        esc(r.title),
        esc(r.category),
        r.price,
        r.cost,
        esc(r.isExactCost ? "Aniq" : "Taxminiy"),
        r.unitProfit,
        `${r.marginPct}%`,
        r.soldQty,
        r.soldRevenue,
        r.soldProfit,
        r.stock,
        r.stockCapital,
      ].join(",")
    );
  }

  if (data.expenses.length > 0) {
    lines.push("");
    lines.push([esc("Xarajat sanasi"), esc("Turi"), esc("Izoh"), esc("Summa (so'm)")].join(","));
    for (const e of data.expenses) {
      const catLabel = EXPENSE_CATEGORIES.find((c) => c.id === e.category)?.label || e.category;
      lines.push([esc(e.date_iso), esc(catLabel), esc(e.title), e.amount_uzs].join(","));
    }
  }

  // UTF-8 BOM so Microsoft Excel renders Uzbek characters cleanly
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `onago-buxgalteriya-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
