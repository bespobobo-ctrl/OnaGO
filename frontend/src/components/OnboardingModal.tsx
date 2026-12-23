"use client";

import { useState } from "react";
import { Sparkles, ShieldCheck } from "lucide-react";
import { SegmentOption } from "@/lib/types";
import { hapticSelect } from "@/lib/telegram";

interface Props {
  segments: SegmentOption[];
  currentSegment?: string | null;
  onSelect: (segmentId: string) => Promise<void>;
  onClose?: () => void;
}

export function OnboardingModal({ segments, currentSegment, onSelect, onClose }: Props) {
  const [selected, setSelected] = useState<string>(currentSegment || "1-3");
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await onSelect(selected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-3">
      <div className="w-full max-w-md rounded-3xl card-surface p-5 shadow-2xl animate-in fade-in slide-in-from-bottom-6 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/10 px-3 py-1 text-xs font-semibold text-[var(--app-primary)]">
            <Sparkles className="w-3.5 h-3.5" /> Shaxsiy tajriba
          </div>
          {onClose && (
            <button onClick={onClose} className="text-xs font-medium text-[var(--app-muted)]">
              Yopish
            </button>
          )}
        </div>

        <h2 className="text-xl font-extrabold tracking-tight">Sizga qaysi bo‘lim eng mos?</h2>
        <p className="mt-1 text-xs leading-relaxed text-[var(--app-muted)]">
          Farzandingiz yoshi yoki qiziqishingizni tanlang — ilova mos mahsulot va maslahatlarni
          saralab ko‘rsatadi.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2.5">
          {segments.map((seg) => {
            const active = selected === seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  hapticSelect();
                  setSelected(seg.id);
                }}
                className={`flex items-center gap-3 rounded-2xl p-3.5 text-left transition-all border ${
                  active
                    ? "border-[var(--app-primary)] bg-rose-500/10 shadow-sm"
                    : "border-[var(--app-border)] hover:border-rose-300"
                }`}
              >
                <span className="text-2xl leading-none">{seg.emoji}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold">{seg.label}</div>
                  <div className="text-xs text-[var(--app-muted)] truncate">{seg.desc}</div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    active ? "border-[var(--app-primary)] bg-[var(--app-primary)]" : "border-[var(--app-border)]"
                  }`}
                >
                  {active && <div className="w-2 h-2 rounded-full bg-white" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl soft-surface px-3 py-2 text-[11px] text-[var(--app-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
          <span>Maxfiylik himoyalangan: bolaning ismi yoki tug‘ilgan sanasi talab qilinmaydi.</span>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleConfirm}
          className="mt-4 w-full rounded-2xl bg-[var(--app-primary)] py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 active:scale-[0.98] transition disabled:opacity-60"
        >
          {saving ? "Saqlanmoqda..." : "Davom etish"}
        </button>
      </div>
    </div>
  );
}
