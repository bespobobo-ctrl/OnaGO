"use client";

import { useState } from "react";
import {
  Sparkles,
  Wrench,
  Newspaper,
  Send,
  ShieldAlert,
  ExternalLink,
  CheckCircle2,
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

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    hapticImpact("light");
    setInput("");
    setSending(true);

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
    <div className="space-y-4 px-4 pb-6 pt-3">
      <div>
        <h1 className="text-xl font-extrabold">AI va foydali texnologiyalar</h1>
        <p className="text-xs text-[var(--app-muted)]">
          AI texnologiya emas — onalarga kundalik yordam beradigan qulay vosita
        </p>
      </div>

      {/* 3 Sub-tabs */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl soft-surface p-1">
        {[
          { id: "assistant", label: "AI Yordamchi", icon: Sparkles },
          { id: "tools", label: "AI Vositalar", icon: Wrench },
          { id: "news", label: "Yangiliklar", icon: Newspaper },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              hapticSelect();
              setSubTab(t.id as "assistant" | "tools" | "news");
            }}
            className={`flex items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-bold transition ${
              subTab === t.id
                ? "bg-[var(--app-surface)] text-[var(--app-primary)] shadow-sm"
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
          <div className="flex items-start gap-2 rounded-2xl bg-amber-500/10 p-3 text-[11px] text-[var(--app-amber)]">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>Xavfsizlik qoidasi:</strong> AI Ona yordamchisi tibbiy tashxis qo‘ymaydi va
              dori belgilamaydi. Salomatlik masalasida har doim shifokorga murojaat qiling.
            </span>
          </div>

          {/* Quick Prompts */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendMessage(prompt)}
                className="shrink-0 rounded-full card-surface px-3 py-1.5 text-[11px] font-semibold text-[var(--app-primary)] active:scale-95"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Feed */}
          <div className="card-surface rounded-3xl p-3.5 space-y-3 min-h-[260px] max-h-[380px] overflow-y-auto">
            {chatMessages.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <div className="text-3xl">🌷</div>
                <div className="text-sm font-bold">Salom! Men AI Ona yordamchisiman</div>
                <p className="text-xs text-[var(--app-muted)] max-w-xs mx-auto">
                  Farzandingiz uchun o‘yinlar, ertaklar, xaridlar ro‘yxati yoki uyda daromad topish
                  haqida o‘zbek tilida savol bering.
                </p>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      msg.role === "user"
                        ? "bg-[var(--app-primary)] text-white rounded-br-md"
                        : "soft-surface text-[var(--app-text)] rounded-bl-md"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="text-xs text-[var(--app-muted)] animate-pulse">
                AI yordamchi yozmoqda...
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Savolingizni o‘zbek tilida yozing..."
              className="flex-1 rounded-2xl card-surface px-4 py-3 text-xs outline-none focus:border-[var(--app-primary)]"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--app-primary)] text-white shadow-md disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {subTab === "tools" && (
        <div className="space-y-3">
          {aiTools.map((tool) => (
            <div key={tool.id} className="card-surface rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl">{tool.icon}</span>
                  <div>
                    <h3 className="text-sm font-extrabold">{tool.name}</h3>
                    <span className="text-[11px] text-[var(--app-muted)]">{tool.category}</span>
                  </div>
                </div>
                <div className="flex gap-1">
                  {tool.is_free && (
                    <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-[var(--app-sage)]">
                      Bepul
                    </span>
                  )}
                  {tool.uzbek_supported && (
                    <span className="rounded-md soft-surface px-2 py-0.5 text-[10px] font-bold text-[var(--app-primary)]">
                      UZ
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-[var(--app-muted)]">{tool.description}</p>
              <div className="mt-2.5 rounded-xl soft-surface p-2.5 text-[11px]">
                <strong>Onalar uchun foydasi:</strong> {tool.how_it_helps_mothers}
              </div>
              <button
                type="button"
                onClick={() => openExternalUrl(tool.url)}
                className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[var(--app-primary)]"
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
            <div key={item.id} className="card-surface rounded-2xl p-4 space-y-2">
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
              <div className="rounded-xl soft-surface p-2.5 text-[11px]">
                <strong className="text-[var(--app-primary)]">Onalar uchun ahamiyati:</strong>{" "}
                {item.relevance_for_mothers}
              </div>
              <button
                type="button"
                onClick={() => openExternalUrl(item.original_url)}
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--app-primary)]"
              >
                Asl rasmiy manba <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
