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
  ChevronRight,
} from "lucide-react";
import { UserProfile } from "@/lib/types";
import {
  buildMotherQuests,
  claimMotherQuest,
  COMMUNITY_CATEGORIES,
  CommunityCategory,
  CommunityPost,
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
import { loadSnowflakeWallet, snowflakesToUzs, SnowflakeHistoryItem } from "@/lib/snowflakeStore";
import { syncUserProfileAndWalletToCloud } from "@/lib/firebaseStore";
import { formatUZS } from "@/lib/api";

interface Props {
  user: UserProfile;
  onOpenEditProfile: () => void;
  onOpenVerifyPhone: () => void;
  onNavigateToPlanner?: () => void;
  onOpenSnowflakeHistory?: () => void;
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

export function UsefulMotherPanel({
  user,
  onOpenEditProfile,
  onOpenVerifyPhone,
  onNavigateToPlanner,
  onOpenSnowflakeHistory,
}: Props) {
  const [state, setState] = useState<CommunityState>(() => loadCommunityState());
  const [snowHistory, setSnowHistory] = useState<SnowflakeHistoryItem[]>(
    () => loadSnowflakeWallet().history
  );
  const [feedFilter, setFeedFilter] = useState<"all" | "mine">("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [allQuestsOpen, setAllQuestsOpen] = useState(false);
  const [readingPost, setReadingPost] = useState<CommunityPost | null>(null);
  const [rewardBanner, setRewardBanner] = useState("");
  const [warningBanner, setWarningBanner] = useState("");
  const postsSectionRef = useRef<HTMLDivElement | null>(null);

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
    setSnowHistory(loadSnowflakeWallet().history);
    const syncComm = () => setState(loadCommunityState());
    const syncSnow = () => setSnowHistory(loadSnowflakeWallet().history);
    window.addEventListener("onalar-community-updated", syncComm);
    window.addEventListener("onalar-snowflake-updated", syncSnow);
    return () => {
      window.removeEventListener("onalar-community-updated", syncComm);
      window.removeEventListener("onalar-snowflake-updated", syncSnow);
    };
  }, []);

  const quests = useMemo(() => buildMotherQuests(state, user), [state, user]);
  const activeQuests = useMemo(() => quests.filter((q) => !q.isClaimed), [quests]);
  const claimedCount = quests.length - activeQuests.length;
  const claimableCount = useMemo(
    () => quests.filter((q) => q.isReady && !q.isClaimed).length,
    [quests]
  );

  const rank = useMemo(() => getContributorRank(state.impactPoints), [state.impactPoints]);
  const myPostsCount = useMemo(() => state.posts.filter((p) => p.isMine).length, [state.posts]);
  const visiblePosts = useMemo(
    () => (feedFilter === "mine" ? state.posts.filter((p) => p.isMine) : state.posts),
    [state.posts, feedFilter]
  );

  const showRewardToast = (msg: string) => {
    setWarningBanner("");
    setRewardBanner(msg);
    setTimeout(() => setRewardBanner(""), 3000);
  };

  const showWarningToast = (msg: string) => {
    setRewardBanner("");
    setWarningBanner(msg);
    setTimeout(() => setWarningBanner(""), 3400);
  };

  const handleClaimQuest = (quest: MotherQuest) => {
    if (quest.isClaimed) return;
    if (!quest.isReady) {
      hapticNotify("warning");
      showWarningToast(
        `Oldin vazifani bajaring: «${quest.title}» bajarilgach +${quest.rewardSnowflakes} ❄️ beriladi!`
      );
      return;
    }
    const res = claimMotherQuest(quest);
    if (res.ok) {
      setState(res.state);
      const latestWallet = loadSnowflakeWallet();
      setSnowHistory(latestWallet.history);
      void syncUserProfileAndWalletToCloud(user, latestWallet, res.state);
      hapticNotify("success");
      fireWinterCelebration();
      showRewardToast(`+${res.earned} Qor parcha hamyoningizga tushdi!`);
    } else if (res.error) {
      hapticNotify("warning");
      showWarningToast(res.error);
    }
  };

  const handleQuestAction = (quest: MotherQuest) => {
    hapticNotify("warning");
    showWarningToast(
      `Oldin vazifani bajaring: «${quest.title}» — shundan so‘ng +${quest.rewardSnowflakes} ❄️ olasiz!`
    );
    setAllQuestsOpen(false);
    if (quest.id === "first_advice_post") {
      setComposerOpen(true);
    } else if (quest.id === "complete_profile") {
      onOpenEditProfile();
    } else if (quest.id === "verify_telegram_phone") {
      onOpenVerifyPhone();
    } else if (quest.id === "support_mothers" || quest.id === "daily_useful_checkin") {
      postsSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (quest.id === "planner_task_done") {
      onNavigateToPlanner?.();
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
    const latestWallet = loadSnowflakeWallet();
    setSnowHistory(latestWallet.history);
    void syncUserProfileAndWalletToCloud(user, latestWallet, res.state);
    setTitle("");
    setContent("");
    setImageUrl("");
    setComposerOpen(false);
    hapticNotify("success");
    fireWinterCelebration();
    showRewardToast(`Post joylandi! +${res.bonusSnowflakes} Qor parcha olindi!`);
  };

  const handleToggleLike = (postId: string) => {
    hapticImpact("light");
    const nextState = toggleCommunityPostLike(postId);
    setState(nextState);
    if (readingPost && readingPost.id === postId) {
      const refreshed = nextState.posts.find((p) => p.id === postId) || null;
      setReadingPost(refreshed);
    }
  };

  const handleDeletePost = (postId: string) => {
    hapticImpact("light");
    const nextState = deleteCommunityPost(postId);
    setState(nextState);
    if (readingPost?.id === postId) setReadingPost(null);
  };

  const carouselQuests = activeQuests.length > 0 ? activeQuests : quests.slice(0, 3);

  return (
    <section className="space-y-3.5">
      {/* LIVE REWARD & REQUIREMENT WARNING TOASTS */}
      <AnimatePresence>
        {rewardBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl blossom-hero px-3.5 py-2.5 text-xs font-extrabold text-white shadow-lg flex items-center gap-2"
          >
            <Snowflake className="w-4 h-4 shrink-0 text-amber-200" />
            <span>{rewardBanner}</span>
          </motion.div>
        )}
        {warningBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="rounded-2xl bg-amber-500/18 border border-amber-400/40 px-3.5 py-2.5 text-xs font-extrabold text-amber-300 shadow-lg flex items-center gap-2"
          >
            <Flame className="w-4 h-4 shrink-0 text-amber-300" />
            <span>{warningBanner}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMPACT BENTO: FOYDALI ONA RANK + QUICK POST BUTTON */}
      <div className="card-surface rounded-[26px] p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold text-[var(--app-primary)]">
              <Award className="w-3.5 h-3.5" />
              <span>{rank.title}</span>
              <span className="text-[var(--app-muted)] font-semibold">
                • {state.impactPoints} ball
              </span>
            </div>
            <div className="text-[13px] font-extrabold leading-snug">
              Tajribangizni ulashing va +25 ❄️ oling
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => {
              hapticImpact("medium");
              setComposerOpen(true);
            }}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full blossom-hero specular-rim px-3.5 py-2.5 text-[11px] font-extrabold text-white shadow-md"
          >
            <Feather className="w-3.5 h-3.5" />
            <span>Post +25</span>
          </motion.button>
        </div>

        {rank.nextTitle && rank.nextAt && (
          <div className="flex items-center gap-2.5">
            <div className="h-2 flex-1 overflow-hidden rounded-full soft-surface">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(6, rank.progress)}%` }}
                transition={{ duration: 0.7, ease: "easeOut" }}
                className="h-full rounded-full blossom-hero"
              />
            </div>
            <span className="text-[10px] font-bold text-[var(--app-muted)] shrink-0 tabular-nums">
              {rank.nextTitle} ({state.impactPoints}/{rank.nextAt})
            </span>
          </div>
        )}
      </div>

      {/* COMPACT HORIZONTAL SWIPE QUESTS CAROUSEL */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <Flame className="w-3.5 h-3.5 text-[var(--app-primary)]" />
            <h3 className="text-xs font-extrabold">Qor parcha vazifalari</h3>
            <span className="rounded-full soft-surface px-2 py-0.5 text-[10px] font-bold text-[var(--app-muted)]">
              {claimedCount}/{quests.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              hapticSelect();
              setAllQuestsOpen(true);
            }}
            className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
          >
            <span>{claimableCount > 0 ? `${claimableCount} tayyor` : "Barchasi"}</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2">
          {carouselQuests.map((q) => (
            <motion.div
              key={q.id}
              whileTap={{ scale: 0.97 }}
              className={`relative overflow-hidden snap-start shrink-0 w-[238px] card-surface rounded-[26px] p-4 flex flex-col justify-between gap-3.5 ${
                q.isReady && !q.isClaimed
                  ? "ring-1 ring-[var(--app-primary)]/50 shadow-[0_14px_30px_-14px_rgba(240,126,165,0.48)]"
                  : ""
              }`}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-20 w-20 rounded-full bg-[var(--app-primary)]/14 blur-xl"
              />

              <div className="relative space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--app-primary)]/16 px-2.5 py-1 text-[10.5px] font-extrabold text-[var(--app-primary)]">
                    <Snowflake className="w-3 h-3" /> +{q.rewardSnowflakes}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-bold ${
                      q.isReady && !q.isClaimed
                        ? "text-emerald-400"
                        : "text-[var(--app-muted)]"
                    }`}
                  >
                    {q.isReady && !q.isClaimed && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    )}
                    <span>{q.progressText}</span>
                  </span>
                </div>
                <div className="text-[13px] font-extrabold leading-snug line-clamp-2">
                  {q.title}
                </div>
              </div>

              {q.isClaimed ? (
                <div className="relative inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--app-sage)]/16 py-2.5 text-[11px] font-extrabold text-[var(--app-sage)]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Olindi
                </div>
              ) : q.isReady ? (
                <button
                  type="button"
                  onClick={() => handleClaimQuest(q)}
                  className="relative w-full rounded-full blossom-hero specular-rim py-2.5 text-[11.5px] font-extrabold text-white shadow-md active:scale-95 transition"
                >
                  +{q.rewardSnowflakes} Qor olish
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleQuestAction(q)}
                  className="relative w-full rounded-full soft-surface py-2.5 text-[11.5px] font-extrabold text-[var(--app-ink)] active:scale-95 transition"
                >
                  Bajarish →
                </button>
              )}
            </motion.div>
          ))}
        </div>
      </div>

      {/* COMPACT SNOWFLAKE HISTORY LEDGER CARD */}
      {snowHistory.length > 0 && (
        <div className="card-surface rounded-[26px] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Snowflake className="w-4 h-4 text-[var(--app-primary)]" />
              <h3 className="text-[13px] font-extrabold">Qor parcha istoriyasi</h3>
            </div>
            {onOpenSnowflakeHistory && (
              <button
                type="button"
                onClick={() => {
                  hapticSelect();
                  onOpenSnowflakeHistory();
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
              >
                <span>Barchasi ({snowHistory.length})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-2">
            {snowHistory.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2.5 rounded-2xl soft-surface px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <div className="text-[11.5px] font-bold truncate">{item.reason}</div>
                  <div className="text-[9.5px] text-[var(--app-muted)]">
                    {new Date(item.createdAt).toLocaleString("uz-UZ")}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div
                    className={`text-[11.5px] font-extrabold ${
                      item.delta > 0 ? "text-[var(--app-sage)]" : "text-[var(--app-primary)]"
                    }`}
                  >
                    {item.delta > 0 ? `+${item.delta}` : item.delta} ❄️
                  </div>
                  <div className="text-[9.5px] font-semibold text-[var(--app-muted)]">
                    {item.delta > 0 ? "+" : "-"}
                    {formatUZS(snowflakesToUzs(Math.abs(item.delta)))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COMPACT HORIZONTAL SWIPE POSTS CAROUSEL */}
      <div ref={postsSectionRef} className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[var(--app-primary)]" />
            <h3 className="text-[13px] font-extrabold">Onalar tajribasi</h3>
          </div>

          <div className="inline-flex rounded-full card-surface p-1 text-[10.5px] font-extrabold">
            {(
              [
                ["all", `Barchasi (${state.posts.length})`],
                ["mine", `Meniki (${myPostsCount})`],
              ] as const
            ).map(([k, lbl]) => {
              const active = feedFilter === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    hapticSelect();
                    setFeedFilter(k);
                  }}
                  className={`relative rounded-full px-3 py-1 transition-colors ${
                    active ? "text-[var(--app-ink-contrast)]" : "text-[var(--app-muted)]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="communityFeedPill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[var(--app-ink)] shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{lbl}</span>
                </button>
              );
            })}
          </div>
        </div>

        {visiblePosts.length === 0 ? (
          <div className="card-surface rounded-[26px] p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold">Hali post joylamadingiz</div>
              <div className="text-[10.5px] text-[var(--app-muted)]">
                Ilk maslahatingiz uchun +25 Qor parcha oling
              </div>
            </div>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="shrink-0 inline-flex items-center gap-1 rounded-full blossom-hero px-3.5 py-2 text-[11px] font-extrabold text-white"
            >
              <Plus className="w-3.5 h-3.5" /> Yozish
            </button>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2">
            {visiblePosts.map((post) => (
              <motion.article
                key={post.id}
                whileTap={{ scale: 0.985 }}
                className="relative overflow-hidden snap-start shrink-0 w-[276px] card-surface rounded-[26px] p-4 flex flex-col justify-between gap-3"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-10 h-24 w-24 rounded-full bg-[var(--app-primary)]/12 blur-2xl"
                />

                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    hapticSelect();
                    setReadingPost(post);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setReadingPost(post);
                  }}
                  className="relative space-y-2.5 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {post.authorPhoto ? (
                        <img
                          src={post.authorPhoto}
                          alt={post.authorName}
                          className="h-8 w-8 rounded-full object-cover ring-2 ring-[var(--app-primary)]/30 shrink-0"
                        />
                      ) : (
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full blossom-hero text-[11px] font-extrabold text-white shadow-sm">
                          {post.authorName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-[12px] font-extrabold truncate">{post.authorName}</div>
                        <div className="text-[10px] text-[var(--app-muted)] truncate">
                          {post.authorNick ? `@${post.authorNick}` : "OnaGo a’zosi"}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-full bg-[var(--app-primary)]/14 px-2.5 py-1 text-[10px] font-extrabold text-[var(--app-primary)] shrink-0">
                      {post.category}
                    </span>
                  </div>

                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      className="w-full h-28 rounded-2xl object-cover"
                    />
                  )}

                  <h4 className="text-[13px] font-extrabold leading-snug line-clamp-2">
                    {post.title}
                  </h4>
                  <p className="text-[11.5px] leading-relaxed text-[var(--app-muted)] line-clamp-2">
                    {post.content}
                  </p>
                </div>

                <div className="relative flex items-center justify-between pt-2.5 border-t border-[var(--app-border-subtle)]">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.88 }}
                    onClick={() => handleToggleLike(post.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-extrabold transition ${
                      post.likedByMe
                        ? "bg-[var(--app-primary)]/18 text-[var(--app-primary)]"
                        : "soft-surface text-[var(--app-muted)]"
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${post.likedByMe ? "fill-current" : ""}`} />
                    <span>{post.likes}</span>
                  </motion.button>

                  <button
                    type="button"
                    onClick={() => {
                      hapticSelect();
                      setReadingPost(post);
                    }}
                    className="rounded-full soft-surface px-3 py-1.5 text-[11px] font-extrabold text-[var(--app-primary)] active:scale-95 transition"
                  >
                    O‘qish →
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </div>

      {/* ALL QUESTS BOTTOM SHEET */}
      <AnimatePresence>
        {allQuestsOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm p-3">
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-md max-h-[85vh] overflow-y-auto auth-glass-shell winter-card-frost rounded-[30px] p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold">Barcha vazifalar</h2>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    {claimedCount} / {quests.length} bajarildi • Qor parcha yig‘ing
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAllQuestsOpen(false)}
                  aria-label="Yopish"
                  className="flex h-8 w-8 items-center justify-center rounded-full soft-surface text-[var(--app-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {quests.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl soft-surface p-3 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold truncate">{q.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[10px] font-bold text-[var(--app-muted)]">
                        <span className="inline-flex items-center gap-0.5 text-[var(--app-primary)]">
                          <Snowflake className="w-3 h-3" /> +{q.rewardSnowflakes}
                        </span>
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
                        className="rounded-full ink-button px-3 py-1.5 text-[10.5px] font-extrabold shrink-0"
                      >
                        +{q.rewardSnowflakes} Olish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleQuestAction(q)}
                        className="rounded-full card-surface px-2.5 py-1.5 text-[10px] font-bold text-[var(--app-muted)] shrink-0"
                      >
                        Bajarish
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* POST READER SHEET */}
      <AnimatePresence>
        {readingPost && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm p-3">
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="w-full max-w-md max-h-[88vh] overflow-y-auto auth-glass-shell winter-card-frost rounded-[30px] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {readingPost.authorPhoto ? (
                    <img
                      src={readingPost.authorPhoto}
                      alt={readingPost.authorName}
                      className="h-9 w-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full blossom-hero text-xs font-extrabold text-white">
                      {readingPost.authorName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{readingPost.authorName}</div>
                    <div className="text-[10px] text-[var(--app-muted)] truncate">
                      {readingPost.authorNick ? `@${readingPost.authorNick} • ` : ""}
                      {new Date(readingPost.createdAt).toLocaleDateString("uz-UZ")}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReadingPost(null)}
                  aria-label="Yopish"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full soft-surface text-[var(--app-muted)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <span className="inline-block rounded-full soft-surface px-2.5 py-0.5 text-[10px] font-extrabold text-[var(--app-primary)]">
                {readingPost.category}
              </span>

              <h3 className="text-sm font-extrabold leading-snug">{readingPost.title}</h3>

              {readingPost.imageUrl && (
                <img
                  src={readingPost.imageUrl}
                  alt={readingPost.title}
                  className="w-full max-h-60 rounded-2xl object-cover"
                />
              )}

              <p className="text-xs leading-relaxed text-[var(--app-muted)] whitespace-pre-line">
                {readingPost.content}
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-[var(--app-border-subtle)]">
                <button
                  type="button"
                  onClick={() => handleToggleLike(readingPost.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition active:scale-95 ${
                    readingPost.likedByMe
                      ? "bg-[var(--app-primary)]/15 text-[var(--app-primary)]"
                      : "soft-surface text-[var(--app-muted)]"
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${readingPost.likedByMe ? "fill-current" : ""}`} />
                  <span>Foydali ({readingPost.likes})</span>
                </button>

                {readingPost.isMine && (
                  <button
                    type="button"
                    onClick={() => handleDeletePost(readingPost.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-red-400 px-2 py-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> O‘chirish
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
                    Tajribangizni ulashing va +25 Qor parcha oling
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

                <div className="auth-input-glass rounded-2xl">
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Sarlavha (masalan: Chaqaloqni tinchlantirish usuli)"
                    className="w-full bg-transparent px-3.5 py-3 text-xs font-semibold outline-none"
                  />
                </div>

                <div className="auth-input-glass rounded-2xl">
                  <textarea
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="Boshqa onalar uchun foydali tajribangizni batafsil yozing..."
                    className="w-full bg-transparent px-3.5 py-3 text-xs font-medium outline-none resize-none"
                  />
                </div>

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
                    Joylashtirish (+25 Qor)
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
