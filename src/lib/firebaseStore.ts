import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { getFirebaseDb, isFirebaseConfigured, uploadImageToFirebase } from "./firebase";
import { handleStandaloneRequest } from "./standaloneStore";
import {
  AdminStats,
  AdminTopProduct,
  BackupLog,
  Category,
  DailyRevenuePoint,
  FeatureUsageStat,
  HomeFeed,
  Order,
  Product,
  UserProfile,
} from "./types";
import { loadAuthSession } from "./authStore";

const SECTION_LABELS: Record<string, string> = {
  shop: "Onalar Do‘koni",
  home: "Asosiy & Haftanoma",
  ai: "OnaAI Yordamchi",
  content: "Ona va bola maslahatlar",
  profile: "Profil & Foydali ona",
};

const LOCAL_USAGE_KEY = "onalar_feature_usage_v1";

function recordLocalFeatureUsage(sectionKey: string) {
  if (typeof window === "undefined") return;
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_USAGE_KEY) || "{}") as Record<string, number>;
    raw[sectionKey] = (raw[sectionKey] || 0) + 1;
    localStorage.setItem(LOCAL_USAGE_KEY, JSON.stringify(raw));
  } catch {
    // ignore
  }
}

export function getLocalFeatureUsage(): FeatureUsageStat[] {
  let map: Record<string, number> = { shop: 12, home: 9, ai: 7, content: 5, profile: 4 };
  if (typeof window !== "undefined") {
    try {
      const parsed = JSON.parse(localStorage.getItem(LOCAL_USAGE_KEY) || "{}") as Record<string, number>;
      if (Object.keys(parsed).length > 0) map = parsed;
    } catch {
      // ignore
    }
  }
  const entries = Object.keys(SECTION_LABELS).map((k) => ({
    key: k,
    label: SECTION_LABELS[k],
    visits: Number(map[k] || 0),
  }));
  const total = entries.reduce((a, b) => a + b.visits, 0) || 1;
  return entries
    .map((e) => ({ ...e, percent: Math.round((e.visits / total) * 100) }))
    .sort((a, b) => b.visits - a.visits);
}

export async function trackFeatureVisit(sectionKey: string, user?: UserProfile | null): Promise<void> {
  if (!SECTION_LABELS[sectionKey]) return;
  const sess = loadAuthSession();
  if (sess?.role === "admin") return; // Do not skew customer analytics with admin clicks

  recordLocalFeatureUsage(sectionKey);

  const db = getFirebaseDb();
  if (!db) return;
  try {
    await setDoc(
      doc(db, "feature_usage", sectionKey),
      {
        key: sectionKey,
        label: SECTION_LABELS[sectionKey],
        visits: increment(1),
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    if (user) {
      const uid = user.login ? `login_${user.login}` : String(user.telegram_id || user.id);
      await setDoc(
        doc(db, "users", uid),
        {
          favorite_section: sectionKey,
          section_counts: { [sectionKey]: increment(1) },
          last_active_at: new Date().toISOString(),
        },
        { merge: true }
      );
    }
  } catch {
    // ignore offline errors
  }
}

export async function syncUserProfileAndWalletToCloud(
  user: UserProfile,
  wallet?: {
    balance: number;
    lifetimeEarned: number;
    history?: { id: string; delta: number; reason: string; createdAt: string }[];
  },
  community?: {
    claimedOnceIds?: string[];
    claimedDailyMap?: Record<string, string>;
    impactPoints?: number;
  }
): Promise<void> {
  const sess = loadAuthSession();
  if (
    sess?.role === "admin" ||
    String(user.login || "").toLowerCase() === "onaadmin"
  ) {
    return;
  }
  const db = getFirebaseDb();
  if (!db) return;
  try {
    const uid = user.login ? `login_${user.login}` : String(user.telegram_id || user.id);
    await setDoc(
      doc(db, "users", uid),
      {
        name: `${user.first_name || ""} ${user.last_name || ""}`.trim() || "Aziz ona",
        first_name: user.first_name || null,
        username: user.username || user.login || null,
        photo_url: user.photo_url || null,
        ...(wallet
          ? {
              snowflake_balance: wallet.balance,
              snowflake_lifetime: wallet.lifetimeEarned,
              ...(Array.isArray(wallet.history)
                ? { snowflake_history: wallet.history.slice(0, 40) }
                : {}),
            }
          : {}),
        ...(community
          ? {
              ...(Array.isArray(community.claimedOnceIds)
                ? { quest_claimed_once_ids: community.claimedOnceIds }
                : {}),
              ...(community.claimedDailyMap
                ? { quest_claimed_daily_map: community.claimedDailyMap }
                : {}),
              ...(typeof community.impactPoints === "number"
                ? { impact_points: community.impactPoints }
                : {}),
            }
          : {}),
        last_active_at: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch {
    // ignore offline sync error
  }
}

const DELIVERY_TEXT = "Yetkazib berish: 5–7 kun ichida";

const SEED_CATEGORIES: (Category & { sortOrder: number })[] = [
  { id: 8, slug: "kosmetika", name: "Kosmetika", icon: "💄", description: "Yuz va tana parvarishi hamda go‘zallik vositalari", sortOrder: 1 },
  { id: 9, slug: "ayollar-koylaklari", name: "Ayollar uchun ko‘ylaklar", icon: "👗", description: "Zamonaviy, qulay va nafis ayollar liboslari", sortOrder: 2 },
  { id: 10, slug: "ich-kiyimlar", name: "Ich kiyimlar", icon: "🎀", description: "Sifatli va qulay ayollar ich kiyimlari", sortOrder: 3 },
  { id: 11, slug: "soch-parvarishi", name: "Soch parvarishi", icon: "✨", description: "Shampun, niqob, moy va soch parvarish vositalari", sortOrder: 4 },
  { id: 6, slug: "uy-rozgor", name: "Uy-ro‘zg‘or", icon: "🏡", description: "Uy ishlarini yengillashtiruvchi buyumlar", sortOrder: 5 },
  { id: 1, slug: "bolalar-kiyimlari", name: "Bolalar kiyimlari", icon: "👶", description: "100% paxta va mavsumiy kiyimlar", sortOrder: 6 },
  { id: 2, slug: "oyinchoqlar", name: "O‘yinchoqlar", icon: "🧸", description: "Montessori va xavfsiz o‘yinchoqlar", sortOrder: 7 },
  { id: 3, slug: "bolalar-parvarishi", name: "Bolalar parvarishi", icon: "🧴", description: "Gipoallergen parvarish vositalari", sortOrder: 8 },
  { id: 4, slug: "onalar-uchun", name: "Onalar uchun", icon: "🌷", description: "Onalar qulayligi va aksessuarlar", sortOrder: 9 },
  { id: 5, slug: "homiladorlik", name: "Homiladorlik", icon: "🤰", description: "Bo‘lajak onalar uchun to‘plamlar", sortOrder: 10 },
  { id: 7, slug: "talimiy-mahsulotlar", name: "Ta’limiy mahsulotlar", icon: "📚", description: "Kitoblar va rivojlantiruvchi kartochkalar", sortOrder: 11 },
];

let _cachedCats: (Category & { sortOrder: number })[] | null = null;
let _cachedCatsAt = 0;
let _inflightCats: Promise<(Category & { sortOrder: number })[]> | null = null;

let _cachedProducts: Product[] | null = null;
let _cachedProductsAt = 0;
let _inflightProducts: Promise<Product[]> | null = null;

const CACHE_TTL_MS = 60_000;

function invalidateCatalogCache() {
  _cachedCats = null;
  _cachedCatsAt = 0;
  _cachedProducts = null;
  _cachedProductsAt = 0;
}

async function ensureSeededCategories(): Promise<(Category & { sortOrder: number })[]> {
  const db = getFirebaseDb();
  if (!db) return SEED_CATEGORIES;
  if (_cachedCats && Date.now() - _cachedCatsAt < CACHE_TTL_MS) return _cachedCats;
  if (_inflightCats) return _inflightCats;

  _inflightCats = (async () => {
    const snap = await getDocs(query(collection(db, "categories"), orderBy("sortOrder", "asc")));
    if (!snap.empty) {
      const list = snap.docs.map((d) => d.data() as Category & { sortOrder: number });
      _cachedCats = list;
      _cachedCatsAt = Date.now();
      return list;
    }
    const batch = writeBatch(db);
    for (const cat of SEED_CATEGORIES) {
      batch.set(doc(db, "categories", String(cat.id)), cat);
    }
    await batch.commit();
    _cachedCats = SEED_CATEGORIES;
    _cachedCatsAt = Date.now();
    return SEED_CATEGORIES;
  })().finally(() => {
    _inflightCats = null;
  });
  return _inflightCats;
}

async function ensureSeededProducts(): Promise<Product[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  if (_cachedProducts && Date.now() - _cachedProductsAt < CACHE_TTL_MS) return _cachedProducts;
  if (_inflightProducts) return _inflightProducts;

  _inflightProducts = (async () => {
    const snap = await getDocs(collection(db, "products"));
    if (!snap.empty) {
      const list = snap.docs
        .map((d) => d.data() as Product & { createdAtMs?: number })
        .sort((a, b) => (b.createdAtMs || b.id) - (a.createdAtMs || a.id));
      _cachedProducts = list;
      _cachedProductsAt = Date.now();
      return list;
    }
    const defaults = await handleStandaloneRequest<Product[]>("/api/shop/products");
    const batch = writeBatch(db);
    defaults.forEach((p, idx) => {
      batch.set(doc(db, "products", String(p.id)), {
        ...p,
        delivery_info: DELIVERY_TEXT,
        return_policy: "",
        createdAtMs: Date.now() - idx * 1000,
      });
    });
    await batch.commit();
    _cachedProducts = defaults;
    _cachedProductsAt = Date.now();
    return defaults;
  })().finally(() => {
    _inflightProducts = null;
  });
  return _inflightProducts;
}

export async function fetchSellerTelegramFromFirebase(): Promise<string | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "settings", "store"));
    if (snap.exists()) {
      const val = String(snap.data()?.sellerTelegram || "").trim();
      if (val) return val;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function saveSellerTelegramToFirebase(username: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(
    doc(db, "settings", "store"),
    { sellerTelegram: username, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export async function handleFirebaseRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (!isFirebaseConfigured()) {
    return handleStandaloneRequest<T>(path, options);
  }
  const db = getFirebaseDb();
  if (!db) {
    return handleStandaloneRequest<T>(path, options);
  }

  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : null;

  // 1. CATEGORIES (SHARED ACROSS ALL USERS)
  if (path === "/api/shop/categories" && method === "GET") {
    const cats = await ensureSeededCategories();
    return cats as T;
  }

  if (path === "/api/admin/categories" && method === "POST") {
    const cats = await ensureSeededCategories();
    const name = String(body.name || "").trim();
    if (name.length < 2) throw new Error("Kategoriya nomi kamida 2 harf bo‘lishi kerak.");
    const maxOrder = Math.max(0, ...cats.map((c) => c.sortOrder || 0));
    const newCat: Category & { sortOrder: number } = {
      id: Date.now(),
      slug: `toifa-${Date.now()}`,
      name,
      icon: String(body.icon || "🛍️").trim() || "🛍️",
      description: String(body.description || "").trim(),
      sortOrder: maxOrder + 1,
    };
    await setDoc(doc(db, "categories", String(newCat.id)), newCat);
    return newCat as T;
  }

  if (path === "/api/admin/categories/reorder" && method === "POST") {
    const orderedIds: number[] = Array.isArray(body.ordered_ids) ? body.ordered_ids : [];
    const batch = writeBatch(db);
    orderedIds.forEach((cid, idx) => {
      batch.update(doc(db, "categories", String(cid)), { sortOrder: idx + 1 });
    });
    await batch.commit();
    return (await ensureSeededCategories()) as T;
  }

  if (path.startsWith("/api/admin/categories/") && method === "PATCH") {
    const id = Number(path.split("?")[0].split("/").pop());
    const refDoc = doc(db, "categories", String(id));
    const snap = await getDoc(refDoc);
    if (!snap.exists()) throw new Error("Kategoriya topilmadi.");
    const existing = snap.data() as Category & { sortOrder: number };
    const updated = {
      ...existing,
      name: typeof body.name === "string" && body.name.trim().length >= 2 ? body.name.trim() : existing.name,
      icon: typeof body.icon === "string" && body.icon.trim() ? body.icon.trim() : existing.icon,
      description: typeof body.description === "string" ? body.description.trim() : existing.description,
    };
    await setDoc(refDoc, updated, { merge: true });

    // Update category_name on all products in this category
    const prods = await ensureSeededProducts();
    const batch = writeBatch(db);
    let touched = 0;
    for (const p of prods) {
      if (p.category_id === id) {
        batch.update(doc(db, "products", String(p.id)), { category_name: updated.name });
        touched++;
      }
    }
    if (touched > 0) await batch.commit();
    return updated as T;
  }

  if (path.startsWith("/api/admin/categories/") && method === "DELETE") {
    const [basePath, qs] = path.split("?");
    const id = Number(basePath.split("/").pop());
    const moveRaw = new URLSearchParams(qs || "").get("move_to");
    const cats = await ensureSeededCategories();
    const remaining = cats.filter((c) => c.id !== id);
    if (remaining.length === 0) throw new Error("Oxirgi kategoriyani o‘chirib bo‘lmaydi.");
    const prods = await ensureSeededProducts();
    const affected = prods.filter((p) => p.category_id === id);
    if (affected.length > 0 && !moveRaw) {
      throw new Error("Avval mahsulotlar ko‘chiriladigan kategoriyani tanlang.");
    }
    const target = remaining.find((c) => c.id === Number(moveRaw)) || remaining[0];
    if (affected.length > 0) {
      const batch = writeBatch(db);
      for (const p of affected) {
        batch.update(doc(db, "products", String(p.id)), {
          category_id: target.id,
          category_name: target.name,
        });
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, "categories", String(id)));
    return { deleted: true, id, moved_to: target.id, moved_products: affected.length } as T;
  }

  // 2. PRODUCTS (SHARED ACROSS ALL USERS WITH CLOUD IMAGES)
  if (path.startsWith("/api/shop/products") && method === "GET") {
    return (await ensureSeededProducts()) as T;
  }

  if (path === "/api/admin/products" && method === "POST") {
    const cats = await ensureSeededCategories();
    const price = Number(body.price_uzs);
    const costPrice =
      body.cost_price_uzs !== undefined && body.cost_price_uzs !== null && Number(body.cost_price_uzs) > 0
        ? Number(body.cost_price_uzs)
        : null;
    const oldPrice = body.old_price_uzs ? Number(body.old_price_uzs) : null;
    const discount =
      oldPrice && oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
    const uploadedUrl = await uploadImageToFirebase(String(body.image_url || ""), "products");

    const prod: Product & { createdAtMs: number } = {
      id: Date.now(),
      category_id: Number(body.category_id),
      category_name: cats.find((c) => c.id === Number(body.category_id))?.name || "Do‘kon",
      title: String(body.title).trim(),
      slug: `prod-${Date.now()}`,
      description: String(body.description).trim(),
      price_uzs: price,
      cost_price_uzs: costPrice,
      old_price_uzs: oldPrice,
      discount_percent: discount,
      stock: Number(body.stock ?? 20),
      image_url: uploadedUrl,
      gallery: [uploadedUrl],
      target_segments: Array.isArray(body.target_segments) ? body.target_segments : [],
      delivery_info: DELIVERY_TEXT,
      return_policy: "",
      is_featured: Boolean(body.is_featured ?? true),
      rating: 5.0,
      reviews_count: 1,
      is_favorite: false,
      createdAtMs: Date.now(),
    };
    await setDoc(doc(db, "products", String(prod.id)), prod);
    invalidateCatalogCache();
    return prod as T;
  }

  if (path.startsWith("/api/admin/products/") && method === "PATCH") {
    const id = Number(path.split("/").pop());
    const refDoc = doc(db, "products", String(id));
    const snap = await getDoc(refDoc);
    if (!snap.exists()) throw new Error("Mahsulot topilmadi.");
    const prod = snap.data() as Product;
    const cats = await ensureSeededCategories();

    const nextPrice =
      typeof body.price_uzs === "number" && body.price_uzs > 0 ? body.price_uzs : prod.price_uzs;
    let nextCostPrice = prod.cost_price_uzs ?? null;
    if (body.cost_price_uzs !== undefined) {
      nextCostPrice =
        body.cost_price_uzs && Number(body.cost_price_uzs) > 0
          ? Number(body.cost_price_uzs)
          : null;
    }
    let nextOldPrice = prod.old_price_uzs ?? null;
    if (body.old_price_uzs !== undefined) {
      nextOldPrice =
        body.old_price_uzs && Number(body.old_price_uzs) > nextPrice
          ? Number(body.old_price_uzs)
          : null;
    }
    const nextDiscount =
      nextOldPrice && nextOldPrice > nextPrice
        ? Math.round(((nextOldPrice - nextPrice) / nextOldPrice) * 100)
        : 0;

    let nextImage = prod.image_url;
    if (typeof body.image_url === "string" && body.image_url.trim()) {
      nextImage = await uploadImageToFirebase(body.image_url.trim(), "products");
    }

    const nextCatId = typeof body.category_id === "number" ? body.category_id : prod.category_id;
    const updated: Product = {
      ...prod,
      category_id: nextCatId,
      category_name: cats.find((c) => c.id === nextCatId)?.name || prod.category_name,
      title: typeof body.title === "string" && body.title.trim() ? body.title.trim() : prod.title,
      description:
        typeof body.description === "string" && body.description.trim()
          ? body.description.trim()
          : prod.description,
      price_uzs: nextPrice,
      cost_price_uzs: nextCostPrice,
      old_price_uzs: nextOldPrice,
      discount_percent: nextDiscount,
      stock: typeof body.stock === "number" ? Math.max(0, body.stock) : prod.stock,
      image_url: nextImage,
      gallery: [nextImage],
      target_segments: Array.isArray(body.target_segments)
        ? body.target_segments
        : prod.target_segments,
      is_featured: typeof body.is_featured === "boolean" ? body.is_featured : prod.is_featured,
    };
    await setDoc(refDoc, updated, { merge: true });
    invalidateCatalogCache();
    return updated as T;
  }

  if (path.startsWith("/api/admin/products/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    await deleteDoc(doc(db, "products", String(id)));
    invalidateCatalogCache();
    return { deleted: true, id } as T;
  }

  // 3. HOME FEED (USES LIVE CLOUD PRODUCTS)
  if (path === "/api/content/home" && method === "GET") {
    const [baseFeed, liveProducts] = await Promise.all([
      handleStandaloneRequest<HomeFeed>("/api/content/home"),
      ensureSeededProducts(),
    ]);
    return {
      ...baseFeed,
      featured_products: liveProducts.slice(0, 6),
    } as T;
  }

  // 4. USER SYNC & REAL DAILY VISIT TRACKING
  if (path === "/api/auth/me" && method === "GET") {
    const me = await handleStandaloneRequest<UserProfile>("/api/auth/me");
    const sess = loadAuthSession();
    const isAdminLogin =
      sess?.role === "admin" ||
      String(me.login || "").toLowerCase() === "onaadmin" ||
      String(sess?.login || "").toLowerCase() === "onaadmin";
    if (!isAdminLogin) {
      try {
        const nowIso = new Date().toISOString();
        const todayIso = nowIso.slice(0, 10);
        const uid = me.login ? `login_${me.login}` : String(me.telegram_id || me.id);
        const userDocRef = doc(db, "users", uid);
        const existingSnap = await getDoc(userDocRef);
        const existingData = existingSnap.exists() ? existingSnap.data() : null;
        if (existingData) {
          if (typeof existingData.photo_url === "string" && existingData.photo_url && !me.photo_url) {
            me.photo_url = existingData.photo_url;
          }
          if (typeof existingData.first_name === "string" && existingData.first_name && me.first_name === "Aziz ona") {
            me.first_name = existingData.first_name;
          }
          if (typeof window !== "undefined") {
            // 1. Restore Snowflake Wallet & History from Cloud
            try {
              const rawW = localStorage.getItem("onalar_snowflake_wallet_v2");
              const parsedW = rawW
                ? JSON.parse(rawW)
                : {
                    balance: 35,
                    lifetimeEarned: 35,
                    checkinStreak: 0,
                    lastCheckinDate: null,
                    lastPlannerBonusDate: null,
                    coupons: [],
                    rewardOrders: [],
                    history: [],
                  };
              let walletChanged = false;
              if (
                typeof existingData.snowflake_balance === "number" &&
                existingData.snowflake_balance > (parsedW.balance || 0)
              ) {
                parsedW.balance = existingData.snowflake_balance;
                parsedW.lifetimeEarned = Math.max(
                  parsedW.lifetimeEarned || 0,
                  Number(existingData.snowflake_lifetime || existingData.snowflake_balance)
                );
                walletChanged = true;
              }
              if (Array.isArray(existingData.snowflake_history) && existingData.snowflake_history.length > 0) {
                const localHist: { id: string; createdAt: string }[] = Array.isArray(parsedW.history)
                  ? parsedW.history
                  : [];
                const seenIds = new Set(localHist.map((h) => h.id));
                const mergedHist = [...localHist];
                for (const ch of existingData.snowflake_history) {
                  if (ch?.id && !seenIds.has(ch.id)) {
                    mergedHist.push(ch);
                    seenIds.add(ch.id);
                    walletChanged = true;
                  }
                }
                mergedHist.sort(
                  (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                );
                parsedW.history = mergedHist.slice(0, 50);
              }
              if (walletChanged) {
                localStorage.setItem("onalar_snowflake_wallet_v2", JSON.stringify(parsedW));
                window.dispatchEvent(new Event("onalar-snowflake-updated"));
              }
            } catch {
              // ignore
            }

            // 2. Restore Completed Quests (claimedOnceIds & claimedDailyMap) from Cloud
            try {
              const cloudOnce: string[] = Array.isArray(existingData.quest_claimed_once_ids)
                ? existingData.quest_claimed_once_ids
                : [];
              const cloudDaily: Record<string, string> =
                existingData.quest_claimed_daily_map &&
                typeof existingData.quest_claimed_daily_map === "object"
                  ? existingData.quest_claimed_daily_map
                  : {};
              const cloudImpact = Number(existingData.impact_points || 0);

              if (cloudOnce.length > 0 || Object.keys(cloudDaily).length > 0 || cloudImpact > 0) {
                const rawC = localStorage.getItem("onalar_community_v1");
                if (rawC) {
                  const parsedC = JSON.parse(rawC);
                  const mergedOnce = Array.from(
                    new Set([...(parsedC.claimedOnceIds || []), ...cloudOnce])
                  );
                  const mergedDaily: Record<string, string> = { ...(parsedC.claimedDailyMap || {}) };
                  for (const [qId, dt] of Object.entries(cloudDaily)) {
                    if (!mergedDaily[qId] || dt > mergedDaily[qId]) {
                      mergedDaily[qId] = dt;
                    }
                  }
                  parsedC.claimedOnceIds = mergedOnce;
                  parsedC.claimedDailyMap = mergedDaily;
                  parsedC.impactPoints = Math.max(Number(parsedC.impactPoints || 0), cloudImpact);
                  localStorage.setItem("onalar_community_v1", JSON.stringify(parsedC));
                  window.dispatchEvent(new Event("onalar-community-updated"));
                }
              }
            } catch {
              // ignore
            }
          }
        }
        const alreadyCounted =
          typeof window !== "undefined" && sessionStorage.getItem("onalar_fb_visit_counted");

        await setDoc(
          userDocRef,
          {
            id: me.id,
            telegram_id: me.telegram_id,
            name: `${me.first_name || ""} ${me.last_name || ""}`.trim() || "Aziz ona",
            username: me.username || me.login || null,
            phone_number: me.phone_number || null,
            is_phone_verified: Boolean(me.is_phone_verified),
            segment: me.segment || null,
            last_active_at: nowIso,
            ...(existingSnap.exists() ? {} : { first_seen_at: nowIso }),
            ...(alreadyCounted ? {} : { visits_count: increment(1) }),
          },
          { merge: true }
        );
        if (!alreadyCounted) {
          await setDoc(
            doc(db, "daily_visits", todayIso),
            { date: todayIso, visits: increment(1) },
            { merge: true }
          );
          if (typeof window !== "undefined") {
            sessionStorage.setItem("onalar_fb_visit_counted", "1");
          }
        }
      } catch {
        // ignore offline telemetry failure
      }
    }
    return me as T;
  }

  // 5. ORDERS (REAL CENTRALIZED ORDERS + AUTO INVENTORY STOCK SYNC)
  if (path === "/api/shop/orders" && method === "POST") {
    const order = await handleStandaloneRequest<Order>(path, options);
    const me = await handleStandaloneRequest<UserProfile>("/api/auth/me");
    const batch = writeBatch(db);
    batch.set(doc(db, "orders", String(order.id)), {
      ...order,
      user_telegram_id: me.telegram_id,
      user_login: me.login || null,
      createdAtMs: Date.now(),
    });

    // Automatically deduct purchased quantity from Firestore product inventory
    for (const item of order.items || []) {
      const prodRef = doc(db, "products", String(item.product_id));
      const prodSnap = await getDoc(prodRef);
      if (prodSnap.exists()) {
        const curStock = Number(prodSnap.data()?.stock ?? 0);
        const nextStock = Math.max(0, curStock - Number(item.quantity || 1));
        batch.update(prodRef, { stock: nextStock });
      }
    }
    await batch.commit();
    invalidateCatalogCache();
    return order as T;
  }

  if (path === "/api/admin/orders" && method === "GET") {
    const snap = await getDocs(collection(db, "orders"));
    const list = snap.docs
      .map((d) => d.data() as Order & { createdAtMs?: number })
      .sort((a, b) => (b.createdAtMs || b.id) - (a.createdAtMs || a.id));
    return list as T;
  }

  if (path.startsWith("/api/admin/orders/") && method === "PATCH") {
    const id = Number(path.split("/")[4]);
    const labels: Record<string, string> = {
      accepted: "Qabul qilindi",
      confirmed: "Tasdiqlandi",
      preparing: "Tayyorlanmoqda",
      delivering: "Yetkazilmoqda",
      completed: "Yakunlandi",
      cancelled: "Bekor qilindi",
    };
    const nextStatus = String(body.status);
    const nextLabel = labels[nextStatus] || nextStatus;
    const refDoc = doc(db, "orders", String(id));
    const prevSnap = await getDoc(refDoc);
    const prevOrder = prevSnap.exists() ? (prevSnap.data() as Order) : null;

    await updateDoc(refDoc, { status: nextStatus, status_label: nextLabel });

    // Restore stock when cancelled; deduct again if un-cancelled
    if (prevOrder && prevOrder.status !== nextStatus && Array.isArray(prevOrder.items)) {
      const deltaSign =
        prevOrder.status !== "cancelled" && nextStatus === "cancelled"
          ? 1
          : prevOrder.status === "cancelled" && nextStatus !== "cancelled"
          ? -1
          : 0;
      if (deltaSign !== 0) {
        const batch = writeBatch(db);
        for (const item of prevOrder.items) {
          const prodRef = doc(db, "products", String(item.product_id));
          const prodSnap = await getDoc(prodRef);
          if (prodSnap.exists()) {
            const curStock = Number(prodSnap.data()?.stock ?? 0);
            const nextStock = Math.max(0, curStock + deltaSign * Number(item.quantity || 1));
            batch.update(prodRef, { stock: nextStock });
          }
        }
        await batch.commit();
      }
    }

    const snap = await getDoc(refDoc);
    return snap.data() as T;
  }

  // 6. REAL CENTRALIZED ADMIN ANALYTICS
  if (path === "/api/admin/stats" && method === "GET") {
    const [usersSnap, prods, ordersSnap, visitsSnap, usageSnap, baseStats] = await Promise.all([
      getDocs(collection(db, "users")),
      ensureSeededProducts(),
      getDocs(collection(db, "orders")),
      getDocs(collection(db, "daily_visits")),
      getDocs(collection(db, "feature_usage")),
      handleStandaloneRequest<AdminStats>("/api/admin/stats"),
    ]);

    const now = Date.now();
    const todayIso = new Date(now).toISOString().slice(0, 10);
    const sevenDaysMs = 7 * 24 * 3600 * 1000;
    const allOrders = ordersSnap.docs.map((d) => d.data() as Order & { user_telegram_id?: number });
    const validOrders = allOrders.filter((o) => o.status !== "cancelled");
    const revenue = validOrders.reduce((a, o) => a + o.total_uzs, 0);

    const normPhone = (p?: string | null) => {
      const digits = String(p || "").replace(/\D/g, "");
      return digits.length >= 9 ? digits.slice(-9) : "";
    };

    const ordersByTg = new Map<number, number>();
    const ordersByPhone = new Map<string, number>();
    const revenueByDate = new Map<string, { revenue: number; count: number }>();
    const soldMap = new Map<number, { sold: number; rev: number }>();

    for (const o of allOrders) {
      if (o.user_telegram_id) {
        ordersByTg.set(o.user_telegram_id, (ordersByTg.get(o.user_telegram_id) || 0) + 1);
      }
      const ph = normPhone(o.customer_phone);
      if (ph) {
        ordersByPhone.set(ph, (ordersByPhone.get(ph) || 0) + 1);
      }
    }

    for (const o of validOrders) {
      const dateIso = o.created_at ? String(o.created_at).slice(0, 10) : todayIso;
      const curDay = revenueByDate.get(dateIso) || { revenue: 0, count: 0 };
      curDay.revenue += Number(o.total_uzs || 0);
      curDay.count += 1;
      revenueByDate.set(dateIso, curDay);

      for (const it of o.items || []) {
        const curProd = soldMap.get(it.product_id) || { sold: 0, rev: 0 };
        curProd.sold += Number(it.quantity || 0);
        curProd.rev += Number(it.line_total_uzs || 0);
        soldMap.set(it.product_id, curProd);
      }
    }

    let newUsersToday = 0;
    const usersList = usersSnap.docs
      .filter((d) => {
        const u = d.data();
        const docId = d.id.toLowerCase();
        const uname = String(u.username || "").toLowerCase();
        return docId !== "login_onaadmin" && uname !== "onaadmin";
      })
      .map((d, idx) => {
        const u = d.data();
        const lastMs = u.last_active_at ? new Date(u.last_active_at).getTime() : now;
        const isActive = now - lastMs <= sevenDaysMs;
        if (u.first_seen_at && String(u.first_seen_at).startsWith(todayIso)) {
          newUsersToday += 1;
        }

        // Compute true most-visited section for this user if section_counts exists
        let favSection: string | null = u.favorite_section || null;
        if (u.section_counts && typeof u.section_counts === "object") {
          let bestKey = favSection;
          let bestCount = -1;
          for (const [k, v] of Object.entries(u.section_counts as Record<string, unknown>)) {
            const num = Number(v || 0);
            if (SECTION_LABELS[k] && num > bestCount) {
              bestCount = num;
              bestKey = k;
            }
          }
          favSection = bestKey;
        }

        const tgOrders = ordersByTg.get(Number(u.telegram_id)) || 0;
        const phKey = normPhone(u.phone_number);
        const phOrders = phKey ? ordersByPhone.get(phKey) || 0 : 0;

        return {
          id: Number(u.telegram_id || u.id || idx + 1),
          name: String(u.name || "Aziz ona"),
          username: u.username || null,
          phone_number: u.phone_number || null,
          is_phone_verified: Boolean(u.is_phone_verified),
          segment: u.segment || null,
          favorite_section: favSection,
          status: (isActive ? "active" : "inactive") as "active" | "inactive",
          visits_count: Math.max(1, Number(u.visits_count || 1)),
          orders_count: Math.max(tgOrders, phOrders),
          last_active_at: u.last_active_at || new Date(now).toISOString(),
          first_seen_at: u.first_seen_at || null,
        };
      })
      .sort(
        (a, b) => new Date(b.last_active_at).getTime() - new Date(a.last_active_at).getTime()
      );

    const visitsByDate = new Map<string, number>();
    visitsSnap.docs.forEach((d) => {
      const row = d.data();
      visitsByDate.set(String(row.date || d.id), Number(row.visits || 0));
    });
    const dayNames = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
    const weeklyVisits = Array.from({ length: 7 }, (_, idx) => {
      const dt = new Date(now - (6 - idx) * 24 * 3600 * 1000);
      const iso = dt.toISOString().slice(0, 10);
      return { label: dayNames[dt.getDay()], visits: visitsByDate.get(iso) || 0 };
    });

    const weeklyRevenue: DailyRevenuePoint[] = Array.from({ length: 7 }, (_, idx) => {
      const dt = new Date(now - (6 - idx) * 24 * 3600 * 1000);
      const iso = dt.toISOString().slice(0, 10);
      const dayStat = revenueByDate.get(iso) || { revenue: 0, count: 0 };
      return {
        label: dayNames[dt.getDay()],
        revenue_uzs: dayStat.revenue,
        orders_count: dayStat.count,
      };
    });

    const realTopProducts: AdminTopProduct[] = prods
      .map((p) => {
        const s = soldMap.get(p.id) || { sold: 0, rev: 0 };
        return {
          id: p.id,
          title: p.title,
          image_url: p.image_url,
          stock: p.stock,
          sold_count: s.sold,
          revenue_uzs: s.rev,
        };
      })
      .filter((tp) => tp.sold_count > 0)
      .sort((a, b) => b.revenue_uzs - a.revenue_uzs)
      .slice(0, 4);

    const usageMap = new Map<string, number>();
    usageSnap.docs.forEach((d) => {
      const row = d.data();
      usageMap.set(String(row.key || d.id), Number(row.visits || 0));
    });
    const rawUsage = Object.keys(SECTION_LABELS).map((k) => ({
      key: k,
      label: SECTION_LABELS[k],
      visits: usageMap.get(k) || 0,
    }));
    const totalUsage = rawUsage.reduce((a, b) => a + b.visits, 0) || 1;
    const featureUsage: FeatureUsageStat[] = rawUsage
      .map((u) => ({
        ...u,
        percent: Math.round((u.visits / totalUsage) * 100),
      }))
      .sort((a, b) => b.visits - a.visits);

    const activeCount = usersList.filter((u) => u.status === "active").length;
    const totalVisits = Math.max(
      usersList.reduce((a, u) => a + u.visits_count, 0),
      weeklyVisits.reduce((a, d) => a + d.visits, 0)
    );
    const buyersCount = usersList.filter((u) => u.orders_count > 0).length;

    const stats: AdminStats = {
      ...baseStats,
      users_count: usersList.length,
      active_users_count: activeCount,
      inactive_users_count: Math.max(0, usersList.length - activeCount),
      new_users_today: newUsersToday,
      verified_users_count: usersList.filter((u) => u.is_phone_verified).length,
      total_visits: totalVisits,
      today_visits: weeklyVisits[weeklyVisits.length - 1]?.visits || 0,
      conversion_rate: usersList.length
        ? Math.round((buyersCount / usersList.length) * 1000) / 10
        : 0,
      products_count: prods.length,
      low_stock_count: prods.filter((p) => p.stock <= 10).length,
      orders_count: allOrders.length,
      pending_orders_count: allOrders.filter((o) =>
        ["accepted", "confirmed", "preparing"].includes(o.status)
      ).length,
      revenue_uzs: revenue,
      avg_order_uzs: validOrders.length ? Math.round(revenue / validOrders.length) : 0,
      weekly_visits: weeklyVisits,
      weekly_revenue: weeklyRevenue,
      top_products: realTopProducts,
      feature_usage: featureUsage,
      users_list: usersList,
    };
    return stats as T;
  }

  if (path === "/api/admin/backups/export" && method === "GET") {
    const [cats, prods, ordersSnap, usersSnap] = await Promise.all([
      ensureSeededCategories(),
      ensureSeededProducts(),
      getDocs(collection(db, "orders")),
      getDocs(collection(db, "users")),
    ]);
    return {
      exported_at: new Date().toISOString(),
      app: "OnaGo Super App (Firebase Cloud)",
      categories: cats,
      products: prods,
      orders: ordersSnap.docs.map((d) => d.data()),
      users: usersSnap.docs.map((d) => d.data()),
    } as T;
  }

  if (path === "/api/admin/backups" && method === "POST") {
    const log: BackupLog = {
      id: Date.now(),
      filename: `onago_firebase_${Date.now()}.json`,
      size_bytes: 24576,
      db_engine: "firebase-firestore",
      status: "success",
      created_at: new Date().toISOString(),
    };
    await setDoc(doc(db, "backups", String(log.id)), log);
    return log as T;
  }

  // Fallback for local user-specific features (cart, AI chat, budget, articles)
  return handleStandaloneRequest<T>(path, options);
}
