import { awardCustomSnowflakes, loadSnowflakeWallet } from "./snowflakeStore";
import { UserProfile } from "./types";

export type CommunityCategory =
  | "Tarbiya"
  | "Salomatlik"
  | "Oshxona"
  | "Uyda daromad"
  | "O‘zim uchun"
  | "Layfxak";

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
  "Tarbiya",
  "Salomatlik",
  "Oshxona",
  "Uyda daromad",
  "O‘zim uchun",
  "Layfxak",
];

export interface CommunityPost {
  id: string;
  authorName: string;
  authorNick?: string | null;
  authorPhoto?: string | null;
  isMine: boolean;
  category: CommunityCategory;
  title: string;
  content: string;
  imageUrl?: string | null;
  likes: number;
  likedByMe: boolean;
  createdAt: string;
}

export interface MotherQuest {
  id: string;
  title: string;
  subtitle: string;
  rewardSnowflakes: number;
  kind: "once" | "daily";
  progressText: string;
  isReady: boolean;
  isClaimed: boolean;
}

export interface CommunityState {
  posts: CommunityPost[];
  claimedOnceIds: string[];
  claimedDailyMap: Record<string, string>; // questId -> YYYY-MM-DD
  likesGivenCount: number;
  impactPoints: number;
}

const STORAGE_KEY = "onalar_community_v1";

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const SEED_POSTS: CommunityPost[] = [
  {
    id: "seed-1",
    authorName: "Dilnoza Karimova",
    authorNick: "dilnoza_ona",
    authorPhoto: null,
    isMine: false,
    category: "Tarbiya",
    title: "Kechki uyqudan oldin 10 daqiqalik «shukrona suhbati»",
    content:
      "Har kech bolalarim bilan uxlashdan oldin 'Bugun seni nima xursand qildi?' deb so‘rayman. 2 haftadan beri injiqlik kamayib, o‘zlari xotirjam uxlab qolishyapti.",
    imageUrl: null,
    likes: 28,
    likedByMe: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
  {
    id: "seed-2",
    authorName: "Shahnoza Tursunova",
    authorNick: "shahnoza_home",
    authorPhoto: null,
    isMine: false,
    category: "Layfxak",
    title: "Qishki kiyimlarni tartibli saqlash uchun 3 daqiqalik usul",
    content:
      "Har bir farzandga alohida rangli savatcha qo‘ydim: shapka, qo‘lqop va sharf bitta joyda turadi. Ertalab bog‘chaga chiqish 2 baravar tezlashdi!",
    imageUrl: null,
    likes: 19,
    likedByMe: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
  },
  {
    id: "seed-3",
    authorName: "Mohira Alimova",
    authorNick: "mohira_craft",
    authorPhoto: null,
    isMine: false,
    category: "Uyda daromad",
    title: "Telefonda Canva orqali ilk 5 ta buyurtmamni qanday oldim?",
    content:
      "Kechqurun bola uxlagandan keyin 1 soat vaqt ajratib, Instagram do‘konlar uchun storis shablonlari tayyorladim. Boshlash uchun qo‘rqmaslik eng muhimi ekan.",
    imageUrl: null,
    likes: 41,
    likedByMe: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
  },
];

export function loadCommunityState(): CommunityState {
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as CommunityState;
        if (Array.isArray(parsed.posts)) {
          return {
            posts: parsed.posts,
            claimedOnceIds: Array.isArray(parsed.claimedOnceIds) ? parsed.claimedOnceIds : [],
            claimedDailyMap: parsed.claimedDailyMap || {},
            likesGivenCount: Number(parsed.likesGivenCount || 0),
            impactPoints: Number(parsed.impactPoints || 0),
          };
        }
      } catch {
        // fallback to default
      }
    }
  }
  return {
    posts: SEED_POSTS,
    claimedOnceIds: [],
    claimedDailyMap: {},
    likesGivenCount: 0,
    impactPoints: 20,
  };
}

export function saveCommunityState(state: CommunityState) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event("onalar-community-updated"));
  }
}

export function getContributorRank(impactPoints: number): {
  title: string;
  nextTitle: string | null;
  nextAt: number | null;
  progress: number;
} {
  if (impactPoints >= 350) {
    return { title: "OnaGo Elchisi", nextTitle: null, nextAt: null, progress: 100 };
  }
  if (impactPoints >= 150) {
    return {
      title: "Ilhomlantiruvchi ona",
      nextTitle: "OnaGo Elchisi",
      nextAt: 350,
      progress: Math.min(100, Math.round(((impactPoints - 150) / 200) * 100)),
    };
  }
  if (impactPoints >= 50) {
    return {
      title: "Foydali ona",
      nextTitle: "Ilhomlantiruvchi ona",
      nextAt: 150,
      progress: Math.min(100, Math.round(((impactPoints - 50) / 100) * 100)),
    };
  }
  return {
    title: "Boshlovchi ona",
    nextTitle: "Foydali ona",
    nextAt: 50,
    progress: Math.min(100, Math.round((impactPoints / 50) * 100)),
  };
}

export function buildMotherQuests(state: CommunityState, user: UserProfile): MotherQuest[] {
  const today = todayKey();
  const myPostsCount = state.posts.filter((p) => p.isMine).length;
  const hasAvatarAndNick = Boolean(user.photo_url && user.username);
  const isPhoneVerified = Boolean(user.is_phone_verified);

  // Check real completed tasks in today's planner (onalar_mother_planner_v1)
  let plannerDoneCount = 0;
  let readArticlesCount = 0;
  if (typeof window !== "undefined") {
    try {
      const rawPlanner = localStorage.getItem("onalar_mother_planner_v1");
      if (rawPlanner) {
        const parsed = JSON.parse(rawPlanner) as Record<string, { status?: string }[]>;
        const todayTasks = Array.isArray(parsed[today]) ? parsed[today] : [];
        plannerDoneCount = todayTasks.filter((t) => t.status === "completed").length;
      }
      const rawRead = JSON.parse(localStorage.getItem("onago_read_articles_v1") || "[]");
      if (Array.isArray(rawRead)) readArticlesCount = rawRead.length;
    } catch {
      // ignore
    }
  }

  const wallet = loadSnowflakeWallet();
  const hasDailyCheckin = wallet.lastCheckinDate === today;
  const hasAnyUsefulActivity =
    plannerDoneCount >= 1 ||
    state.likesGivenCount >= 1 ||
    myPostsCount >= 1 ||
    readArticlesCount >= 1;

  const isClaimedOnce = (id: string) => state.claimedOnceIds.includes(id);
  const isClaimedToday = (id: string) => state.claimedDailyMap[id] === today;

  const quests: MotherQuest[] = [
    {
      id: "daily_useful_checkin",
      title: "Kunlik foydali ona faolligi",
      subtitle: "Bugun 1 ta reja bajaring, maqola o‘qing yoki postga ❤️ bosing",
      rewardSnowflakes: 10,
      kind: "daily",
      progressText: isClaimedToday("daily_useful_checkin")
        ? "Bugun olindi"
        : hasAnyUsefulActivity
        ? "Tayyor"
        : "0/1 faollik",
      isReady: hasAnyUsefulActivity,
      isClaimed: isClaimedToday("daily_useful_checkin"),
    },
    {
      id: "first_advice_post",
      title: "Ilk foydali maslahat postini joylang",
      subtitle: "O‘z tajribangizni boshqa onalar bilan ulashing",
      rewardSnowflakes: 25,
      kind: "once",
      progressText: `${Math.min(1, myPostsCount)}/1 post`,
      isReady: myPostsCount >= 1,
      isClaimed: isClaimedOnce("first_advice_post"),
    },
    {
      id: "complete_profile",
      title: "Profil rasmi va @nickingizni sozlang",
      subtitle: "Boshqa onalar sizni chiroyli profil orqali tanisin",
      rewardSnowflakes: 15,
      kind: "once",
      progressText: hasAvatarAndNick ? "Bajarildi" : "Rasm + @nick kerak",
      isReady: hasAvatarAndNick,
      isClaimed: isClaimedOnce("complete_profile"),
    },
    {
      id: "verify_telegram_phone",
      title: "Telegram raqamingizni tasdiqlang",
      subtitle: "Profil xavfsizligi va ishonch nishoniga ega bo‘ling",
      rewardSnowflakes: 20,
      kind: "once",
      progressText: isPhoneVerified ? "Tasdiqlangan" : "Tasdiqlash kerak",
      isReady: isPhoneVerified,
      isClaimed: isClaimedOnce("verify_telegram_phone"),
    },
    {
      id: "support_mothers",
      title: "2 ta ona postini qo‘llab-quvvatlang",
      subtitle: "Foydali postlarga ❤️ bosing va ilhom ulashing",
      rewardSnowflakes: 10,
      kind: "daily",
      progressText: `${Math.min(2, state.likesGivenCount)}/2 yurakcha`,
      isReady: state.likesGivenCount >= 2,
      isClaimed: isClaimedToday("support_mothers"),
    },
    {
      id: "planner_task_done",
      title: "Haftanomada 1 ta vazifani yakunlang",
      subtitle: hasDailyCheckin
        ? "Kundalik tartib + qor parcha bonusi"
        : "O‘zingiz va farzandingiz uchun 1 ta rejani bajaring",
      rewardSnowflakes: 15,
      kind: "daily",
      progressText: plannerDoneCount >= 1 ? "Bajarildi" : "0/1 vazifa",
      isReady: plannerDoneCount >= 1,
      isClaimed: isClaimedToday("planner_task_done"),
    },
  ];

  // Sort: claimable first, then pending, then claimed
  return quests.sort((a, b) => {
    const score = (q: MotherQuest) => (q.isClaimed ? 2 : q.isReady ? 0 : 1);
    return score(a) - score(b);
  });
}

export function claimMotherQuest(
  quest: MotherQuest
): { ok: boolean; state: CommunityState; earned: number; error?: string } {
  const state = loadCommunityState();
  const today = todayKey();

  if (!quest.isReady) {
    return {
      ok: false,
      state,
      earned: 0,
      error: "Oldin vazifani bajaring! Shundan so‘ng Qor parchani olishingiz mumkin.",
    };
  }

  if (quest.kind === "once") {
    if (state.claimedOnceIds.includes(quest.id)) {
      return { ok: false, state, earned: 0 };
    }
    state.claimedOnceIds.push(quest.id);
  } else {
    if (state.claimedDailyMap[quest.id] === today) {
      return { ok: false, state, earned: 0 };
    }
    state.claimedDailyMap[quest.id] = today;
  }

  state.impactPoints += quest.rewardSnowflakes;
  saveCommunityState(state);
  awardCustomSnowflakes(quest.rewardSnowflakes, `Vazifa: ${quest.title} ❄️`);
  return { ok: true, state, earned: quest.rewardSnowflakes };
}

export function publishMotherPost(params: {
  user: UserProfile;
  category: CommunityCategory;
  title: string;
  content: string;
  imageUrl?: string | null;
}): { post: CommunityPost; state: CommunityState; bonusSnowflakes: number } {
  const state = loadCommunityState();
  const authorName =
    `${params.user.first_name || ""} ${params.user.last_name || ""}`.trim() || "Aziz ona";

  const post: CommunityPost = {
    id: `post-${Date.now()}`,
    authorName,
    authorNick: params.user.username || null,
    authorPhoto: params.user.photo_url || null,
    isMine: true,
    category: params.category,
    title: params.title.trim(),
    content: params.content.trim(),
    imageUrl: params.imageUrl || null,
    likes: 1,
    likedByMe: true,
    createdAt: new Date().toISOString(),
  };

  state.posts = [post, ...state.posts];
  state.impactPoints += 30;
  saveCommunityState(state);

  const bonusSnowflakes = 25;
  awardCustomSnowflakes(bonusSnowflakes, `Foydali maslahat posti: "${post.title.slice(0, 28)}" ❄️`);

  return { post, state, bonusSnowflakes };
}

export function toggleCommunityPostLike(postId: string): CommunityState {
  const state = loadCommunityState();
  state.posts = state.posts.map((p) => {
    if (p.id !== postId) return p;
    const nextLiked = !p.likedByMe;
    if (nextLiked) state.likesGivenCount += 1;
    return {
      ...p,
      likedByMe: nextLiked,
      likes: Math.max(0, p.likes + (nextLiked ? 1 : -1)),
    };
  });
  saveCommunityState(state);
  return state;
}

export function deleteCommunityPost(postId: string): CommunityState {
  const state = loadCommunityState();
  state.posts = state.posts.filter((p) => p.id !== postId);
  saveCommunityState(state);
  return state;
}
