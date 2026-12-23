"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowRight,
  ArrowLeft,
  Send,
  ShieldAlert,
  Sparkles,
  RotateCcw,
  Check,
  Salad,
  Brain,
  Stethoscope,
} from "lucide-react";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";

export type SpecialistRole = "dietolog" | "psixolog" | "muolaja";

interface QuestionItem {
  key: string;
  question: string;
  options: string[];
}

interface SpecialistConfig {
  role: SpecialistRole;
  title: string;
  subtitle: string;
  icon: typeof Salad;
  safetyNote: string;
  quickPrompts: string[];
  questions: QuestionItem[];
}

const SPECIALISTS: Record<SpecialistRole, SpecialistConfig> = {
  dietolog: {
    role: "dietolog",
    title: "AI Dietolog",
    subtitle: "Anketangizga qat'iy mos sog‘lom ovqatlanish",
    icon: Salad,
    safetyNote:
      "Dietolog faqat to‘ldirgan anketangiz va allergiya/cheklovlaringiz asosida tavsiya beradi.",
    quickPrompts: [
      "Anketamga mos 1 kunlik menyu tuzib ber",
      "Kechqurun och qolmaslik uchun nima yeyish mumkin?",
      "Shirinlik o‘rniga foydali muqobil tavsiya qil",
    ],
    questions: [
      {
        key: "goal",
        question: "Ovqatlanish bo‘yicha asosiy maqsadingiz nima?",
        options: [
          "Sog‘lom vazn yo‘qotish",
          "Emizikli ona uchun muvozanatli taomnoma",
          "Homiladorlikda to‘g‘ri ovqatlanish",
          "Energiya va immunitetni oshirish",
        ],
      },
      {
        key: "allergy",
        question: "Allergiya yoki ovqatlanish cheklovlaringiz bormi?",
        options: [
          "Cheklov yo‘q",
          "Sut / laktoza cheklovi",
          "Glyuten / un mahsulotlari cheklovi",
          "Shirinlik va qand nazorati",
        ],
      },
      {
        key: "habit",
        question: "Hozir kuniga qanday ovqatlanasiz?",
        options: [
          "Tartibsiz 1–2 marta",
          "Kuniga 3 marta asosiy",
          "Kechki ovqatni kech yeyman",
          "Tez-tez shirinlik / tamaddi qilaman",
        ],
      },
      {
        key: "water",
        question: "Kuniga o‘rtacha qancha toza suv ichasiz?",
        options: ["1 litrdan kam", "1–1.5 litr", "2 litr va undan ko‘p"],
      },
    ],
  },
  psixolog: {
    role: "psixolog",
    title: "AI Psixolog",
    subtitle: "Hissiy holatingizga mos samimiy ruhiy tayanch",
    icon: Brain,
    safetyNote:
      "Barcha javoblar maxfiy. Og‘ir ruhiy inqiroz holatlarida jonli mutaxassis psixologga murojaat qiling.",
    quickPrompts: [
      "Hozir tez tinchlanish uchun mashq ber",
      "Bolam injiqlik qilganda jahlimni qanday bosay?",
      "O‘zimga bo‘lgan aybdorlik hissini qanday yengay?",
    ],
    questions: [
      {
        key: "emotion",
        question: "Hozir ichki holatingizni qaysi tuyg‘u ko‘proq tasvirlaydi?",
        options: [
          "Xavotir va doimiy stress",
          "Hissiy charchoq (toliqish)",
          "O‘zimga nisbatan aybdorlik hissi",
          "Oila yoki bola bilan tushunmovchilik",
        ],
      },
      {
        key: "duration",
        question: "Bu holat qanchadan beri sizni bezovta qilyapti?",
        options: [
          "So‘nggi bir necha kun",
          "2–3 haftadan beri",
          "Bir necha oydan beri",
          "Vaqti-vaqti bilan takrorlanadi",
        ],
      },
      {
        key: "reaction",
        question: "Stress paytida odatda qanday reaksiya bildirasiz?",
        options: [
          "Hammasi ichimda qolib ketadi",
          "Tez asabiylashib ketaman",
          "Yig‘lab yengillashaman",
          "Hech narsa qilgim kelmay qoladi",
        ],
      },
      {
        key: "need",
        question: "Hozir sizga qaysi yo‘nalishda yordam eng zarur?",
        options: [
          "Tezkor tinchlanish texnikalari",
          "Bola bilan sokin muloqot",
          "Shaxsiy chegara qo‘yish",
          "O‘zini qadrlash va ishonch",
        ],
      },
    ],
  },
  muolaja: {
    role: "muolaja",
    title: "AI Muolaja",
    subtitle: "Bezovtalik va xavfsiz uy parvarishi bo‘yicha maslahat",
    icon: Stethoscope,
    safetyNote:
      "Muhim: AI tibbiy tashxis qo‘ymaydi va dori belgilamaydi. Kuchli og‘riq yoki isitmada darhol shifokorga (103) murojaat qiling.",
    quickPrompts: [
      "Uy sharoitida qanday xavfsiz yengillashtirish mumkin?",
      "Qaysi holatda darhol shifokorga borishim kerak?",
      "Shifokor ko‘rigiga qanday tayyorlanib boray?",
    ],
    questions: [
      {
        key: "symptom",
        question: "Hozir qanday bezovtalik yoki asorat qiynayapti?",
        options: [
          "Bel, yelka yoki bo‘yin og‘rig‘i",
          "Uyqusizlik va tez-tez bosh og‘rig‘i",
          "Doimiy holsizlik va charchoq",
          "Teri quruqligi yoki soch to‘kilishi",
          "Mavsumiy shamollash va zaiflik",
        ],
      },
      {
        key: "who",
        question: "Kim uchun maslahat so‘rayapsiz?",
        options: [
          "O‘zim uchun",
          "Homiladorlik davri",
          "Emizikli ona",
          "Farzandim uchun",
        ],
      },
      {
        key: "severity",
        question: "Bezovtalik darajasi qanday?",
        options: [
          "Yengil noqulaylik",
          "O‘rtacha — kundalik ishlarga xalaqit beradi",
          "Kuchli yoki uzoq davom etmoqda",
        ],
      },
      {
        key: "doctor",
        question: "Bu masala bo‘yicha shifokor ko‘rigidan o‘tganmisiz?",
        options: [
          "Yo‘q, hali o‘tmadim",
          "Ha, yaqinda ko‘rikdan o‘tdim",
          "Tahlil natijalarim bor",
        ],
      },
    ],
  },
};

interface ChatMsg {
  id: number;
  sender: "user" | "ai";
  text: string;
}

interface SavedSession {
  completed: boolean;
  answers: Record<string, string>;
  messages: ChatMsg[];
}

interface Props {
  role: SpecialistRole;
  onClose: () => void;
}

export function SpecialistHub({ role, onClose }: Props) {
  const cfg = SPECIALISTS[role];
  const Icon = cfg.icon;
  const storageKey = `onalar_specialist_${role}_v1`;

  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as SavedSession;
        if (parsed.completed) {
          setCompleted(true);
          setAnswers(parsed.answers || {});
          setMessages(parsed.messages || []);
          return;
        }
      } catch {
        // ignore
      }
    }
    setCompleted(false);
    setStepIndex(0);
    setAnswers({});
    setMessages([]);
  }, [storageKey]);

  const persist = (nextCompleted: boolean, nextAnswers: Record<string, string>, nextMsgs: ChatMsg[]) => {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ completed: nextCompleted, answers: nextAnswers, messages: nextMsgs })
    );
  };

  const askSpecialist = async (
    text: string,
    currentAnswers: Record<string, string>,
    currentMsgs: ChatMsg[],
    hideUserBubble = false
  ) => {
    setSending(true);
    const updatedMsgs: ChatMsg[] = hideUserBubble
      ? currentMsgs
      : [...currentMsgs, { id: Date.now(), sender: "user", text }];
    setMessages(updatedMsgs);

    try {
      const res = await fetch("/api/ai/specialist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role, answers: currentAnswers, message: text }),
      });
      const data = await res.json();
      const finalMsgs: ChatMsg[] = [
        ...updatedMsgs,
        {
          id: Date.now() + 1,
          sender: "ai",
          text: data.reply || "Javob olishda xatolik yuz berdi.",
        },
      ];
      setMessages(finalMsgs);
      persist(true, currentAnswers, finalMsgs);
    } catch {
      const errMsgs: ChatMsg[] = [
        ...updatedMsgs,
        { id: Date.now() + 1, sender: "ai", text: "Aloqada xatolik yuz berdi. Qayta urinib ko‘ring." },
      ];
      setMessages(errMsgs);
    } finally {
      setSending(false);
    }
  };

  const currentQuestion = cfg.questions[stepIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.key] : "";

  const handleSelectOption = (opt: string) => {
    hapticSelect();
    const nextAnswers = { ...answers, [currentQuestion.key]: opt };
    setAnswers(nextAnswers);
  };

  const handleNextStep = async () => {
    if (!currentAnswer) return;
    hapticImpact("light");
    if (stepIndex < cfg.questions.length - 1) {
      setStepIndex((i) => i + 1);
    } else {
      hapticNotify("success");
      setCompleted(true);
      persist(true, answers, []);
      await askSpecialist(
        "To'ldirilgan anketam asosida ilk professional tahlil va tavsiyalaringizni bering.",
        answers,
        [],
        true
      );
    }
  };

  const handleResetQuestionnaire = () => {
    hapticSelect();
    setCompleted(false);
    setStepIndex(0);
    setMessages([]);
    localStorage.removeItem(storageKey);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#171015]/65 backdrop-blur-md">
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
        className="w-full max-w-md rounded-t-[34px] glass-strong p-5 max-h-[92vh] overflow-y-auto no-scrollbar space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-full blossom-hero text-white">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight">{cfg.title}</h2>
              <p className="text-[11px] text-[var(--app-muted)]">{cfg.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {completed && (
              <button
                type="button"
                onClick={handleResetQuestionnaire}
                title="Anketani qayta to'ldirish"
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-muted)]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              aria-label="Yopish"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Safety / Strict Context Banner */}
        <div className="flex items-start gap-2 rounded-2xl soft-surface p-3 text-[11px] text-[var(--app-muted)]">
          <ShieldAlert className="w-4 h-4 shrink-0 text-[var(--app-primary)] mt-0.5" />
          <span>{cfg.safetyNote}</span>
        </div>

        {!completed ? (
          /* STAGE 1: SPECIALIST QUESTIONNAIRE */
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px] font-bold text-[var(--app-muted)]">
              <span>Maxsus so‘rovnoma</span>
              <span>
                {stepIndex + 1} / {cfg.questions.length}
              </span>
            </div>

            <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cfg.questions.length}, 1fr)` }}>
              {cfg.questions.map((q, idx) => (
                <div
                  key={q.key}
                  className={`h-1.5 rounded-full transition-colors ${
                    idx <= stepIndex ? "bg-[var(--app-primary)]" : "bg-[var(--app-border-subtle)]"
                  }`}
                />
              ))}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentQuestion.key}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
                className="space-y-2.5"
              >
                <h3 className="text-base font-extrabold leading-snug">{currentQuestion.question}</h3>
                {currentQuestion.options.map((opt) => {
                  const active = currentAnswer === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelectOption(opt)}
                      className={`flex w-full items-center justify-between gap-3 rounded-[20px] p-3.5 text-left text-xs font-bold transition border ${
                        active
                          ? "border-[var(--app-primary)] bg-[var(--app-primary)]/15"
                          : "soft-surface border-[var(--app-border-subtle)]"
                      }`}
                    >
                      <span>{opt}</span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                          active
                            ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                            : "border-[var(--app-border-subtle)]"
                        }`}
                      >
                        {active && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </motion.div>
            </AnimatePresence>

            <div className="flex gap-2 pt-1">
              {stepIndex > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => i - 1)}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full soft-surface"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                disabled={!currentAnswer}
                onClick={handleNextStep}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full ink-button py-3.5 text-sm font-extrabold disabled:opacity-45 active:scale-[0.98] transition"
              >
                {stepIndex === cfg.questions.length - 1 ? "Maslahat olish" : "Keyingi savol"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          /* STAGE 2: CONTEXT-LOCKED SPECIALIST AI CHAT */
          <div className="space-y-3">
            {/* Compact Answers Context Pills */}
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {Object.values(answers).map((val, i) => (
                <span
                  key={i}
                  className="shrink-0 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-primary)]"
                >
                  ✓ {val}
                </span>
              ))}
            </div>

            {/* Chat Canvas */}
            <div className="relative overflow-hidden rounded-[28px] blossom-hero p-3.5 text-white space-y-3">
              <div className="space-y-2.5 min-h-[220px] max-h-[340px] overflow-y-auto no-scrollbar">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex items-start gap-2 ${
                      m.sender === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    {m.sender === "ai" && (
                      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ai-orb">
                        <Sparkles className="w-3.5 h-3.5 text-[#b64068]" />
                      </div>
                    )}
                    <div
                      className={`max-w-[84%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        m.sender === "user"
                          ? "bg-white text-[#1f161a] font-medium rounded-br-md shadow-md"
                          : "bg-white/20 text-white backdrop-blur-md border border-white/25 rounded-bl-md"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="text-xs text-white/85 animate-pulse">
                    {cfg.title} anketangiz bo‘yicha javob tayyorlamoqda...
                  </div>
                )}
              </div>

              {/* Quick Specialist Prompts */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                {cfg.quickPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={sending}
                    onClick={() => askSpecialist(p, answers, messages)}
                    className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-[10px] font-semibold text-white border border-white/25 active:scale-95 transition"
                  >
                    {p}
                  </button>
                ))}
              </div>

              {/* Composer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!input.trim() || sending) return;
                  const q = input.trim();
                  setInput("");
                  askSpecialist(q, answers, messages);
                }}
                className="flex items-center gap-2 rounded-full bg-white/25 p-1.5 backdrop-blur-xl border border-white/35"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`${cfg.title}ga savol yozing...`}
                  className="flex-1 bg-transparent px-3 text-xs text-white placeholder:text-white/75 outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1f161a] text-white disabled:opacity-45"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
