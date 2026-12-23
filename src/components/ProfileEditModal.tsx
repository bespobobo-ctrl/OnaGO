"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Camera, X, AtSign, User as UserIcon, Sparkles, Check, Trash2 } from "lucide-react";
import { UserProfile } from "@/lib/types";
import { apiRequest } from "@/lib/api";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";

interface Props {
  user: UserProfile;
  onSaved: (updated: UserProfile) => void;
  onClose: () => void;
}

function makePresetAvatar(bg1: string, bg2: string, glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="160" height="160" rx="80" fill="url(#g)"/><circle cx="48" cy="42" r="34" fill="#ffffff" fill-opacity="0.18"/><text x="80" y="98" text-anchor="middle" font-size="60" font-family="Segoe UI Emoji, Apple Color Emoji, sans-serif">${glyph}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const AVATAR_PRESETS = [
  { id: "rose", label: "Atirgul", url: makePresetAvatar("#f472b6", "#be185d", "🌷") },
  { id: "winter", label: "Qor malikasi", url: makePresetAvatar("#60a5fa", "#4338ca", "❄️") },
  { id: "crown", label: "VIP Ona", url: makePresetAvatar("#fbbf24", "#d97706", "👑") },
  { id: "butterfly", label: "Nafis", url: makePresetAvatar("#c084fc", "#7e22ce", "🦋") },
  { id: "flower", label: "Bahor", url: makePresetAvatar("#fb7185", "#e11d48", "🌸") },
  { id: "sparkle", label: "Yulduzcha", url: makePresetAvatar("#34d399", "#0f766e", "✨") },
];

async function compressImageToAvatarDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Rasm formati qo‘llab-quvvatlanmaydi."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Brauzer rasmni qayta ishlay olmadi."));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ProfileEditModal({ user, onSaved, onClose }: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [firstName, setFirstName] = useState(user.first_name || "");
  const [lastName, setLastName] = useState(user.last_name || "");
  const [username, setUsername] = useState(user.username || "");
  const [photoUrl, setPhotoUrl] = useState<string>(user.photo_url || "");

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    if (!file.type.startsWith("image/")) {
      setError("Faqat rasm faylini tanlang (JPG, PNG, WebP).");
      hapticNotify("error");
      return;
    }
    setUploading(true);
    try {
      const compressed = await compressImageToAvatarDataUrl(file);
      setPhotoUrl(compressed);
      hapticImpact("light");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rasmni yuklashda xatolik.");
      hapticNotify("error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanFirst = firstName.trim();
    if (cleanFirst.length < 2) {
      setError("Ism kamida 2 ta harfdan iborat bo‘lishi kerak.");
      hapticNotify("error");
      return;
    }

    const cleanNick = username.trim().replace(/^@+/, "").toLowerCase();
    if (cleanNick && !/^[a-z0-9_]{3,32}$/.test(cleanNick)) {
      setError("Nick faqat lotin harflari, raqamlar va '_' (3–32 belgi) bo‘lishi kerak.");
      hapticNotify("error");
      return;
    }

    setSaving(true);
    try {
      const updated = await apiRequest<UserProfile>("/api/profile/me", {
        method: "PUT",
        body: JSON.stringify({
          first_name: cleanFirst,
          last_name: lastName.trim(),
          username: cleanNick,
          photo_url: photoUrl,
        }),
      });
      hapticNotify("success");
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Profilni saqlashda xatolik yuz berdi.");
      hapticNotify("error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm p-3">
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto auth-glass-shell winter-card-frost rounded-[32px] p-5 space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold">Profilni tahrirlash</h2>
            <p className="text-[11px] text-[var(--app-muted)]">
              Shaxsiy rasm, ism va nickingizni yangilang
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Yopish"
            className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-muted)] active:scale-90 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar Picker */}
        <div className="flex flex-col items-center space-y-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                fileInputRef.current?.click();
              }}
              className="relative h-24 w-24 rounded-full overflow-hidden ring-2 ring-[var(--app-primary)]/60 shadow-lg active:scale-95 transition"
            >
              {photoUrl ? (
                <img src={photoUrl} alt="Avatar" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center blossom-hero text-3xl font-extrabold text-white">
                  {(firstName || "A").charAt(0).toUpperCase()}
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-center bg-black/45 py-1 text-white">
                <Camera className="w-3.5 h-3.5" />
              </div>
            </button>

            {photoUrl && (
              <button
                type="button"
                onClick={() => {
                  hapticImpact("light");
                  setPhotoUrl("");
                }}
                aria-label="Rasmni olib tashlash"
                className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-red-500 text-white shadow-md active:scale-90 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full soft-surface px-4 py-1.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>{uploading ? "Rasm siqilmoqda..." : "Galereyadan rasm yuklash"}</span>
          </button>

          {/* 6 Ready Luxury Presets */}
          <div className="w-full space-y-1.5">
            <div className="text-center text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
              yoki tayyor avatar tanlang
            </div>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_PRESETS.map((preset) => {
                const selected = photoUrl === preset.url;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setPhotoUrl(preset.url);
                    }}
                    title={preset.label}
                    className={`relative aspect-square rounded-full overflow-hidden transition active:scale-90 ${
                      selected
                        ? "ring-2 ring-[var(--app-primary)] scale-105"
                        : "opacity-85 hover:opacity-100"
                    }`}
                  >
                    <img src={preset.url} alt={preset.label} className="h-full w-full object-cover" />
                    {selected && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white">
                        <Check className="w-4 h-4" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Name & Nick Form */}
        <form onSubmit={handleSave} noValidate className="space-y-3">
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--app-muted)] px-1">Ismingiz</label>
            <div className="relative auth-input-glass rounded-2xl">
              <Sparkles className="w-4 h-4 text-[var(--app-primary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Masalan: Malika"
                className="w-full bg-transparent pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--app-muted)] px-1">
              Familiyangiz (ixtiyoriy)
            </label>
            <div className="relative auth-input-glass rounded-2xl">
              <UserIcon className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Masalan: Karimova"
                className="w-full bg-transparent pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold text-[var(--app-muted)] px-1">
              Nick (foydalanuvchi nomi)
            </label>
            <div className="relative auth-input-glass rounded-2xl">
              <AtSign className="w-4 h-4 text-[var(--app-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value.replace(/^@+/, ""))}
                placeholder="malika_ona"
                className="w-full bg-transparent pl-10 pr-3.5 py-3 text-xs font-semibold outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl bg-red-500/12 border border-red-500/20 px-3.5 py-2.5 text-[11px] font-bold text-red-400">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-full soft-surface py-3 text-xs font-extrabold text-[var(--app-muted)] active:scale-95 transition"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="flex-[1.5] rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white active:scale-95 transition disabled:opacity-60"
            >
              {saving ? "Saqlanmoqda..." : "Saqlash"}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
