"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Wrench,
  Newspaper,
  Send,
  ShieldAlert,
  ExternalLink,
  CheckCircle2,
  Plus,
  Mic,
  MicOff,
  Copy,
  Check,
  Volume2,
  VolumeX,
  RotateCcw,
  Search,
  Share2,
  X,
} from "lucide-react";
import { AIChatMessage, AINews, AITool } from "@/lib/types";
import { hapticImpact, hapticNotify, hapticSelect, openExternalUrl } from "@/lib/telegram";

interface Props {
  chatMessages: AIChatMessage[];
  aiTools: AITool[];
  aiNews: AINews[];
  onChatUpdated: (messages: AIChatMessage[]) => void;
}

type AiMode = "general" | "story" | "menu" | "income";

const AI_MODES: {
  id: AiMode;
  label: string;
  emoji: string;
  headline: string;
  prompts: { emoji: string; title: string; query: string }[];
}[] = [
  {
    id: "general",
    label: "Umumiy",
    emoji: "🌷",
    headline: "Bugun sizga qanday yordam beray?",
    prompts: [
      {
        emoji: "🧸",
        title: "Foydali o‘yinlar",
        query: "3 yoshli bolam uchun qanday o‘yinlar foydali?",
      },
      {
        emoji: "🌙",
        title: "Bola tinchlantirish",
        query: "Bolam injiqlik qilsa qanday tinchlantiray?",
      },
      {
        emoji: "📅",
        title: "Kunlik reja",
        query: "Kundalik rejamni qanday oson tuzay?",
      },
      {
        emoji: "🎁",
        title: "Sovg‘a tanlash",
        query: "2 yoshli bola uchun eng yaxshi foydali sovg‘a nima?",
      },
    ],
  },
  {
    id: "story",
    label: "Ertakchi",
    emoji: "📖",
    headline: "Farzandingiz uchun qanday ertak yozay?",
    prompts: [
      {
        emoji: "✨",
        title: "Uxlash oldi ertak",
        query: "3 yoshli qizim uchun tinchlantiruvchi kechki ertak yozib ber",
      },
      {
        emoji: "🐰",
        title: "Quyoncha haqida",
        query: "Jasur quyoncha haqida qisqa tarbiyaviy ertak yoz",
      },
      {
        emoji: "❄️",
        title: "Qishki ertak",
        query: "Mehribon qorparcha haqida iliq qishki ertak yozib ber",
      },
      {
        emoji: "🦁",
        title: "Botirlik ertagi",
        query: "Qo‘rqmas kichkina shercha haqida tarbiyaviy ertak",
      },
    ],
  },
  {
    id: "menu",
    label: "Taomnoma",
    emoji: "🍽️",
    headline: "Oila uchun qanday taomnoma tuzamiz?",
    prompts: [
      {
        emoji: "🛒",
        title: "3 kunlik menyu",
        query: "3 kunlik oilaviy taomnoma va bozor ro‘yxatini tuzib ber",
      },
      {
        emoji: "🥣",
        title: "Bola nonushtasi",
        query: "2 yoshli bola uchun foydali nonushta g‘oyalari",
      },
      {
        emoji: "🍲",
        title: "Tez kechki ovqat",
        query: "30 daqiqada tayyorlanadigan foydali kechki ovqat",
      },
      {
        emoji: "🥗",
        title: "Sog‘lom tamaddi",
        query: "Emizikli ona uchun foydali va tez tamaddilar",
      },
    ],
  },
  {
    id: "income",
    label: "Daromad",
    emoji: "💼",
    headline: "Uyda daromad topish rejasini tuzamizmi?",
    prompts: [
      {
        emoji: "📱",
        title: "Telefondan daromad",
        query: "Uyda turib telefon orqali qanday daromad topsam bo‘ladi?",
      },
      {
        emoji: "📣",
        title: "Telegram kanal",
        query: "Telegram kanal ochib pul topish bo‘yicha 7 kunlik reja",
      },
      {
        emoji: "🤖",
        title: "AI bilan ish",
        query: "AI yordamida uyda bajarish mumkin bo‘lgan ishlar",
      },
      {
        emoji: "🧁",
        title: "Uy biznesi",
        query: "Uyda kichik biznes boshlash uchun eng kam xarajatli g‘oyalar",
      },
    ],
  },
];

export function AiTab({ chatMessages, aiTools, aiNews, onChatUpdated }: Props) {
  const [subTab, setSubTab] = useState<"assistant" | "tools" | "news">("assistant");
  const [mode, setMode] = useState<AiMode>("general");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [showPrompts, setShowPrompts] = useState(true);

  // Voice input & TTS & Copy UX
  const [isListening, setIsListening] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Tools filters
  const [toolSearch, setToolSearch] = useState("");
  const [onlyFreeTools, setOnlyFreeTools] = useState(false);
  const [onlyUzTools, setOnlyUzTools] = useState(false);

  const activeModeMeta = AI_MODES.find((m) => m.id === mode) || AI_MODES[0];

  // Auto-scroll chat to newest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [chatMessages.length, sending]);

  // Stop speech when unmounting
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredTools = useMemo(() => {
    const q = toolSearch.trim().toLowerCase();
    return aiTools.filter((t) => {
      if (onlyFreeTools && !t.is_free) return false;
      if (onlyUzTools && !t.uzbek_supported) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
  }, [aiTools, toolSearch, onlyFreeTools, onlyUzTools]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    hapticImpact("light");
    setInput("");
    setSending(true);
    setShowPrompts(false);

    const optimistic: AIChatMessage = {
      id: Date.now(),
      role: "user",
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, optimistic];
    onChatUpdated(nextHistory);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          mode,
          history: chatMessages.slice(-6).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });
      const reply = (await res.json()) as AIChatMessage & { error?: string };
      if (!res.ok || !reply.content) {
        throw new Error(reply.error || "Javob olib bo‘lmadi");
      }
      onChatUpdated([...nextHistory, reply]);
      hapticNotify("success");
    } catch {
      onChatUpdated([
        ...nextHistory,
        {
          id: Date.now() + 1,
          role: "assistant",
          content: "Kechirasiz, javob olishda xatolik yuz berdi. Qayta urinib ko‘ring.",
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleVoiceInput = () => {
    if (typeof window === "undefined") return;
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) return;
    try {
      const rec = new Rec();
      rec.lang = "uz-UZ";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListening(true);
      hapticImpact("medium");
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || "";
        if (spoken.trim()) {
          setInput(spoken.trim());
          hapticNotify("success");
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleCopyMessage = async (msg: AIChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      hapticImpact("light");
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleSpeakMessage = (msg: AIChatMessage) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    hapticImpact("light");
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.content.replace(/[*#•]/g, ""));
    utter.lang = "uz-UZ";
    utter.rate = 0.96;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleClearChat = () => {
    hapticImpact("medium");
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
    }
    onChatUpdated([]);
    setShowPrompts(true);
  };

  const handleShareNews = (item: AINews) => {
    hapticImpact("light");
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(
      item.original_url
    )}&text=${encodeURIComponent(`🤖 ${item.title_uz}\n\n${item.summary_uz}`)}`;
    openExternalUrl(shareUrl);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`px-4 pb-1 pt-3 ${
        subTab === "assistant"
          ? "flex flex-col gap-3 min-h-[calc(100dvh-92px)]"
          : "space-y-4"
      }`}
    >
      {/* HEADER */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--app-primary)]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Aqlli Ona Yordamchisi</span>
          </div>
          <h1 className="text-[21px] font-extrabold tracking-tight leading-tight">
            OnaAI Assistant
          </h1>
          <p className="text-[11.5px] text-[var(--app-muted)]">
            O‘zbekcha AI suhbat, foydali vositalar va tekshirilgan yangiliklar
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {subTab === "assistant" && chatMessages.length > 0 && (
            <button
              type="button"
              onClick={handleClearChat}
              aria-label="Yangi suhbat"
              className="flex h-10 w-10 items-center justify-center rounded-full card-surface text-[var(--app-muted)] active:scale-90 transition"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
          <div className="flex h-10 w-10 items-center justify-center rounded-full ai-orb">
            <Sparkles className="w-5 h-5 text-[#b64068]" />
          </div>
        </div>
      </div>

      {/* 2026 SPRING SHARED-ELEMENT SUB-TABS */}
      <div className="grid grid-cols-3 gap-1 rounded-full card-surface p-1.5">
        {(
          [
            { id: "assistant", label: "AI Suhbat", icon: Sparkles },
            { id: "tools", label: `Vosita (${aiTools.length})`, icon: Wrench },
            { id: "news", label: `Yangilik (${aiNews.length})`, icon: Newspaper },
          ] as const
        ).map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                hapticSelect();
                setSubTab(t.id);
              }}
              className={`relative flex items-center justify-center gap-1 rounded-full py-2 text-[11px] font-extrabold transition-colors ${
                active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="aiSubTabPill"
                  transition={{ type: "spring", stiffness: 430, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-[var(--app-ink)] shadow-md"
                />
              )}
              <t.icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
              <span className="relative z-10 truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* =================================================================== */}
      {/* TAB 1: 2026 FLAGSHIP OBSIDIAN-GLASS AI CHAT (CLAUDE / GEMINI STYLE) */}
      {/* =================================================================== */}
      {subTab === "assistant" && (
        <div className="flex-1 flex flex-col gap-2">
          {/* Sleek Frosted Glass Chat Container (fills remaining height cleanly) */}
          <div className="relative flex-1 overflow-hidden rounded-[30px] card-surface flex flex-col">
            {/* Subtle Ambient Top Aurora (high contrast, zero eye strain) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 h-36 w-64 rounded-full bg-[var(--app-primary)]/18 blur-3xl"
            />

            {/* Integrated Compact Mode Switcher Bar */}
            <div className="relative flex items-center gap-1.5 overflow-x-auto no-scrollbar px-3.5 pt-3 pb-2.5 border-b border-[var(--app-border-subtle)]">
              {AI_MODES.map((m) => {
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setMode(m.id);
                    }}
                    className={`shrink-0 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                      active
                        ? "blossom-hero text-white shadow-sm"
                        : "soft-surface text-[var(--app-muted)]"
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Messages Area */}
            <div
              className={`relative flex-1 px-4 py-4 min-h-[320px] max-h-[60dvh] overflow-y-auto no-scrollbar space-y-3.5 flex flex-col ${
                chatMessages.length === 0 ? "justify-center" : "justify-start"
              }`}
            >
              {chatMessages.length === 0 ? (
                <div className="py-3 flex flex-col items-center text-center space-y-4">
                  {/* Centered Luminous AI Orb */}
                  <div className="relative flex h-14 w-14 items-center justify-center rounded-full ai-orb shadow-lg">
                    <Sparkles className="w-6 h-6 text-[#b64068]" />
                  </div>

                  <div className="space-y-1 max-w-[260px]">
                    <div className="text-[15px] font-extrabold tracking-tight leading-snug">
                      {activeModeMeta.headline}
                    </div>
                    <p className="text-[11px] text-[var(--app-muted)]">
                      Quyidagi tayyor mavzulardan birini bosing yoki ovozda so‘rang
                    </p>
                  </div>

                  {/* Clean 2x2 Tactile Prompt Grid (Zero clipping, zero empty void) */}
                  <div className="w-full grid grid-cols-2 gap-2 pt-1 text-left">
                    {activeModeMeta.prompts.map((p) => (
                      <motion.button
                        key={p.title}
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        onClick={() => sendMessage(p.query)}
                        className="rounded-2xl soft-surface p-3 space-y-1 border border-[var(--app-border-subtle)] hover:border-[var(--app-primary)]/40 transition"
                      >
                        <div className="text-base leading-none">{p.emoji}</div>
                        <div className="text-[11.5px] font-extrabold leading-tight">
                          {p.title}
                        </div>
                        <div className="text-[10px] text-[var(--app-muted)] line-clamp-2 leading-snug">
                          {p.query}
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {chatMessages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex items-start gap-2.5 ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      {msg.role === "assistant" && (
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ai-orb">
                          <Sparkles className="w-3.5 h-3.5 text-[#b64068]" />
                        </div>
                      )}

                      <div className="max-w-[85%] space-y-1.5">
                        <div
                          className={`rounded-[20px] px-3.5 py-2.5 text-[12.5px] leading-relaxed whitespace-pre-line ${
                            msg.role === "user"
                              ? "blossom-hero text-white font-semibold rounded-br-md shadow-sm"
                              : "soft-surface text-[var(--app-text)] border border-[var(--app-border-subtle)] rounded-bl-md"
                          }`}
                        >
                          {msg.content}
                        </div>

                        {msg.role === "assistant" && (
                          <div className="flex items-center gap-1.5 pl-1">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg)}
                              className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-muted)] active:scale-95 transition"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3 text-[var(--app-sage)]" />
                                  <span className="text-[var(--app-sage)]">Nusxalandi</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Nusxa</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSpeakMessage(msg)}
                              className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-1 text-[10px] font-bold text-[var(--app-muted)] active:scale-95 transition"
                            >
                              {speakingId === msg.id ? (
                                <>
                                  <VolumeX className="w-3 h-3 text-[var(--app-primary)]" />
                                  <span className="text-[var(--app-primary)]">Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 className="w-3 h-3" />
                                  <span>Tinglash</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {sending && (
                <div className="flex items-center gap-2.5 text-xs text-[var(--app-muted)]">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full ai-orb animate-pulse">
                    <Sparkles className="w-3.5 h-3.5 text-[#b64068]" />
                  </div>
                  <div className="rounded-2xl soft-surface px-3.5 py-2 font-semibold animate-pulse">
                    OnaAI yozmoqda...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Expandable Quick Prompts Drawer (only when chat has messages and toggled) */}
            {chatMessages.length > 0 && showPrompts && (
              <div className="relative px-3.5 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
                {activeModeMeta.prompts.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => sendMessage(p.query)}
                    className="shrink-0 rounded-full soft-surface border border-[var(--app-border-subtle)] px-3 py-1.5 text-[10.5px] font-bold text-[var(--app-text)] active:scale-95 transition"
                  >
                    {p.emoji} {p.title}
                  </button>
                ))}
              </div>
            )}

            {/* Sleek Floating Composer Bar */}
            <div className="relative p-3 pt-2 border-t border-[var(--app-border-subtle)]">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-center gap-1.5 rounded-full soft-surface p-1.5 border border-[var(--app-border-subtle)] focus-within:border-[var(--app-primary)]/50 transition"
              >
                {chatMessages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPrompts((s) => !s)}
                    aria-label="Tezkor savollar"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full card-surface text-[var(--app-muted)] active:scale-90 transition"
                  >
                    <Plus className={`w-4 h-4 transition-transform ${showPrompts ? "rotate-45" : ""}`} />
                  </button>
                )}
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={isListening ? "Gapiring, eshityapman..." : "OnaAI’dan so‘rang..."}
                  className="flex-1 min-w-0 bg-transparent px-2.5 text-xs font-medium outline-none placeholder:text-[var(--app-muted)]"
                />
                <button
                  type="button"
                  onClick={handleVoiceInput}
                  aria-label="Ovozli savol"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition ${
                    isListening
                      ? "bg-red-500 text-white animate-pulse shadow-md"
                      : "card-surface text-[var(--app-primary)]"
                  }`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Yuborish"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full blossom-hero text-white shadow-md disabled:opacity-40 active:scale-90 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* Subtle 1-Line Safety Footer (ChatGPT / Gemini Standard) */}
          <div className="flex items-center justify-center gap-1.5 px-2 text-[10px] text-[var(--app-muted)] text-center">
            <ShieldAlert className="w-3 h-3 shrink-0 text-[var(--app-amber)]" />
            <span>OnaAI tibbiy tashxis qo‘ymaydi • Salomatlik uchun shifokorga murojaat qiling</span>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: AI TOOLS (SEARCH + FREE / UZ FILTERS)                        */}
      {/* =================================================================== */}
      {subTab === "tools" && (
        <div className="space-y-3">
          <div className="relative card-surface rounded-2xl">
            <Search className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={toolSearch}
              onChange={(e) => setToolSearch(e.target.value)}
              placeholder="AI vosita qidiring (dizayn, video, matn...)"
              className="w-full bg-transparent pl-10 pr-9 py-2.5 text-xs font-semibold outline-none"
            />
            {toolSearch && (
              <button
                type="button"
                onClick={() => setToolSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--app-muted)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setOnlyFreeTools((v) => !v);
              }}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                onlyFreeTools
                  ? "bg-[var(--app-sage)] text-white shadow-sm"
                  : "card-surface text-[var(--app-muted)]"
              }`}
            >
              ✓ Faqat bepul
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setOnlyUzTools((v) => !v);
              }}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition ${
                onlyUzTools
                  ? "blossom-hero text-white shadow-sm"
                  : "card-surface text-[var(--app-muted)]"
              }`}
            >
              🇺🇿 O‘zbek tilida
            </button>
          </div>

          {filteredTools.length === 0 ? (
            <div className="card-surface rounded-[26px] p-6 text-center text-xs text-[var(--app-muted)]">
              Mos AI vositasi topilmadi. Filtrlarni tozalab ko‘ring.
            </div>
          ) : (
            filteredTools.map((tool) => (
              <div key={tool.id} className="card-surface rounded-[26px] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl soft-surface text-2xl shrink-0">
                      {tool.icon}
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold">{tool.name}</h3>
                      <span className="text-[11px] text-[var(--app-muted)]">{tool.category}</span>
                    </div>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {tool.is_free && (
                      <span className="rounded-full bg-[var(--app-sage)]/16 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-sage)]">
                        Bepul
                      </span>
                    )}
                    {tool.uzbek_supported && (
                      <span className="rounded-full bg-[var(--app-primary)]/14 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary)]">
                        UZ
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                  {tool.description}
                </p>
                <div className="rounded-2xl soft-surface p-3 text-[11px]">
                  <strong>Onalar uchun foydasi:</strong> {tool.how_it_helps_mothers}
                </div>
                <button
                  type="button"
                  onClick={() => openExternalUrl(tool.url)}
                  className="inline-flex items-center gap-1.5 rounded-full blossom-hero specular-rim px-4 py-2 text-xs font-extrabold text-white active:scale-95 transition"
                >
                  Vositani ochish <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: VERIFIED AI NEWS (WITH 1-TAP TELEGRAM SHARE)                 */}
      {/* =================================================================== */}
      {subTab === "news" && (
        <div className="space-y-3">
          {aiNews.map((item) => (
            <div key={item.id} className="card-surface rounded-[26px] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1 font-extrabold text-[var(--app-sage)]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Tekshirilgan • {item.source_name}
                </span>
                <span className="text-[var(--app-muted)]">
                  {new Date(item.published_at).toLocaleDateString("uz-UZ")}
                </span>
              </div>
              <h3 className="text-sm font-extrabold leading-snug">{item.title_uz}</h3>
              <p className="text-xs text-[var(--app-muted)] leading-relaxed">{item.summary_uz}</p>
              <div className="rounded-2xl soft-surface p-3 text-[11px]">
                <strong className="text-[var(--app-primary)]">Onalar uchun ahamiyati:</strong>{" "}
                {item.relevance_for_mothers}
              </div>
              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => openExternalUrl(item.original_url)}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--app-primary)]"
                >
                  Asl rasmiy manba <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleShareNews(item)}
                  className="inline-flex items-center gap-1 rounded-full soft-surface px-3 py-1.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
                >
                  <Share2 className="w-3 h-3" /> Ulashish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
