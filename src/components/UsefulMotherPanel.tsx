"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Snowflake,
  Plus,
  Heart,
  CheckCircle2,
  ImagePlus,
  X,
  Trash2,
  Award,
  Flame,
  Feather,
} from "lucide-react";
import { UserProfile } from "@/lib/types";
import {
  buildMotherQuests,
  claimMotherQuest,
  COMMUNITY_CATEGORIES,
  CommunityCategory,
  CommunityState,
  deleteCommunityPost,
  getContributorRank,
  loadCommunityState,
  MotherQuest,
  publishMotherPost,
  toggleCommunityPostLike,
} from "@/lib/communityStore";
import { fireWinterCelebration } from "@/lib/festiveFx";
import { hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";

interface Props {
  user: UserProfile;
  onOpenEditProfile: () => void;
  onOpenVerifyPhone: () => void;
}

async function compressPostImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
    reader.onload = () => {
      const img = new Image();
      reader.onerror = () => reject(new Error("Rasm formati qo‘llab-quvvatlanmaydi."));
      img.onload = () => {
        const maxWidth = 720;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Brauzer rasmni siqa olmadi."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function UsefulMotherPanel({ user, onOpenEditProfile, onOpenVerifyPhone }: Props) {
  const [state, setState] = useState<CommunityState>(() => loadCommunityState());
  const [feedFilter, setFeedFilter] = useState<"all" | "mine">("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [rewardBanner, setRewardBanner] = useState("");

  // Post composer state
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [category, setCategory] = useState<CommunityCategory>("Tarbiya");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setState(loadCommunityState());
    const sync = () => setState(loadCommunityState());
    window.addEventListener("onalar-community-updated", sync);
    return () => window.removeEventListener("onalar-community-updated", sync);
  }, []);

  const quests = useMemo(() => buildMotherQuests(state, user), [state, user]);
  const rank = useMemo(() => getContributorRank(state.impactPoints), [state.impactPoints]);
  const claimableCount = useMemo(
    () => quests.filter((q) => q.isReady && !q.isClaimed).length,
    [quests]
  );
  const myPostsCount = useMemo(() => state.posts.filter((p) => p.isMine).length, [state.posts]);
  const visiblePosts = useMemo(
    () => (feedFilter === "mine" ? state.posts.filter((p) => p.isMine) : state.posts),
    [state.posts, feedFilter]
  );

  const showRewardToast = (msg: string) => {
    setRewardBanner(msg);
    setTimeout(() => setRewardBanner(""), 3200);
  };

  const handleClaimQuest = (quest: MotherQuest) => {
    if (!quest.isReady || quest.isClaimed) return;
    const res = claimMotherQuest(quest);
    if (res.ok) {
      setState(res.state);
      hapticNotify("success");
      fireWinterCelebration();
      showRewardToast(`Tabriklaymiz! +${res.earned} ❄️ Qor parcha hamyoningizga tushdi!`);
    }
  };

  const handleQuestAction = (quest: MotherQuest) => {
    hapticSelect();
    if (quest.id === "first_advice_post") {
      setComposerOpen(true);
    } else if (quest.id === "complete_profile") {
      onOpenEditProfile();
    } else if (quest.id === "verify_telegram_phone") {
      onOpenVerifyPhone();
    }
  };

  const handlePickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError("");
    if (!file.type.startsWith("image/")) {
      setFormError("Faqat rasm faylini tanlang (JPG, PNG, WebP).");
      return;
    }
    setUploadingImg(true);
    try {
      const compressed = await compressPostImage(file);
      setImageUrl(compressed);
      hapticImpact("light");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Rasmni yuklab bo‘lmadi.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (title.trim().length < 5) {
      setFormError("Sarlavha kamida 5 ta belgidan iborat bo‘lishi kerak.");
      hapticNotify("error");
      return;
    }
    if (content.trim().length < 20) {
      setFormError("Maslahat matni kamida 20 ta belgidan iborat bo‘lsin.");
      hapticNotify("error");
      return;
    }

    const res = publishMotherPost({
      user,
      category,
      title,
      content,
      imageUrl: imageUrl || null,
    });
    setState(res.state);
    setTitle("");
    setContent("");
    setImageUrl("");
    setComposerOpen(false);
    hapticNotify("success");
    fireWinterCelebration();
    showRewardToast(`Post joylandi! Foydali maslahatingiz uchun +${res.bonusSnowflakes} ❄️ olindi!`);
  };

  return (
    <section className="space-y-4">
      {/* LIVE REWARD BANNER */}
      <AnimatePresence>
        {rewardBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl blossom-hero px-4 py-3 text-xs font-extrabold text-white shadow-lg flex items-center gap-2"
          >
            <Snowflake className="w-4 h-4 shrink-0 text-amber-200" />
            <span>{rewardBanner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* USEFUL MOTHER STATUS & POST CTA CARD */}
      <div className="card-surface winter-card-frost rounded-[26px] p-4 space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1 rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary)]">
              <Award className="w-3 h-3" />
              <span>{rank.title}</span>
            </div>
            <h2 className="mt-1.5 text-sm font-extrabold">Foydali Ona Missiyalari</h2>
            <p className="text-[11px] text-[var(--app-muted)]">
              Vazifalarni bajaring va maslahat ulashib ❄️ Qor parcha yig‘ing
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="text-sm font-extrabold text-[var(--app-primary)]">
              {state.impactPoints} ball
            </div>
            <div className="text-[10px] text-[var(--app-muted)]">{myPostsCount} ta post</div>
          </div>
        </div>

        {/* Rank Progress Bar */}
        {rank.nextTitle && rank.nextAt && (
          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-semibold text-[var(--app-muted)]">
              <span>Keyingi maqom: {rank.nextTitle}</span>
              <span>
                {state.impactPoints}/{rank.nextAt} ball
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full soft-surface">
              <div
                className="h-full rounded-full bg-[var(--app-primary)] transition-all duration-500"
                style={{ width: `${rank.progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Primary Post Upload CTA */}
        <button
          type="button"
          onClick={() => {
            hapticImpact("medium");
            setComposerOpen(true);
          }}
          className="w-full flex items-center justify-center gap-2 rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white active:scale-[0.98] transition"
        >
          <Feather className="w-4 h-4" />
          <span>Foydali maslahat posti yuklash (+25 ❄️)</span>
        </button>
      </div>

      {/* QUESTS LIST (EARN SNOWFLAKES) */}
      <div className="card-surface rounded-[26px] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-[var(--app-primary)]" />
            <h3 className="text-xs font-extrabold">Qor parcha vazifalari</h3>
          </div>
          {claimableCount > 0 && (
            <span className="rounded-full bg-[var(--app-primary)]/15 px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary)]">
              {claimableCount} ta mukofot tayyor
            </span>
          )}
        </div>

        <div className="space-y-2.5">
          {quests.map((q) => (
            <div
              key={q.id}
              className={`rounded-2xl p-3 flex items-center justify-between gap-2.5 transition ${
                q.isReady && !q.isClaimed
                  ? "soft-surface ring-1 ring-[var(--app-primary)]/35"
                  : "soft-surface opacity-90"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold truncate">{q.title}</span>
                </div>
                <div className="text-[10.5px] text-[var(--app-muted)] line-clamp-1">
                  {q.subtitle}
                </div>
                <div className="mt-1 inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--app-muted)]">
                  <span className="text-[var(--app-primary)]">+{q.rewardSnowflakes} ❄️</span>
                  <span>•</span>
                  <span>{q.progressText}</span>
                </div>
              </div>

              {q.isClaimed ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-sage)]/15 px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-sage)] shrink-0">
                  <CheckCircle2 className="w-3 h-3" /> Olindi
                </span>
              ) : q.isReady ? (
                <button
                  type="button"
                  onClick={() => handleClaimQuest(q)}
                  className="rounded-full ink-button px-3 py-1.5 text-[10.5px] font-extrabold shrink-0 active:scale-95 transition"
                >
                  +{q.rewardSnowflakes} ❄️ Olish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleQuestAction(q)}
                  className="rounded-full card-surface px-2.5 py-1.5 text-[10px] font-bold text-[var(--app-muted)] shrink-0 active:scale-95 transition"
                >
                  Bajarish
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* COMMUNITY ADVICE POSTS FEED */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[var(--app-primary)]" />
            <h3 className="text-xs font-extrabold">Onalar tajribasi va postlar</h3>
          </div>
          <div className="inline-flex rounded-full card-surface p-0.5 text-[10px] font-extrabold">
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setFeedFilter("all");
              }}
              className={`rounded-full px-2.5 py-1 transition ${
                feedFilter === "all"
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                  : "text-[var(--app-muted)]"
              }`}
            >
              Barchasi ({state.posts.length})
            </button>
            <button
              type="button"
              onClick={() => {
                hapticSelect();
                setFeedFilter("mine");
              }}
              className={`rounded-full px-2.5 py-1 transition ${
                feedFilter === "mine"
                  ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                  : "text-[var(--app-muted)]"
              }`}
            >
              Meniki ({myPostsCount})
            </button>
          </div>
        </div>

        {visiblePosts.length === 0 ? (
          <div className="card-surface rounded-[24px] p-6 text-center space-y-2">
            <div className="text-2xl">🌷</div>
            <div className="text-xs font-extrabold">Hali post joylamadingiz</div>
            <p className="text-[11px] text-[var(--app-muted)]">
              Ilk foydali maslahatingizni yozing va +25 ❄️ Qor parcha oling!
            </p>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="mt-1 inline-flex items-center gap-1 rounded-full ink-button px-4 py-2 text-[11px] font-extrabold"
            >
              <Plus className="w-3.5 h-3.5" /> Post yozish
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visiblePosts.map((post) => (
              <article key={post.id} className="card-surface rounded-[24px] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {post.authorPhoto ? (
                      <img
                        src={post.authorPhoto}
                        alt={post.authorName}
                        className="h-9 w-9 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full blossom-hero text-xs font-extrabold text-white">
                        {post.authorName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{post.authorName}</div>
                      <div className="text-[10px] text-[var(--app-muted)] truncate">
                        {post.authorNick ? `@${post.authorNick} • ` : ""}
                        {new Date(post.createdAt).toLocaleDateString("uz-UZ")}
                      </div>
                    </div>
                  </div>

                  <span className="rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-bold text-[var(--app-primary)] shrink-0">
                    {post.category}
                  </span>
                </div>

                <h4 className="text-xs font-extrabold leading-snug">{post.title}</h4>
                <p className="text-[11.5px] leading-relaxed text-[var(--app-muted)] whitespace-pre-line">
                  {post.content}
                </p>

                {post.imageUrl && (
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    className="w-full max-h-56 rounded-2xl object-cover"
                  />
                )}

                <div className="flex items-center justify-between pt-1 border-t border-[var(--app-border-subtle)]">
                  <button
                    type="button"
                    onClick={() => {
                      hapticImpact("light");
                      setState(toggleCommunityPostLike(post.id));
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold transition active:scale-95 ${
                      post.likedByMe
                        ? "bg-[var(--app-primary)]/15 text-[var(--app-primary)]"
                        : "soft-surface text-[var(--app-muted)]"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? "fill-current" : ""}`} />
                    <span>Foydali ({post.likes})</span>
                  </button>

                  {post.isMine && (
                    <button
                      type="button"
                      onClick={() => {
                        hapticImpact("light");
                        setState(deleteCommunityPost(post.id));
                      }}
                      aria-label="Postni o‘chirish"
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--app-muted)] hover:text-red-400 px-2 py-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> O‘chirish
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* POST COMPOSER MODAL */}
      <AnimatePresence>
        {composerOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm p-3">
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-md max-h-[90vh] overflow-y-auto auth-glass-shell winter-card-frost rounded-[32px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold">Foydali maslahat posti</h2>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    Tajribangizni ulashing va +25 ❄️ Qor parcha oling
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setComposerOpen(false)}
                  aria-label="Yopish"
                  className="flex h-9 w-9 items-center justify-center rounded-full soft-surface text-[var(--app-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handlePublishPost} noValidate className="space-y-3">
                {/* Category Chips */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[var(--app-muted)]">Mavzu</div>
                  <div className="flex flex-wrap gap-1.5">
                    {COMMUNITY_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          hapticSelect();
                          setCategory(cat);
                        }}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          category === cat
                            ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)]"
                            : "soft-surface text-[var(--app-muted)]"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Title */}
                <div className="auth-input-glass rounded-2xl">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Sarlavha (masalan: Chaqaloqni tinchlantirish usuli)"
                    className="w-full bg-transparent px-3.5 py-3 text-xs font-semibold outline-none"
                  />
                </div>

                {/* Content */}
                <div className="auth-input-glass rounded-2xl">
                  <textarea
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Boshqa onalar uchun foydali tajribangizni batafsil yozing..."
                    className="w-full bg-transparent px-3.5 py-3 text-xs font-medium outline-none resize-none"
                  />
                </div>

                {/* Optional Photo Upload */}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePickImage}
                  className="hidden"
                />

                {imageUrl ? (
                  <div className="relative">
                    <img
                      src={imageUrl}
                      alt="Post rasmi"
                      className="w-full max-h-44 rounded-2xl object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImageUrl("")}
                      aria-label="Rasmni olib tashlash"
                      className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingImg}
                    onClick={() => fileRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl soft-surface py-2.5 text-xs font-bold text-[var(--app-muted)] active:scale-[0.98] transition"
                  >
                    <ImagePlus className="w-4 h-4 text-[var(--app-primary)]" />
                    <span>{uploadingImg ? "Rasm siqilmoqda..." : "Rasm biriktirish (ixtiyoriy)"}</span>
                  </button>
                )}

                {formError && (
                  <div className="rounded-2xl bg-red-500/12 border border-red-500/20 px-3.5 py-2.5 text-[11px] font-bold text-red-400">
                    {formError}
                  </div>
                )}

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="flex-1 rounded-full soft-surface py-3 text-xs font-extrabold text-[var(--app-muted)]"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={uploadingImg}
                    className="flex-[1.6] rounded-full blossom-hero specular-rim py-3 text-xs font-extrabold text-white active:scale-95 transition"
                  >
                    Joylashtirish (+25 ❄️)
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
