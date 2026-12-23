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
} from "lucide-react";
import { SegmentOption } from "@/lib/types";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";

interface Props {
  segments: SegmentOption[];
  currentSegment?: string | null;
  onSelect: (segmentId: string) => Promise<void>;
  onClose?: () => void;
}

interface PsychAnswers {
  segment: string;
  energy: string;
  challenge: string;
  selfTime: string;
  support: string;
  goal: string;
}

const STEP_QUESTIONS: {
  key: keyof Omit<PsychAnswers, "segment">;
  eyebrow: string;
  question: string;
  subtitle: string;
  options: { id: string; emoji: string; label: string; desc: string }[];
}[] = [
  {
    key: "energy",
    eyebrow: "2-qadam • Ichki quvvat",
    question: "So‘nggi kunlarda ichki quvvatingizni qanday his qilyapsiz?",
    subtitle: "Psixologik tahlil sizga mos kunlik yuklamani belgilashga yordam beradi.",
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
    subtitle: "Eng yaqin javobni tanlang — ilova aynan shu og‘riqni yengillashtiradi.",
    options: [
      { id: "time", emoji: "⏰", label: "Vaqt yetishmasligi va tartib", desc: "Kun tez o‘tib ketadi, rejalarga ulgurish qiyin" },
      { id: "sleep", emoji: "🌙", label: "Uyqu va doimiy charchoq", desc: "Tiniq dam olish va kuchni tiklash kerak" },
      { id: "parenting", emoji: "🧸", label: "Bola tarbiyasi va injiqliklari", desc: "Tinch muloqot va yoshga mos rivojlantirish muhim" },
      { id: "growth", emoji: "💼", label: "Shaxsiy rivojlanish va daromad", desc: "Uyda turib o‘z yo‘limni va daromadimni topmoqchiman" },
    ],
  },
  {
    key: "selfTime",
    eyebrow: "4-qadam • O‘zingizga vaqt",
    question: "Kuniga faqat o‘zingiz uchun qancha vaqt ajrata olasiz?",
    subtitle: "Xotirjam ona — baxtli oila poydevori. Rostini tanlang.",
    options: [
      { id: "zero", emoji: "🫧", label: "5 daqiqa ham topilmaydi", desc: "Butun kunim oila va bola bilan o‘tadi" },
      { id: "15m", emoji: "☕", label: "15–20 daqiqa", desc: "Faqat bola uxlaganda qisqa dam olaman" },
      { id: "30m", emoji: "📖", label: "30–60 daqiqa", desc: "Kichik odatlar uchun vaqt topa olaman" },
      { id: "1h", emoji: "🌸", label: "1 soatdan ko‘p", desc: "O‘zim va rivojlanishim uchun vaqt ajrataman" },
    ],
  },
  {
    key: "support",
    eyebrow: "5-qadam • Qo‘llab-quvvatlash",
    question: "Kundalik ishlarda sizga kimlar yordam beradi?",
    subtitle: "Bu ma'lumot kunlik vazifalarni sizga mos yengil rejalashtirish uchun zarur.",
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
    subtitle: "Maqsadingizga qarab Haftanoma, OnaAI va Do‘kon sizga moslashadi.",
    options: [
      { id: "calm", emoji: "🧘‍♀️", label: "Xotirjamlik va ichki muvozanat", desc: "Stressni kamaytirish va o‘zimga mehr ko‘rsatish" },
      { id: "child", emoji: "📚", label: "Farzandim bilan sifatli vaqt", desc: "Yoshga mos o‘yin, ertak va rivojlanish tizimi" },
      { id: "income", emoji: "💰", label: "Oilaviy budjet va daromad", desc: "Xarajatlarni nazorat qilish va uyda daromad topish" },
      { id: "smart_shop", emoji: "🛍️", label: "Vaqtni tejovchi ishonchli xaridlar", desc: "Sifatli ona-bola mahsulotlarini tez topish" },
    ],
  },
];

function buildPsychSummary(answers: PsychAnswers) {
  const needsRest = answers.energy === "tired" || answers.energy === "drained" || answers.selfTime === "zero";
  const isSolo = answers.support === "solo";

  if (needsRest) {
    return {
      archetype: "G‘amxo‘r, lekin o‘zini unutayotgan ona",
      empathy: isSolo
        ? "Siz juda ko‘p mas'uliyatni yolg‘iz ko‘tarib yuribsiz. Charchashingiz — zaiflik emas, balki sizga ham g‘amxo‘rlik kerakligining tabiiy belgisi."
        : "Siz oilangiz uchun bor mehringizni beryapsiz. Endi har kuni kamida 10–15 daqiqa faqat o‘zingiz uchun sokin pauza qilish vaqti keldi.",
      recommendations: [
        "Asosiy ekrandagi «Nafas mashqi» ni kuniga 1 marta 1 daqiqa bajaring",
        "Haftanomada kuniga ko‘pi bilan 3–4 ta eng muhim vazifani belgilang",
        "OnaAI yordamchisidan tezkor xarid ro‘yxati va tayyor o‘yin g‘oyalarini oling",
      ],
    };
  }

  if (answers.goal === "income" || answers.challenge === "growth") {
    return {
      archetype: "Rivojlanishga intilayotgan zamonaviy ona",
      empathy:
        "Sizda ham onalik mehrini, ham shaxsiy o‘sishni uyg‘unlashtirish uchun ajoyib ichki energiya bor. To‘g‘ri tizim bilan kuniga 30 daqiqa ham katta natija beradi.",
      recommendations: [
        "OnaAI bo‘limidagi o‘zbek tilida ishlaydigan bepul AI vositalardan boshlang",
        "Haftanoma Timeline orqali har kuni 20 daqiqalik «O‘zim uchun» blokini qo‘ying",
        "Profil bo‘limidagi Oilaviy budjet vositasi bilan oylik jamg‘armani kuzating",
      ],
    };
  }

  return {
    archetype: "Muvozanat va ongli tarbiya yo‘lidagi ona",
    empathy:
      "Siz farzandingiz rivojlanishi va oilaviy totuvlikka ongli yondashyapsiz. Kichik, lekin muntazam kundalik odatlar sizga yanada ko‘proq xotirjamlik beradi.",
    recommendations: [
      "Haftanomadagi aniq vaqt chizig‘i (Timeline) bilan kunlik marosimlarni mustahkamlang",
      "Ona va bola markazidagi mutaxassis tasdiqlagan maqolalarni kuzatib boring",
      "Farzandingiz yoshiga mos Montessori va ta'limiy mahsulotlarni tanlang",
    ],
  };
}

export function OnboardingModal({ segments, currentSegment, onSelect, onClose }: Props) {
  const [step, setStep] = useState<number>(1);
  const [direction, setDirection] = useState<number>(1);
  const [saving, setSaving] = useState(false);

  const [answers, setAnswers] = useState<PsychAnswers>({
    segment: currentSegment || "1-3",
    energy: "steady",
    challenge: "time",
    selfTime: "15m",
    support: "solo",
    goal: "calm",
  });

  const totalSteps = 7;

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
      hapticNotify("success");
      await onSelect(answers.segment);
    } finally {
      setSaving(false);
    }
  };

  const summary = buildPsychSummary(answers);
  const currentPsychStep = step >= 2 && step <= 6 ? STEP_QUESTIONS[step - 2] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#171015]/70 backdrop-blur-md p-3">
      <motion.div
        initial={{ opacity: 0, y: 36, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="w-full max-w-md rounded-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar"
      >
        {/* Top Bar: Back + Progress Counter + Close */}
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

          <span className="text-[11px] font-extrabold text-[var(--app-muted)]">
            {step} / {totalSteps}
          </span>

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

        {/* 7-Step Segmented Animated Progress Bar */}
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
                  1-qadam • Onalik bosqichi
                </span>
                <h2 className="mt-1 text-[21px] font-extrabold tracking-tight leading-tight">
                  Onalik sayohatingiz qaysi bosqichda?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--app-muted)]">
                  7 qisqa savol orqali psixologik profilingiz va shaxsiy kundaligingizni sizga
                  moslab beramiz.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-2">
                  {segments.map((seg) => {
                    const active = answers.segment === seg.id;
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => {
                          hapticSelect();
                          setAnswers((prev) => ({ ...prev, segment: seg.id }));
                        }}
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
                          <div className="text-sm font-extrabold">{seg.label}</div>
                          <div className="text-[11px] text-[var(--app-muted)] truncate">{seg.desc}</div>
                        </div>
                        <div
                          className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                            active
                              ? "border-[var(--app-primary)] bg-[var(--app-primary)]"
                              : "border-[var(--app-border-subtle)]"
                          }`}
                        >
                          {active && <div className="w-2 h-2 rounded-full bg-white" />}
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
                  {currentPsychStep.eyebrow}
                </span>
                <h2 className="mt-1 text-[20px] font-extrabold tracking-tight leading-snug">
                  {currentPsychStep.question}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--app-muted)]">
                  {currentPsychStep.subtitle}
                </p>

                <div className="mt-4 space-y-2.5">
                  {currentPsychStep.options.map((opt) => {
                    const active = answers[currentPsychStep.key] === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          hapticSelect();
                          setAnswers((prev) => ({ ...prev, [currentPsychStep.key]: opt.id }));
                        }}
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
                          className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${
                            active
                              ? "border-[var(--app-primary)] bg-[var(--app-primary)]"
                              : "border-[var(--app-border-subtle)]"
                          }`}
                        >
                          {active && <div className="w-2 h-2 rounded-full bg-white" />}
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
                className="space-y-4"
              >
                <div className="rounded-[26px] blossom-hero specular-rim p-4 text-white space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md">
                    <HeartHandshake className="w-3.5 h-3.5" /> 7-qadam • Shaxsiy psixologik xulosa
                  </div>
                  <h2 className="text-lg font-extrabold leading-snug">{summary.archetype}</h2>
                  <p className="text-xs leading-relaxed text-white/92">{summary.empathy}</p>
                </div>

                <div className="soft-surface rounded-[24px] p-4 space-y-2.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
                    Siz uchun tayyorlangan 3 ta ilk qadam
                  </div>
                  {summary.recommendations.map((rec) => (
                    <div key={rec} className="flex items-start gap-2 text-xs leading-snug">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--app-sage)] mt-0.5" />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Privacy Note */}
        <div className="mt-4 flex items-center gap-2 rounded-2xl soft-surface px-3 py-2 text-[10px] text-[var(--app-muted)]">
          <ShieldCheck className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
          <span>Maxfiylik kafolatlangan: shaxsiy javoblaringiz uchinchi shaxslarga berilmaydi.</span>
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
            {saving ? "Saqlanmoqda..." : "Shaxsiy ilovamni boshlash"} <Sparkles className="w-4 h-4" />
          </button>
        )}
      </motion.div>
    </div>
  );
}
