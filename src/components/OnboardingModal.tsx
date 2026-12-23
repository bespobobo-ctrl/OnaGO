"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1f161a]/45 backdrop-blur-md p-3">
      <motion.div
        initial={{ opacity: 0, y: 36, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="w-full max-w-md rounded-[34px] glass-strong p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-3">
          <div className="inline-flex items-center gap-1.5 rounded-full soft-surface px-3 py-1 text-[11px] font-bold text-[var(--app-primary)]">
            <Sparkles className="w-3.5 h-3.5" /> Shaxsiy tajriba
          </div>
          {onClose && (
            <button onClick={onClose} className="text-xs font-semibold text-[var(--app-muted)]">
              Yopish
            </button>
          )}
        </div>

        <h2 className="text-[22px] font-extrabold tracking-tight leading-tight">
          Onalik sayohatingiz qaysi bosqichda?
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--app-muted)]">
          Mos bo‘limni tanlang — ilova aynan sizga kerakli mahsulotlar va kundalik maslahatlarni
          tayyorlab beradi.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-2">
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
                className={`flex items-center gap-3 rounded-[22px] p-3.5 text-left transition-all border ${
                  active
                    ? "border-[var(--app-primary)] bg-[var(--app-primary)]/12 shadow-sm"
                    : "border-[var(--app-border)] bg-white/55 hover:bg-white/80"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl soft-surface text-xl">
                  {seg.emoji}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-extrabold">{seg.label}</div>
                  <div className="text-[11px] text-[var(--app-muted)] truncate">{seg.desc}</div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                    active ? "border-[var(--app-ink)] bg-[var(--app-ink)]" : "border-[var(--app-border-subtle)]"
                  }`}
                >
                  {active && <div className="w-2 h-2 rounded-full bg-white" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-2xl soft-surface px-3.5 py-2.5 text-[11px] text-[var(--app-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
          <span>Maxfiylik himoyalangan: bolaning ismi yoki tug‘ilgan sanasi talab qilinmaydi.</span>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleConfirm}
          className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full ink-button py-3.5 text-sm font-extrabold active:scale-[0.98] transition disabled:opacity-60"
        >
          {saving ? "Saqlanmoqda..." : "Davom etish"} <ArrowRight className="w-4 h-4" />
        </button>
      </motion.div>
    </div>
  );
}
