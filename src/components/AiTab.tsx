"use client";

import { useState } from "react";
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
} from "lucide-react";
import { AIChatMessage, AINews, AITool } from "@/lib/types";
import { apiRequest } from "@/lib/api";
import { hapticImpact, hapticSelect, openExternalUrl } from "@/lib/telegram";

interface Props {
  chatMessages: AIChatMessage[];
  aiTools: AITool[];
  aiNews: AINews[];
  onChatUpdated: (messages: AIChatMessage[]) => void;
}

const QUICK_PROMPTS = [
  "3 yoshli bolam uchun qanday o‘yinlar foydali?",
  "Farzandim uchun qisqa ertak yozib ber",
  "Uyda turib qanday daromad topsam bo‘ladi?",
  "Haftalik oilaviy xaridlar ro‘yxatini tuzib ber",
];

export function AiTab({ chatMessages, aiTools, aiNews, onChatUpdated }: Props) {
  const [subTab, setSubTab] = useState<"assistant" | "tools" | "news">("assistant");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [showPrompts, setShowPrompts] = useState(true);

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
    onChatUpdated([...chatMessages, optimistic]);

    try {
      const reply = await apiRequest<AIChatMessage>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({ message: trimmed }),
      });
      onChatUpdated([...chatMessages, optimistic, reply]);
    } catch {
      onChatUpdated([
        ...chatMessages,
        optimistic,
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

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4 px-4 pb-6 pt-3"
    >
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[22px] font-extrabold tracking-tight">OnaAI Assistant</h1>
          <p className="text-xs text-[var(--app-muted)]">
            Onalar uchun kundalik aqlli yordamchi va vositalar
          </p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full ai-orb">
          <Sparkles className="w-5 h-5 text-[#b64068]" />
        </div>
      </div>

      {/* Frosted Segmented Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-full card-surface p-1">
        {[
          { id: "assistant", label: "AI Yordamchi", icon: Sparkles },
          { id: "tools", label: "Vositalar", icon: Wrench },
          { id: "news", label: "Yangiliklar", icon: Newspaper },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              hapticSelect();
              setSubTab(t.id as "assistant" | "tools" | "news");
            }}
            className={`flex items-center justify-center gap-1 rounded-full py-2 text-[11px] font-bold transition ${
              subTab === t.id
                ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                : "text-[var(--app-muted)]"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {subTab === "assistant" && (
        <div className="space-y-3">
          {/* Medical Safety Notice */}
          <div className="flex items-start gap-2 rounded-2xl card-surface p-3 text-[11px] text-[var(--app-muted)]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[var(--app-amber)]" />
            <span>
              <strong className="text-[var(--app-text)]">Xavfsizlik:</strong> OnaAI tibbiy tashxis
              qo‘ymaydi va dori tavsiya qilmaydi. Salomatlik masalasida shifokorga murojaat qiling.
            </span>
          </div>

          {/* Dreamy Blossom Frosted Chat Canvas (inspired by Ivyra Assistant) */}
          <div className="relative overflow-hidden rounded-[32px] blossom-hero p-4 text-white">
            <div className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-white/25 blur-2xl" />

            <div className="relative space-y-3 min-h-[260px] max-h-[380px] overflow-y-auto no-scrollbar pr-0.5">
              {chatMessages.length === 0 ? (
                <div className="py-6 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ai-orb">
                      <Sparkles className="w-4 h-4 text-[#b64068]" />
                    </div>
                    <div className="rounded-2xl rounded-tl-md bg-white/22 px-3.5 py-2.5 text-xs leading-relaxed backdrop-blur-md border border-white/25">
                      Assalomu alaykum! Bugun o‘zingizni qanday his qilyapsiz? 🌷 Farzandingiz uchun
                      o‘yinlar, ertaklar, xaridlar ro‘yxati yoki uyda daromad topish haqida so‘rashingiz mumkin.
                    </div>
                  </div>
                </div>
              ) : (
                <AnimatePresence initial={false}>
                  {chatMessages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className={`flex items-start gap-2 ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      {msg.role === "assistant" && (
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ai-orb">
                          <Sparkles className="w-3.5 h-3.5 text-[#b64068]" />
                        </div>
                      )}
                      <div
                        className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                          msg.role === "user"
                            ? "bg-white text-[#1f161a] font-medium rounded-br-md shadow-md"
                            : "bg-white/20 text-white backdrop-blur-md border border-white/25 rounded-bl-md"
                        }`}
                      >
                        {msg.content}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              )}

              {sending && (
                <div className="flex items-center gap-2 text-xs text-white/85 animate-pulse">
                  <div className="h-6 w-6 rounded-full ai-orb" />
                  <span>OnaAI o‘ylamoqda...</span>
                </div>
              )}
            </div>

            {/* Quick Prompts Drawer */}
            {showPrompts && (
              <div className="relative mt-3 flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="shrink-0 rounded-full bg-white/22 px-3 py-1.5 text-[11px] font-semibold text-white backdrop-blur-md border border-white/30 active:scale-95 transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {/* Floating Pill Input Bar (like reference bottom composer) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="relative mt-3 flex items-center gap-2 rounded-full bg-white/25 p-1.5 backdrop-blur-xl border border-white/35"
            >
              <button
                type="button"
                onClick={() => setShowPrompts((s) => !s)}
                aria-label="Tezkor savollar"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/85 text-[#1f161a] active:scale-90 transition"
              >
                <Plus className="w-4 h-4" />
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Bugungi savolingizni yozing..."
                className="flex-1 bg-transparent px-1.5 text-xs text-white placeholder:text-white/75 outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1f161a] text-white shadow-lg disabled:opacity-45 active:scale-90 transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {subTab === "tools" && (
        <div className="space-y-3">
          {aiTools.map((tool) => (
            <div key={tool.id} className="card-surface rounded-[26px] p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl soft-surface text-2xl">
                    {tool.icon}
                  </span>
                  <div>
                    <h3 className="text-sm font-extrabold">{tool.name}</h3>
                    <span className="text-[11px] text-[var(--app-muted)]">{tool.category}</span>
                  </div>
                </div>
                <div className="flex gap-1">
                  {tool.is_free && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-sage)]">
                      Bepul
                    </span>
                  )}
                  {tool.uzbek_supported && (
                    <span className="rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                      UZ
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-2.5 text-xs text-[var(--app-muted)]">{tool.description}</p>
              <div className="mt-2.5 rounded-2xl soft-surface p-3 text-[11px]">
                <strong>Onalar uchun foydasi:</strong> {tool.how_it_helps_mothers}
              </div>
              <button
                type="button"
                onClick={() => openExternalUrl(tool.url)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-full ink-button px-4 py-2 text-xs font-bold"
              >
                Vositani ochish <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {subTab === "news" && (
        <div className="space-y-3">
          {aiNews.map((item) => (
            <div key={item.id} className="card-surface rounded-[26px] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="inline-flex items-center gap-1 font-bold text-[var(--app-sage)]">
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
              <button
                type="button"
                onClick={() => openExternalUrl(item.original_url)}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--app-primary)]"
              >
                Asl rasmiy manba <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </motion.div>
  );
}
