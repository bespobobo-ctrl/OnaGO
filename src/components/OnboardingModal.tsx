"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  HeartHandshake,
  CheckCircle2,
  X,
  Clock,
  Check,
} from "lucide-react";
import { SegmentOption } from "@/lib/types";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";
import {
  buildPersonalizedDailyTemplate,
  generateMonthlyPlanFromPsych,
  PsychProfileInput,
} from "@/lib/plannerStore";

interface Props {
  segments: SegmentOption[];
  currentSegment?: string | null;
  onSelect: (segmentId: string) => Promise<void>;
  onClose?: () => void;
}

const STEP_QUESTIONS: {
  key: keyof Omit<PsychProfileInput, "segments">;
  eyebrow: string;
  question: string;
  subtitle: string;
  options: { id: string; emoji: string; label: string; desc: string }[];
}[] = [
  {
    key: "energy",
    eyebrow: "2-qadam • Ichki quvvat",
    question: "So‘nggi kunlarda ichki quvvatingizni qanday his qilyapsiz?",
    subtitle: "2 tagacha eng mos holatni tanlashingiz mumkin.",
    options: [
      { id: "high", emoji: "✨", label: "Tetik va ilhomliman", desc: "Yangi reja va mashg‘ulotlarga kuchim yetarli" },
      { id: "steady", emoji: "🌿", label: "Barqaror, lekin dam kerak", desc: "Hamma ishni uddalayapman, biroz nafas rostlash yaxshi bo‘lardi" },
      { id: "tired", emoji: "☁️", label: "Biroz charchaganman", desc: "Kechga borib kuchim tugab qolayotganini sezaman" },
      { id: "drained", emoji: "🤍", label: "Toliqdim, ruhiy tayanch kerak", desc: "O‘zimga mehr va sokin yordam kerak" },
    ],
  },
  {
    key: "challenge",
    eyebrow: "3-qadam • Asosiy qiyinchilik",
    question: "Hozir kundalik hayotda sizni eng ko‘p nima qiynayapti?",
    subtitle: "2 tagacha javob tanlang — OnaAI shularga mos yechim tuzadi.",
    options: [
      { id: "time", emoji: "⏰", label: "Vaqt yetishmasligi va tartib", desc: "Kun tez o‘tib ketadi, rejalarga ulgurish qiyin" },
      { id: "sleep", emoji: "🌙", label: "Uyqu va doimiy charchoq", desc: "Tiniq dam olish va kuchni tiklash kerak" },
      { id: "parenting", emoji: "🧸", label: "Bola tarbiyasi va muloqot", desc: "Tinch muloqot va yoshga mos rivojlantirish muhim" },
      { id: "growth", emoji: "💼", label: "Shaxsiy rivojlanish va daromad", desc: "Uyda turib o‘z yo‘limni va daromadimni topmoqchiman" },
    ],
  },
  {
    key: "selfTime",
    eyebrow: "4-qadam • O‘zingizga vaqt",
    question: "Kuniga faqat o‘zingiz uchun qancha vaqt ajrata olasiz?",
    subtitle: "2 tagacha eng yaqin javobni belgilang.",
    options: [
      { id: "zero", emoji: "🫧", label: "5 daqiqa ham topilmaydi", desc: "Butun kunim oila va farzandlar bilan o‘tadi" },
      { id: "15m", emoji: "☕", label: "15–20 daqiqa", desc: "Faqat bo‘sh lahza topilganda qisqa dam olaman" },
      { id: "30m", emoji: "📖", label: "30–60 daqiqa", desc: "Kichik odatlar uchun vaqt topa olaman" },
      { id: "1h", emoji: "🌸", label: "1 soatdan ko‘p", desc: "O‘zim va rivojlanishim uchun vaqt ajrataman" },
    ],
  },
  {
    key: "support",
    eyebrow: "5-qadam • Qo‘llab-quvvatlash",
    question: "Kundalik ishlarda sizga kimlar yordam beradi?",
    subtitle: "2 tagacha tanlashingiz mumkin.",
    options: [
      { id: "partner", emoji: "🤝", label: "Turmush o‘rtog‘im bilan birga", desc: "Mas'uliyatni birgalikda bo‘lishamiz" },
      { id: "family", emoji: "🏡", label: "Ota-ona va yaqinlarim", desc: "Kerak paytda yaqinlarim qarashadi" },
      { id: "solo", emoji: "🌷", label: "Asosan o‘zim uddalayman", desc: "Ko‘p vazifa mening zimmamda" },
      { id: "need", emoji: "✨", label: "Aqlli yordamchi izlayapman", desc: "Ishlarimni tartibga soladigan tizim kerak" },
    ],
  },
  {
    key: "goal",
    eyebrow: "6-qadam • 30 kunlik maqsad",
    question: "Keyingi 30 kunda hayotingizda eng ko‘p nima o‘zgarishini istaysiz?",
    subtitle: "2 tagacha asosiy maqsad tanlang — OnaAI 30 kunlik kunlik reja yaratadi.",
    options: [
      { id: "calm", emoji: "🧘‍♀️", label: "Xotirjamlik va ichki muvozanat", desc: "Stressni kamaytirish va o‘zimga mehr ko‘rsatish" },
      { id: "child", emoji: "📚", label: "Farzandlarim bilan sifatli vaqt", desc: "Yoshga mos muloqot va rivojlanish tizimi" },
      { id: "income", emoji: "💰", label: "Oilaviy budjet va daromad", desc: "Xarajatlarni nazorat qilish va uyda daromad topish" },
      { id: "smart_shop", emoji: "🛍️", label: "Vaqtni tejovchi ishonchli xaridlar", desc: "Sifatli ona-bola mahsulotlarini tez topish" },
    ],
  },
];

function buildPsychSummary(answers: PsychProfileInput) {
  const needsRest =
    answers.energy.includes("tired") ||
    answers.energy.includes("drained") ||
    answers.selfTime.includes("zero");

  if (answers.segments.includes("adult-child")) {
    return {
      archetype: "Dono va yangi bosqichdagi ona (18+)",
      empathy:
        "Farzandlaringiz voyaga yetgan davrda onalik roli yangi ma'no kasb etadi. Endi ham farzandlar bilan hurmatli yaqinlikni saqlash, ham o‘zingizning orzu-maqsadlaringizga vaqt ajratish eng go‘zal bosqichdir.",
    };
  }

  if (needsRest) {
    return {
      archetype: "G‘amxo‘r, lekin o‘zini unutayotgan ona",
      empathy:
        "Siz juda ko‘p mas'uliyatni yuragingiz bilan ko‘tarib yuribsiz. OnaAI siz uchun ortiqcha yuklamasiz, avvalo o‘zingizni tiklashga qaratilgan 30 kunlik yumshoq reja tuzdi.",
    };
  }

  if (answers.goal.includes("income") || answers.challenge.includes("growth")) {
    return {
      archetype: "Rivojlanishga intilayotgan zamonaviy ona",
      empathy:
        "Sizda ham onalik mehrini, ham shaxsiy o‘sishni uyg‘unlashtirish uchun ajoyib kuch bor. OnaAI har kuni 20 daqiqalik shaxsiy rivojlanish blokini 1 oylik rejangizga kiritdi.",
    };
  }

  return {
    archetype: "Muvozanat va ongli tarbiya yo‘lidagi ona",
    empathy:
      "Siz farzandingiz va oilangizga ongli yondashyapsiz. OnaAI siz tanlagan javoblar asosida 30 kunlik tartibli kundalik vazifalar zanjirini tayyorladi.",
  };
}

export function OnboardingModal({ segments, currentSegment, onSelect, onClose }: Props) {
  const [step, setStep] = useState<number>(1);
  const [direction, setDirection] = useState<number>(1);
  const [previewDayOffset, setPreviewDayOffset] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  const [answers, setAnswers] = useState<PsychProfileInput>({
    segments: [currentSegment || "1-3"],
    energy: ["steady"],
    challenge: ["time"],
    selfTime: ["15m"],
    support: ["solo"],
    goal: ["calm"],
  });

  const totalSteps = 7;

  const toggleMultiOption = (field: keyof PsychProfileInput, optionId: string) => {
    hapticSelect();
    setAnswers((prev) => {
      const current = prev[field];
      if (current.includes(optionId)) {
        if (current.length === 1) return prev; // keep at least 1 selected
        return { ...prev, [field]: current.filter((id) => id !== optionId) };
      }
      if (current.length >= 2) {
        // replace oldest selection so user smoothly switches up to 2
        return { ...prev, [field]: [current[1], optionId] };
      }
      return { ...prev, [field]: [...current, optionId] };
    });
  };

  const goNext = () => {
    hapticImpact("light");
    setDirection(1);
    setStep((s) => Math.min(totalSteps, s + 1));
  };

  const goBack = () => {
    hapticImpact("light");
    setDirection(-1);
    setStep((s) => Math.max(1, s - 1));
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("onalar_psych_profile_v1", JSON.stringify(answers));
      }
      generateMonthlyPlanFromPsych(answers);
      hapticNotify("success");
      await onSelect(answers.segments[0] || "1-3");
    } finally {
      setSaving(false);
    }
  };

  const summary = buildPsychSummary(answers);
  const previewDate = new Date();
  previewDate.setDate(previewDate.getDate() + previewDayOffset);
  const generatedPreview = buildPersonalizedDailyTemplate(answers, previewDayOffset, previewDate);
  const previewWeekTheme =
    previewDayOffset < 7
      ? "1-hafta: Sokin start"
      : previewDayOffset < 14
      ? "2-hafta: Yangi odatlar"
      : previewDayOffset < 21
      ? "3-hafta: Barqaror o‘sish"
      : "4-hafta: Mustahkamlash";
  const currentPsychStep = step >= 2 && step <= 6 ? STEP_QUESTIONS[step - 2] : null;
  const activeFieldCount =
    step === 1
      ? answers.segments.length
      : currentPsychStep
      ? answers[currentPsychStep.key].length
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171015]/70 backdrop-blur-md p-3">
      <motion.div
        initial={{ opacity: 0, y: 36, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="w-full max-w-md rounded-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar"
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          {step > 1 ? (
            <button
              type="button"
              onClick={goBack}
              className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-text)] active:scale-90 transition"
              aria-label="Orqaga"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-full soft-surface px-3 py-1 text-[11px] font-bold text-[var(--app-primary)]">
              <Sparkles className="w-3.5 h-3.5" /> Psixologik sozlash
            </div>
          )}

          <div className="flex items-center gap-2">
            {step < 7 && (
              <span className="rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                {activeFieldCount}/2 tanlandi
              </span>
            )}
            <span className="text-[11px] font-extrabold text-[var(--app-muted)]">
              {step} / {totalSteps}
            </span>
          </div>

          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-muted)]"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-8" />
          )}
        </div>

        {/* 7-Step Progress Bar */}
        <div className="mt-3 grid grid-cols-7 gap-1.5">
          {Array.from({ length: totalSteps }, (_, i) => {
            const active = i + 1 <= step;
            return (
              <div
                key={i}
                className="h-1.5 overflow-hidden rounded-full bg-[var(--app-border-subtle)]"
              >
                <motion.div
                  initial={false}
                  animate={{ width: active ? "100%" : "0%" }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  className="h-full rounded-full bg-[var(--app-primary)]"
                />
              </div>
            );
          })}
        </div>

        {/* Animated Step Content */}
        <div className="mt-4 overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            {step === 1 && (
              <motion.div
                key="step-1"
                custom={direction}
                initial={{ opacity: 0, x: direction * 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -direction * 30 }}
                transition={{ duration: 0.22 }}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--app-primary)]">
                  1-qadam • Onalik bosqichi (2 tagacha tanlang)
                </span>
                <h2 className="mt-1 text-[20px] font-extrabold tracking-tight leading-tight">
                  Onalik sayohatingiz qaysi bosqichda?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--app-muted)]">
                  Bir nechta farzandingiz bo‘lsa, 2 tagacha bosqichni belgilang — OnaAI sizga 1 oylik
                  shaxsiy reja tuzib beradi.
                </p>

                <div className="mt-3.5 grid grid-cols-1 gap-2">
                  {segments.map((seg) => {
                    const active = answers.segments.includes(seg.id);
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => toggleMultiOption("segments", seg.id)}
                        className={`flex items-center gap-3 rounded-[22px] p-3 text-left transition-all border ${
                          active
                            ? "border-[var(--app-primary)] bg-[var(--app-primary)]/15 shadow-sm"
                            : "soft-surface border-[var(--app-border-subtle)]"
                        }`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl card-surface text-xl">
                          {seg.emoji}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-extrabold">{seg.label}</div>
                          <div className="text-[11px] text-[var(--app-muted)] truncate">{seg.desc}</div>
                        </div>
                        <div
                          className={`w-5 h-5 shrink-0 rounded-lg border-2 flex items-center justify-center transition ${
                            active
                              ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                              : "border-[var(--app-border-subtle)]"
                          }`}
                        >
                          {active && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {currentPsychStep && (
              <motion.div
                key={`step-${step}`}
                custom={direction}
                initial={{ opacity: 0, x: direction * 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -direction * 30 }}
                transition={{ duration: 0.22 }}
              >
                <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[var(--app-primary)]">
                  {currentPsychStep.eyebrow} (2 tagacha tanlang)
                </span>
                <h2 className="mt-1 text-[19px] font-extrabold tracking-tight leading-snug">
                  {currentPsychStep.question}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--app-muted)]">
                  {currentPsychStep.subtitle}
                </p>

                <div className="mt-4 space-y-2.5">
                  {currentPsychStep.options.map((opt) => {
                    const active = answers[currentPsychStep.key].includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleMultiOption(currentPsychStep.key, opt.id)}
                        className={`flex w-full items-center gap-3 rounded-[22px] p-3.5 text-left transition-all border ${
                          active
                            ? "border-[var(--app-primary)] bg-[var(--app-primary)]/15 shadow-sm"
                            : "soft-surface border-[var(--app-border-subtle)]"
                        }`}
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl card-surface text-xl">
                          {opt.emoji}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-extrabold">{opt.label}</div>
                          <div className="text-[11px] text-[var(--app-muted)] leading-snug mt-0.5">
                            {opt.desc}
                          </div>
                        </div>
                        <div
                          className={`w-5 h-5 shrink-0 rounded-lg border-2 flex items-center justify-center transition ${
                            active
                              ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                              : "border-[var(--app-border-subtle)]"
                          }`}
                        >
                          {active && <Check className="w-3 h-3 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {step === 7 && (
              <motion.div
                key="step-7"
                custom={direction}
                initial={{ opacity: 0, x: direction * 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -direction * 30 }}
                transition={{ duration: 0.25 }}
                className="space-y-3.5"
              >
                <div className="rounded-[26px] blossom-hero specular-rim p-4 text-white space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                    <HeartHandshake className="w-3.5 h-3.5" /> 7-qadam • OnaAI Psixologik Xulosa
                  </div>
                  <h2 className="text-base font-extrabold leading-snug">{summary.archetype}</h2>
                  <p className="text-xs leading-relaxed text-white/92">{summary.empathy}</p>
                </div>

                {/* Interactive 30-day OnaAI Daily Plan Preview (day-by-day switcher) */}
                <div className="soft-surface rounded-[24px] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
                        OnaAI 30 kunlik reja • {previewDayOffset + 1}-kun
                      </span>
                      <div className="text-[10px] text-[var(--app-muted)]">{previewWeekTheme}</div>
                    </div>
                    <span className="rounded-full card-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-sage)]">
                      Har kuni har xil
                    </span>
                  </div>

                  {/* Day pills 1..30 */}
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {Array.from({ length: 30 }, (_, idx) => {
                      const active = previewDayOffset === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setPreviewDayOffset(idx);
                          }}
                          className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-extrabold transition ${
                            active
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                              : "card-surface text-[var(--app-muted)]"
                          }`}
                        >
                          {idx === 0 ? "1-kun (Bugun)" : `${idx + 1}-kun`}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5">
                    {generatedPreview.map((t, idx) => (
                      <div key={`${previewDayOffset}-${idx}`} className="flex items-start gap-2 text-xs leading-snug">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--app-primary)] mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <div className="font-bold">{t.title}</div>
                          <div className="text-[10px] text-[var(--app-muted)] inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {t.plannedTime} • {t.durationMin} daq •{" "}
                            {t.category}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Privacy Note */}
        <div className="mt-4 flex items-center gap-2 rounded-2xl soft-surface px-3 py-2 text-[10px] text-[var(--app-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
          <span>Maxfiylik kafolatlangan. Barcha vazifalarni Haftanomada tahrirlashingiz mumkin.</span>
        </div>

        {/* Footer CTA */}
        {step < totalSteps ? (
          <button
            type="button"
            onClick={goNext}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full ink-button py-3.5 text-sm font-extrabold active:scale-[0.98] transition"
          >
            Keyingi qadam <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={handleFinish}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--app-primary)] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/30 active:scale-[0.98] transition disabled:opacity-60"
          >
            {saving ? "30 kunlik reja yaratilmoqda..." : "1 oylik rejani faollashtirish"}{" "}
            <Sparkles className="w-4 h-4" />
          </button>
        )}
      </motion.div>
    </div>
  );
}
