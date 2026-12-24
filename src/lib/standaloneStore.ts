import { getTelegramWebApp, normalizeUzPhone } from "./telegram";
import {
  ADMIN_LOGIN_ID,
  ADMIN_LOGIN_PASS,
  loadAuthSession,
  markLocalPhoneVerified,
  registerLocalAccount,
  verifyLocalAccount,
} from "./authStore";
import {
  AIChatMessage,
  AINews,
  AITool,
  AdminStats,
  Article,
  BackupLog,
  BudgetEntry,
  BudgetSummary,
  CartSummary,
  Category,
  HomeFeed,
  Order,
  Product,
  SegmentOption,
  UserProfile,
} from "./types";

const SEGMENTS: SegmentOption[] = [
  { id: "pregnant", label: "Bo'lajak ona", emoji: "🤰", desc: "Homiladorlik va tug'ruqqa tayyorgarlik" },
  { id: "0-1", label: "0–1 yoshli farzand", emoji: "👶", desc: "Chaqaloq parvarishi, uyqu va oziqlantirish" },
  { id: "1-3", label: "1–3 yoshli farzand", emoji: "🧸", desc: "Ilk qadamlar, nutq va Montessori mashg'ulotlari" },
  { id: "3-6", label: "3–6 yoshli farzand", emoji: "🎨", desc: "Bog'cha, ijodkorlik va maktabga tayyorgarlik" },
  { id: "school", label: "Maktab yoshidagi farzand", emoji: "📚", desc: "Ta'lim, kun tartibi va tarbiya" },
  { id: "adult-child", label: "18+ yoshli farzandlar onasi", emoji: "🌺", desc: "Katta farzandlar, shaxsiy hayot va yangi maqsadlar" },
  { id: "homemaker", label: "Uy bekasi va daromad", emoji: "💼", desc: "Oilaviy budjet va uyda daromad topish" },
];

const CATEGORIES: Category[] = [
  { id: 8, slug: "kosmetika", name: "Kosmetika", icon: "💄", description: "Yuz va tana parvarishi hamda go‘zallik vositalari" },
  { id: 9, slug: "ayollar-koylaklari", name: "Ayollar uchun ko‘ylaklar", icon: "👗", description: "Zamonaviy, qulay va nafis ayollar liboslari" },
  { id: 10, slug: "ich-kiyimlar", name: "Ich kiyimlar", icon: "🎀", description: "Sifatli va qulay ayollar ich kiyimlari" },
  { id: 11, slug: "soch-parvarishi", name: "Soch parvarishi", icon: "✨", description: "Shampun, niqob, moy va soch parvarish vositalari" },
  { id: 6, slug: "uy-rozgor", name: "Uy-ro‘zg‘or", icon: "🏡", description: "Uy ishlarini yengillashtiruvchi buyumlar" },
  { id: 1, slug: "bolalar-kiyimlari", name: "Bolalar kiyimlari", icon: "👶", description: "100% paxta va mavsumiy kiyimlar" },
  { id: 2, slug: "oyinchoqlar", name: "O‘yinchoqlar", icon: "🧸", description: "Montessori va xavfsiz o‘yinchoqlar" },
  { id: 3, slug: "bolalar-parvarishi", name: "Bolalar parvarishi", icon: "🧴", description: "Gipoallergen parvarish vositalari" },
  { id: 4, slug: "onalar-uchun", name: "Onalar uchun", icon: "🌷", description: "Onalar qulayligi va aksessuarlar" },
  { id: 5, slug: "homiladorlik", name: "Homiladorlik", icon: "🤰", description: "Bo‘lajak onalar uchun to‘plamlar" },
  { id: 7, slug: "talimiy-mahsulotlar", name: "Ta’limiy mahsulotlar", icon: "📚", description: "Kitoblar va rivojlantiruvchi kartochkalar" },
];

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 1,
    category_id: 1,
    category_name: "Bolalar kiyimlari",
    title: "Organik paxta bodi to'plami (3 dona)",
    slug: "organik-paxta-bodi-3",
    description: "Chaqaloqning nozik terisi uchun 100% tabiiy organik paxtadan tikilgan yumshoq bodi to'plami.",
    price_uzs: 165000,
    old_price_uzs: 210000,
    discount_percent: 21,
    stock: 20,
    image_url: "https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1522771930-78848d9293e8?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["0-1", "pregnant"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.9,
    reviews_count: 42,
    is_favorite: false,
  },
  {
    id: 2,
    category_id: 2,
    category_name: "O'yinchoqlar",
    title: "Montessori yog'och sorter va piramida",
    slug: "montessori-yogoch-sorter",
    description: "Ekologik toza tabiiy yog'ochdan yasalgan, rang va shakllarni o'rgatuvchi Montessori to'plami.",
    price_uzs: 148000,
    old_price_uzs: 185000,
    discount_percent: 20,
    stock: 18,
    image_url: "https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["1-3", "3-6"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 5.0,
    reviews_count: 64,
    is_favorite: false,
  },
  {
    id: 3,
    category_id: 3,
    category_name: "Bolalar parvarishi",
    title: "Gipoallergen chaqaloq cho'milish to'plami",
    slug: "gipoallergen-chomilish-toplami",
    description: "Ko'zni achishtirmaydigan tabiiy romashkali shampun, yumshoq gel va namlantiruvchi krem to'plami.",
    price_uzs: 135000,
    old_price_uzs: 160000,
    discount_percent: 16,
    stock: 25,
    image_url: "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["0-1", "1-3", "pregnant"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.9,
    reviews_count: 37,
    is_favorite: false,
  },
  {
    id: 4,
    category_id: 4,
    category_name: "Onalar uchun",
    title: "Ko'p funksiyali ona ryukzaki (termo cho'ntakli)",
    slug: "kop-funksiyali-ona-ryukzaki",
    description: "Bola butilkasini issiq saqlovchi 3 ta termo cho'ntak, suv o'tkazmaydigan mato va kolyaska ilgaklari bilan.",
    price_uzs: 289000,
    old_price_uzs: 350000,
    discount_percent: 17,
    stock: 14,
    image_url: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["pregnant", "0-1", "1-3"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.9,
    reviews_count: 78,
    is_favorite: false,
  },
  {
    id: 5,
    category_id: 5,
    category_name: "Homiladorlik",
    title: "U-shaklli homiladorlar uchun anatomik yostiq",
    slug: "u-shaklli-homilador-yostiq",
    description: "Bel va qorinni yumshoq qo'llab-quvvatlab, tinch uyqu beruvchi anatomik yostiq.",
    price_uzs: 265000,
    old_price_uzs: 310000,
    discount_percent: 15,
    stock: 16,
    image_url: "https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1522771739844-6a9f6d5f14af?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["pregnant", "0-1"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 5.0,
    reviews_count: 91,
    is_favorite: false,
  },
  {
    id: 6,
    category_id: 7,
    category_name: "Ta'limiy mahsulotlar",
    title: "O'zbekcha ertaklar va rivojlantiruvchi kartochkalar",
    slug: "ozbekcha-ertaklar-kartochkalar",
    description: "Yorqin illustratsiyali 40 ta so'z boyligini oshiruvchi kartochka va o'zbek tilidagi tarbiyaviy ertaklar kitobi.",
    price_uzs: 98000,
    old_price_uzs: 125000,
    discount_percent: 22,
    stock: 30,
    image_url: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["1-3", "3-6", "school"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.9,
    reviews_count: 47,
    is_favorite: false,
  },
  {
    id: 7,
    category_id: 1,
    category_name: "Bolalar kiyimlari",
    title: "Yumshoq trikotaj kombinezon (1–3 yosh)",
    slug: "yumshoq-trikotaj-kombinezon",
    description: "Kundalik sayr va uy uchun qulay, harakatni cheklamaydigan tabiiy trikotaj kombinezon. Yuvilganda shaklini yo'qotmaydi.",
    price_uzs: 195000,
    old_price_uzs: 240000,
    discount_percent: 19,
    stock: 12,
    image_url: "https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["1-3"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.8,
    reviews_count: 31,
    is_favorite: false,
  },
  {
    id: 8,
    category_id: 2,
    category_name: "O'yinchoqlar",
    title: "Magnitli 3D konstruktor (64 qism)",
    slug: "magnitli-3d-konstruktor-64",
    description: "Bolaning tasavvuri, fazoviy fikrlashi va muhandislik ko'nikmalarini oshiruvchi xavfsiz magnitli konstruktor.",
    price_uzs: 275000,
    old_price_uzs: 320000,
    discount_percent: 14,
    stock: 9,
    image_url: "https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["3-6", "school"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.9,
    reviews_count: 53,
    is_favorite: false,
  },
  {
    id: 9,
    category_id: 3,
    category_name: "Bolalar parvarishi",
    title: "Silikonli bolalar idish-tovoq to'plami",
    slug: "silikonli-bolalar-idish-toplami",
    description: "Stolga yopishib turuvchi BPA-free oziq-ovqat silikonidan tayyorlangan kosa, qoshiq, vilka va fartuk to'plami.",
    price_uzs: 159000,
    old_price_uzs: 195000,
    discount_percent: 18,
    stock: 15,
    image_url: "https://images.unsplash.com/photo-1584839404042-8bc21d240e91?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1584839404042-8bc21d240e91?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["0-1", "1-3"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: false,
    rating: 4.8,
    reviews_count: 29,
    is_favorite: false,
  },
  {
    id: 10,
    category_id: 6,
    category_name: "Uy-ro'zg'or",
    title: "Oshxona organayzer to'plami (8 dona)",
    slug: "oshxona-organayzer-8",
    description: "Don, ziravor va mahsulotlarni tartibli saqlash uchun germetik qopqoqli zamonaviy shaffof idishlar to'plami.",
    price_uzs: 189000,
    old_price_uzs: 225000,
    discount_percent: 16,
    stock: 11,
    image_url: "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80",
    gallery: ["https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=800&q=80"],
    target_segments: ["homemaker", "school", "adult-child"],
    delivery_info: "Toshkent bo'ylab 24 soatda, viloyatlarga 2-3 kunda",
    return_policy: "7 kun ichida sifat tekshiruvi bilan qaytarish kafolati",
    is_featured: true,
    rating: 4.9,
    reviews_count: 34,
    is_favorite: false,
  },
];

const INITIAL_ARTICLES: Article[] = [
  {
    id: 1,
    slug: "chaqaloq-uyqusi-va-tinch-tartib",
    title: "0–1 yoshli chaqaloqda sog'lom uyqu tartibini qanday shakllantirish mumkin?",
    summary: "Chaqaloqning tinch uxlashi uchun xona harorati, kechki marosimlar va qulay paxta kiyim tanlash bo'yicha pediatr tavsiyalari.",
    content:
      "Chaqaloq hayotining birinchi yilida uyqu miya rivojlanishi uchun hal qiluvchi ahamiyatga ega.\n\n1. Xona haroratini 20–22°C, namlikni esa 50–60% atrofida saqlang.\n2. Har kuni bir xil vaqtda iliq cho'milish va tinch allalash marosimini odat qiling.\n3. Tabiiy 100% paxta kiyimlar terini nafas oldiradi.\n\nEslatma: Har qanday uyqu buzilishi uzoq davom etsa, pediatr bilan maslahatlashing.",
    category: "Bola tarbiyasi",
    target_segments: ["0-1", "pregnant"],
    source_name: "Ona va Bola Ilmiy Markazi",
    published_at: new Date().toISOString(),
    is_expert_verified: true,
    expert_name: "Dr. Dilnoza Rustamova (Pediatr)",
    image_url: "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=800&q=80",
    linked_products: [INITIAL_PRODUCTS[0], INITIAL_PRODUCTS[2]],
    read_minutes: 4,
    views_count: 245,
    is_favorite: false,
  },
  {
    id: 2,
    slug: "montessori-usuli-uyda-15-daqiqa",
    title: "1–3 yoshli bola bilan uyda kuniga 15 daqiqa Montessori mashg'uloti",
    summary: "Qimmat kurslarsiz ham bolaning mustaqilligi, nutqi va mayda motorikasini rivojlantirishning eng samarali usullari.",
    content:
      "Montessori falsafasining asosiy qoidasi — «Menga o'zim qilishimga yordam ber».\n\n• Bolaga xavfsiz muhit yarating va tanlov imkoniyatini bering.\n• Rangli yog'och sorterlar, piramidalar va rasmli kartochkalar bilan kuniga 15 daqiqa shug'ullaning.\n• Mashg'ulot davomida telefonni chetga olib qo'ying.",
    category: "Bolalar rivojlanishi",
    target_segments: ["1-3", "3-6"],
    source_name: "Pedagogika va Rivojlanish Portali",
    published_at: new Date().toISOString(),
    is_expert_verified: true,
    expert_name: "Malika Toshmatova (Bolalar psixologi)",
    image_url: "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=800&q=80",
    linked_products: [INITIAL_PRODUCTS[1], INITIAL_PRODUCTS[5]],
    read_minutes: 5,
    views_count: 318,
    is_favorite: false,
  },
  {
    id: 3,
    slug: "uyda-ai-yordamida-daromad-topish",
    title: "Onalar uchun uyda turib telefon va AI yordamida daromad topishning 5 usuli",
    summary: "Farzand tarbiyasidan ajralmagan holda kuniga 2 soat vaqt ajratib qo'shimcha daromad topish bo'yicha amaliy qo'llanma.",
    content:
      "1. Canva va AI yordamida kichik bizneslar uchun katalog va storis dizayni.\n2. Telegram do'konlar uchun o'zbekcha matnlar (kopirayting) yozish.\n3. Bolalar uchun rivojlantiruvchi PDF varaqalar tayyorlab sotish.\n4. Onlayn do'kon operatori sifatida buyurtmalarni boshqarish.",
    category: "Uyda daromad topish",
    target_segments: ["homemaker", "3-6", "school", "1-3"],
    source_name: "Ayollar Raqamli Akademiyasi",
    published_at: new Date().toISOString(),
    is_expert_verified: true,
    expert_name: "Aziza Qodirova (Raqamli marketing eksperti)",
    image_url: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=800&q=80",
    linked_products: [],
    read_minutes: 5,
    views_count: 410,
    is_favorite: false,
  },
];

const INITIAL_TOOLS: AITool[] = [
  {
    id: 1,
    name: "Canva AI",
    category: "Dizayn va kontent",
    description: "Telefonda tayyor shablonlar bilan banner, taklifnoma va storis yasash.",
    how_it_helps_mothers: "Uyda turib kichik do'konlar uchun dizayn xizmati ko'rsatish va daromad topishda juda qulay.",
    url: "https://www.canva.com",
    is_free: true,
    uzbek_supported: true,
    icon: "🎨",
  },
  {
    id: 2,
    name: "Google Gemini",
    category: "O'zbekcha AI yordamchi",
    description: "Matn yozish, tarjima qilish, darslarni tushuntirish va reja tuzish vositasi.",
    how_it_helps_mothers: "Maktab darslarida bolalarga tushuntirish, ertak yozish va haftalik taomnoma tuzishda yordam beradi.",
    url: "https://gemini.google.com",
    is_free: true,
    uzbek_supported: true,
    icon: "✨",
  },
  {
    id: 3,
    name: "CapCut AI",
    category: "Video montaj",
    description: "Telefonda avtomatik subtitr va chiroyli videolar tayyorlash ilovasi.",
    how_it_helps_mothers: "Oila xotiralari yoki onlayn do'kon uchun mahsulot videolarini 5 daqiqada montaj qilish mumkin.",
    url: "https://www.capcut.com",
    is_free: true,
    uzbek_supported: true,
    icon: "🎬",
  },
];

const INITIAL_NEWS: AINews[] = [
  {
    id: 1,
    title_uz: "Google Gemini ilovasida Connected Apps imkoniyati bosqichma-bosqich ishga tushmoqda",
    original_title: "Bringing Connected Apps to AI Mode in Search and the Gemini app",
    source_name: "Google Official Blog",
    original_url: "https://blog.google/intl/en-in/products/bringing-connected-apps-to-ai-mode-in-search-and-the-gemini-app-in-india/",
    published_at: new Date().toISOString(),
    collected_at: new Date().toISOString(),
    summary_uz: "Google qidiruvning AI rejimi va Gemini ilovasida tashqi ilovalarni ulash imkoniyatini bosqichma-bosqich joriy etmoqda.",
    relevance_for_mothers: "Kelajakda onalar bitta so'rov orqali taqvim, xaridlar va kundalik ilovalarni ovozli boshqarishi osonlashadi.",
    verification_status: "approved",
    is_published: true,
  },
  {
    id: 2,
    title_uz: "Anthropic yangi Claude Opus 5.6 va Sonnet 5.6 modellarini e'lon qildi",
    original_title: "Introducing Claude Opus 5.6 and Sonnet 5.6",
    source_name: "Anthropic",
    original_url: "https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6",
    published_at: new Date().toISOString(),
    collected_at: new Date().toISOString(),
    summary_uz: "Anthropic matn bilan ishlash, tahlil va uzoq kontekstda aniqroq javob beruvchi yangi avlod Claude modellarini taqdim etdi.",
    relevance_for_mothers: "Onlayn ishlaydigan ayollar uchun matn yozish, tarjima va ta'limiy materiallar tayyorlash sifati yanada oshadi.",
    verification_status: "approved",
    is_published: true,
  },
];

const DEV_CALENDAR = [
  { age: "0–3 oy", segment: "0-1", milestone: "Boshni ko'tarish, tovushga burilish va onaga tabassum qilish", tip: "Har kuni qorincha ustida yotqizish mashqini 3–5 daqiqadan boshlang." },
  { age: "4–6 oy", segment: "0-1", milestone: "Ag'darilish, buyumlarni ushlash va turli tovushlar chiqarish", tip: "Yumshoq rangli shiqildoqlar va xavfsiz tish qashig'ichlar bilan o'ynang." },
  { age: "7–12 oy", segment: "0-1", milestone: "Mustaqil o'tirish, emaklash, ilk so'zlar va qo'shimcha ovqatlanish", tip: "Silikonli idishlar orqali mustaqil ovqatlanishni rag'batlantiring." },
  { age: "1–3 yosh", segment: "1-3", milestone: "Yurish, so'z boyligi, shakl va ranglarni ajratish", tip: "Montessori yog'och sorter va piramidalar bilan kuniga 15 daqiqa shug'ullaning." },
  { age: "3–6 yosh", segment: "3-6", milestone: "Mantiqiy fikrlash, harf va raqamlar, ijtimoiy muloqot", tip: "3D konstruktor va rasmli ertak kitoblari orqali tasavvurni kuchaytiring." },
];

interface LocalState {
  user: UserProfile;
  profileCustomized?: boolean;
  products: Product[];
  cart: Record<number, number>;
  orders: Order[];
  adminOrders?: Order[];
  categories?: Category[];
  categoriesV2Migrated?: boolean;
  chat: AIChatMessage[];
  budget: BudgetEntry[];
  news: AINews[];
  backups: BackupLog[];
}

const INITIAL_ADMIN_ORDERS: Order[] = [
  {
    id: 9001,
    order_number: "ON-4821",
    status: "accepted",
    status_label: "Qabul qilindi",
    payment_method: "click",
    delivery_zone: "tashkent",
    delivery_fee_uzs: 0,
    subtotal_uzs: 313000,
    discount_uzs: 0,
    total_uzs: 313000,
    customer_name: "Dilnoza Karimova",
    customer_phone: "+998901234567",
    delivery_address: "Toshkent sh., Yunusobod 11-mavze, 24-uy",
    note: "Kechki soat 18:00 gacha yetkazib bersangiz yaxshi bo‘lardi",
    created_at: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    items: [
      {
        product_id: 1,
        product_title: "Organik paxta bodi to'plami (3 dona)",
        unit_price_uzs: 165000,
        quantity: 1,
        line_total_uzs: 165000,
      },
      {
        product_id: 2,
        product_title: "Montessori yog'och sorter va piramida",
        unit_price_uzs: 148000,
        quantity: 1,
        line_total_uzs: 148000,
      },
    ],
  },
  {
    id: 9002,
    order_number: "ON-4819",
    status: "delivering",
    status_label: "Yetkazilmoqda",
    payment_method: "payme",
    delivery_zone: "tashkent",
    delivery_fee_uzs: 20000,
    subtotal_uzs: 289000,
    discount_uzs: 28900,
    total_uzs: 280100,
    customer_name: "Shahnoza Tursunova",
    customer_phone: "+998935554433",
    delivery_address: "Toshkent sh., Chilonzor 9-kvartal, 15-uy",
    note: null,
    created_at: new Date(Date.now() - 5 * 3600 * 1000).toISOString(),
    items: [
      {
        product_id: 4,
        product_title: "Ko'p funksiyali ona ryukzaki (termo cho'ntakli)",
        unit_price_uzs: 289000,
        quantity: 1,
        line_total_uzs: 289000,
      },
    ],
  },
  {
    id: 9003,
    order_number: "ON-4814",
    status: "completed",
    status_label: "Yakunlandi",
    payment_method: "cash",
    delivery_zone: "region",
    delivery_fee_uzs: 35000,
    subtotal_uzs: 265000,
    discount_uzs: 0,
    total_uzs: 300000,
    customer_name: "Mohira Alimova",
    customer_phone: "+998997778899",
    delivery_address: "Samarqand sh., Universitet xiyoboni, 42-uy",
    note: null,
    created_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString(),
    items: [
      {
        product_id: 5,
        product_title: "U-shaklli homiladorlar uchun anatomik yostiq",
        unit_price_uzs: 265000,
        quantity: 1,
        line_total_uzs: 265000,
      },
    ],
  },
];

const STORAGE_KEY = "onalar_dokoni_standalone_v1";

function loadState(): LocalState {
  const tgUser = getTelegramWebApp()?.initDataUnsafe?.user;
  if (typeof window !== "undefined") {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as LocalState;
        if (tgUser) {
          parsed.user.telegram_id = tgUser.id;
          if (!parsed.profileCustomized) {
            parsed.user.first_name = tgUser.first_name || parsed.user.first_name;
            parsed.user.last_name = tgUser.last_name ?? parsed.user.last_name;
            parsed.user.username = tgUser.username ?? parsed.user.username;
            parsed.user.photo_url = tgUser.photo_url ?? parsed.user.photo_url;
          }
        }
        // Merge any newly added catalog products into existing cached state
        const existingIds = new Set(parsed.products.map((p) => p.id));
        const missing = INITIAL_PRODUCTS.filter((p) => !existingIds.has(p.id));
        if (missing.length > 0) {
          parsed.products = [...parsed.products, ...missing];
        }
        if (!Array.isArray(parsed.adminOrders)) {
          parsed.adminOrders = INITIAL_ADMIN_ORDERS;
        }
        if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
          parsed.categories = CATEGORIES;
          parsed.categoriesV2Migrated = true;
        } else if (!parsed.categoriesV2Migrated) {
          const prioritySlugs = [
            "kosmetika",
            "ayollar-koylaklari",
            "ich-kiyimlar",
            "soch-parvarishi",
            "uy-rozgor",
          ];
          const priorityCats = CATEGORIES.filter((c) => prioritySlugs.includes(c.slug));
          const existingBySlug = new Set(priorityCats.map((c) => c.slug));
          const rest = parsed.categories.filter(
            (c) => !existingBySlug.has(c.slug) && c.id !== 6
          );
          parsed.categories = [...priorityCats, ...rest];
          parsed.categoriesV2Migrated = true;
        }
        parsed.products = parsed.products.map((p) => ({
          ...p,
          delivery_info: "Yetkazib berish: 5–7 kun ichida",
          return_policy: "",
        }));
        return parsed;
      } catch {
        // reset
      }
    }
  }
function getOrCreateGuestDeviceId(): number {
  if (typeof window === "undefined") return 900000001;
  const key = "onago_guest_device_id_v1";
  const saved = Number(localStorage.getItem(key) || "0");
  if (saved >= 900000000) return saved;
  const generated = 900000000 + Math.floor(Math.random() * 99999999);
  localStorage.setItem(key, String(generated));
  return generated;
}

  return {
    user: {
      id: 1,
      telegram_id: tgUser?.id || getOrCreateGuestDeviceId(),
      first_name: tgUser?.first_name || "Aziz ona",
      last_name: tgUser?.last_name || null,
      username: tgUser?.username || null,
      photo_url: tgUser?.photo_url || null,
      login: null,
      phone_number: null,
      is_phone_verified: false,
      auth_method: "telegram",
      segment: null,
      is_admin: false,
      notify_daily_tip: true,
      notify_discounts: true,
      notify_news: false,
      notify_orders: true,
      bonus_points: 15000,
    },
    products: INITIAL_PRODUCTS,
    cart: {},
    orders: [],
    adminOrders: INITIAL_ADMIN_ORDERS,
    categories: CATEGORIES,
    chat: [],
    budget: [],
    news: INITIAL_NEWS,
    backups: [],
  };
}

function saveState(state: LocalState) {
  if (typeof window !== "undefined") {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}

function getCartSummary(state: LocalState): CartSummary {
  const items = Object.entries(state.cart)
    .filter(([, qty]) => qty > 0)
    .map(([pid, qty]) => {
      const p = state.products.find((x) => x.id === Number(pid));
      if (!p) return null;
      return {
        product_id: p.id,
        title: p.title,
        price_uzs: p.price_uzs,
        old_price_uzs: p.old_price_uzs,
        image_url: p.image_url,
        quantity: qty,
        line_total_uzs: p.price_uzs * qty,
      };
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return {
    items,
    items_count: items.reduce((acc, i) => acc + i.quantity, 0),
    subtotal_uzs: items.reduce((acc, i) => acc + i.line_total_uzs, 0),
    free_delivery_threshold_uzs: 300000,
  };
}

function buildAiReply(message: string): string {
  const lower = message.toLowerCase();
  if (["dori", "isitma", "harorat", "antibiotik", "tashxis", "kasal", "og'riq"].some((k) => lower.includes(k))) {
    return "⚠️ Muhim tibbiy eslatma: Men AI yordamchiman — tibbiy tashxis qo‘ya olmayman va dori tavsiya qila olmayman. Iltimos, pediatr yoki shifokorga (shoshilinch holatda 103 ga) murojaat qiling.";
  }
  if (lower.includes("ertak")) {
    return "🌙 Qisqa ertak: Mehribon quyoncha va yulduzcha.\nBir bor ekan, kichkina oq quyoncha har oqshom yulduzcha bilan suhbatlashib, onasini quchoqlab shirin uyquga ketar ekan. ✨";
  }
  if (lower.includes("daromad") || lower.includes("ish")) {
    return "💼 Uyda daromad topish uchun 3 ta eng qulay yo‘nalish:\n1. Canva orqali storis va katalog dizayni\n2. Telegram do‘konlar uchun o‘zbekcha matnlar yozish\n3. Onlayn do‘kon operatori sifatida ishlash.";
  }
  return "🧸 Uyda o‘ynash uchun foydali mashg‘ulotlar:\n1. Ranglarni ajratish (10 daqiqa)\n2. Plastilindan mevalar yasash\n3. Birgalikda 15 daqiqa rasmli kitob o‘qish.\n\nSavolingizni bemalol yozing — yordam beraman! 🌷";
}

export async function handleStandaloneRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const state = loadState();
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : null;

  if (path === "/api/auth/me") {
    if (typeof window !== "undefined" && !sessionStorage.getItem("onalar_visit_counted")) {
      const prev = Number(localStorage.getItem("onalar_admin_self_visits_v1") || "0");
      localStorage.setItem("onalar_admin_self_visits_v1", String(prev + 1));
      const todayIso = new Date().toISOString().slice(0, 10);
      try {
        const map = JSON.parse(localStorage.getItem("onalar_daily_visits_v1") || "{}") as Record<string, number>;
        map[todayIso] = (map[todayIso] || 0) + 1;
        localStorage.setItem("onalar_daily_visits_v1", JSON.stringify(map));
      } catch {
        // ignore
      }
      sessionStorage.setItem("onalar_visit_counted", "1");
    }
    const sess = loadAuthSession();
    state.user.is_admin = sess?.role === "admin";
    return state.user as T;
  }

  if (path === "/api/auth/admin-login" && method === "POST") {
    const rawLogin = String(body.login || "").trim();
    const rawPass = String(body.password || "");
    if (rawLogin !== ADMIN_LOGIN_ID || rawPass !== ADMIN_LOGIN_PASS) {
      throw new Error("Admin login yoki parol noto‘g‘ri.");
    }
    state.user.is_admin = true;
    state.user.login = ADMIN_LOGIN_ID.toLowerCase();
    state.user.auth_method = "password";
    saveState(state);
    return {
      role: "admin",
      admin_token: "onago_standalone_admin_token",
      user: state.user,
    } as T;
  }

  if (path === "/api/auth/register" && method === "POST") {
    const acc = await registerLocalAccount({
      login: String(body.login || ""),
      password: String(body.password || ""),
      firstName: body.first_name ? String(body.first_name) : state.user.first_name,
      phoneNumber: body.phone_number ? String(body.phone_number) : undefined,
    });
    state.user.login = acc.login;
    state.user.auth_method = "password";
    if (body.first_name && String(body.first_name).trim()) {
      state.user.first_name = String(body.first_name).trim();
    }
    if (acc.phoneNumber) {
      state.user.phone_number = acc.phoneNumber;
    }
    saveState(state);
    return state.user as T;
  }

  if (path === "/api/auth/login" && method === "POST") {
    const acc = await verifyLocalAccount(String(body.login || ""), String(body.password || ""));
    state.user.login = acc.login;
    state.user.auth_method = "password";
    if (acc.firstName) state.user.first_name = acc.firstName;
    if (acc.phoneNumber) state.user.phone_number = acc.phoneNumber;
    state.user.is_phone_verified = acc.isPhoneVerified;
    saveState(state);
    return state.user as T;
  }

  if (path === "/api/auth/verify-phone" && method === "POST") {
    const normalized = normalizeUzPhone(String(body.phone_number || ""));
    if (normalized.replace(/\D/g, "").length < 9) {
      throw new Error("Telefon raqami noto‘g‘ri formatda.");
    }
    state.user.phone_number = normalized;
    state.user.is_phone_verified = true;
    if (!state.user.login) {
      state.user.auth_method = "telegram";
    }
    markLocalPhoneVerified(normalized, state.user.login);
    saveState(state);
    return state.user as T;
  }

  if (path === "/api/profile/segments") return SEGMENTS as T;

  if (path === "/api/profile/onboarding" && method === "POST") {
    state.user.segment = body.segment;
    saveState(state);
    return state.user as T;
  }

  if (path === "/api/profile/me" && method === "PUT") {
    if (typeof body.first_name === "string") {
      const cleanFirst = body.first_name.trim();
      if (cleanFirst.length < 2) {
        throw new Error("Ism kamida 2 ta harfdan iborat bo‘lishi kerak.");
      }
      state.user.first_name = cleanFirst;
    }
    if (typeof body.last_name === "string") {
      state.user.last_name = body.last_name.trim() || null;
    }
    if (typeof body.username === "string") {
      const cleanNick = body.username.trim().replace(/^@+/, "").toLowerCase();
      if (cleanNick && !/^[a-z0-9_]{3,32}$/.test(cleanNick)) {
        throw new Error("Nick faqat lotin harflari, raqamlar va '_' (3–32 belgi) bo‘lishi kerak.");
      }
      state.user.username = cleanNick || null;
    }
    if (typeof body.photo_url === "string") {
      state.user.photo_url = body.photo_url.trim() || null;
    }
    state.profileCustomized = true;
    saveState(state);
    return state.user as T;
  }

  if (path === "/api/profile/notifications" && method === "PUT") {
    Object.assign(state.user, body);
    saveState(state);
    return state.user as T;
  }

  if (path === "/api/content/home") {
    const feed: HomeFeed = {
      greeting: `Assalomu alaykum, ${state.user.first_name}! 🌷`,
      daily_tip: "Bugun farzandingiz bilan 15 daqiqa kitob o‘qing va o‘zingizga ham vaqt ajrating ❤️",
      promo: {
        code: "ONA10",
        title: "Onalar uchun 10% chegirma",
        subtitle: "300 000 so'mdan yuqori xaridlarga Toshkent bo'ylab bepul yetkazib berish",
      },
      featured_products: state.products.slice(0, 6),
      popular_articles: INITIAL_ARTICLES,
      latest_news: state.news.filter((n) => n.is_published),
    };
    return feed as T;
  }

  if (path === "/api/content/articles") return INITIAL_ARTICLES as T;
  if (path === "/api/content/dev-calendar") return DEV_CALENDAR as T;
  if (path === "/api/shop/categories") return (state.categories || CATEGORIES) as T;
  if (path.startsWith("/api/shop/products")) return state.products as T;
  if (path === "/api/shop/cart" && method === "GET") return getCartSummary(state) as T;

  if (path === "/api/shop/cart" && method === "POST") {
    if (body.quantity <= 0) delete state.cart[body.product_id];
    else state.cart[body.product_id] = body.quantity;
    saveState(state);
    return getCartSummary(state) as T;
  }

  if (path.startsWith("/api/shop/favorites/product/") && method === "POST") {
    const pid = Number(path.split("/").pop());
    const prod = state.products.find((p) => p.id === pid);
    if (prod) prod.is_favorite = !prod.is_favorite;
    saveState(state);
    return { is_favorite: Boolean(prod?.is_favorite) } as T;
  }

  if (path === "/api/shop/orders" && method === "GET") return state.orders as T;

  if (path === "/api/shop/orders" && method === "POST") {
    const summary = getCartSummary(state);
    const code = (body.promo_code || "").trim().toUpperCase();
    let discount = 0;
    if (code === "ONA10") {
      discount += Math.floor(summary.subtotal_uzs * 0.1);
    } else if (code.startsWith("QOR15") && summary.subtotal_uzs >= 100000) {
      discount += 15000;
    } else if (code.startsWith("QOR30") && summary.subtotal_uzs >= 200000) {
      discount += 30000;
    } else if (code.startsWith("QOR35") && summary.subtotal_uzs >= 200000) {
      discount += 35000;
    } else if (code.startsWith("QOR50") && summary.subtotal_uzs >= 300000) {
      discount += 50000;
    } else if (code.startsWith("QOR70") && summary.subtotal_uzs >= 350000) {
      discount += 70000;
    }

    if (body.use_bonus && state.user.bonus_points > 0) {
      const bonusUsed = Math.min(state.user.bonus_points, Math.floor(summary.subtotal_uzs * 0.2));
      discount += bonusUsed;
      state.user.bonus_points -= bonusUsed;
    }

    const fee =
      body.delivery_zone === "pickup"
        ? 0
        : body.delivery_zone === "region"
        ? 35000
        : summary.subtotal_uzs >= 300000
        ? 0
        : 20000;
    const total = Math.max(0, summary.subtotal_uzs - discount + fee);
    const order: Order = {
      id: Date.now(),
      order_number: `ON-${String(Date.now()).slice(-6)}`,
      status: "accepted",
      status_label: "Qabul qilindi",
      payment_method: body.payment_method,
      delivery_zone: body.delivery_zone,
      delivery_fee_uzs: fee,
      subtotal_uzs: summary.subtotal_uzs,
      discount_uzs: discount,
      total_uzs: total,
      customer_name: body.customer_name,
      customer_phone: body.customer_phone,
      delivery_address: body.delivery_address,
      note: body.note || null,
      created_at: new Date().toISOString(),
      items: summary.items.map((i) => ({
        product_id: i.product_id,
        product_title: i.title,
        unit_price_uzs: i.price_uzs,
        quantity: i.quantity,
        line_total_uzs: i.line_total_uzs,
      })),
    };
    state.orders.unshift(order);
    state.cart = {};
    state.user.bonus_points += Math.floor(total * 0.02);
    saveState(state);
    return order as T;
  }

  if (path === "/api/ai/chat" && method === "GET") return state.chat as T;
  if (path === "/api/ai/chat" && method === "POST") {
    const userMsg: AIChatMessage = { id: Date.now(), role: "user", content: body.message, created_at: new Date().toISOString() };
    const botMsg: AIChatMessage = { id: Date.now() + 1, role: "assistant", content: buildAiReply(body.message), created_at: new Date().toISOString() };
    state.chat.push(userMsg, botMsg);
    saveState(state);
    return botMsg as T;
  }

  if (path === "/api/ai/tools") return INITIAL_TOOLS as T;
  if (path === "/api/ai/news") return state.news.filter((n) => n.is_published) as T;

  if (path === "/api/ai/budget" && method === "GET") {
    const inc = state.budget.filter((e) => e.entry_type === "income").reduce((a, b) => a + b.amount_uzs, 0);
    const exp = state.budget.filter((e) => e.entry_type === "expense").reduce((a, b) => a + b.amount_uzs, 0);
    const res: BudgetSummary = { total_income_uzs: inc, total_expense_uzs: exp, balance_uzs: inc - exp, entries: state.budget };
    return res as T;
  }

  if (path === "/api/ai/budget" && method === "POST") {
    const entry: BudgetEntry = { id: Date.now(), ...body, created_at: new Date().toISOString() };
    state.budget.unshift(entry);
    saveState(state);
    return entry as T;
  }

  if (path.startsWith("/api/ai/budget/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    state.budget = state.budget.filter((e) => e.id !== id);
    saveState(state);
    return { deleted: true } as T;
  }

  if (path === "/api/admin/stats") {
    const visitsKey = "onalar_admin_self_visits_v1";
    let selfVisits = 1;
    if (typeof window !== "undefined") {
      selfVisits = Number(localStorage.getItem(visitsKey) || "1");
    }
    const now = Date.now();
    const hour = 3600 * 1000;
    const day = 24 * hour;

    const myName =
      `${state.user.first_name || ""} ${state.user.last_name || ""}`.trim() || "Siz (Admin)";

    const usersList = [
      {
        id: state.user.id,
        name: myName,
        username: state.user.username || "admin_ona",
        phone_number: state.user.phone_number || null,
        is_phone_verified: Boolean(state.user.is_phone_verified),
        segment: state.user.segment || "1-3",
        status: "active" as const,
        visits_count: Math.max(1, selfVisits),
        orders_count: state.orders.length,
        last_active_at: new Date(now).toISOString(),
      },
      {
        id: 102,
        name: "Dilnoza Karimova",
        username: "dilnoza_ona",
        phone_number: "+998901234567",
        is_phone_verified: true,
        segment: "0-1",
        status: "active" as const,
        visits_count: 18,
        orders_count: 3,
        last_active_at: new Date(now - 2 * hour).toISOString(),
      },
      {
        id: 103,
        name: "Shahnoza Tursunova",
        username: "shahnoza_home",
        phone_number: "+998935554433",
        is_phone_verified: true,
        segment: "1-3",
        status: "active" as const,
        visits_count: 12,
        orders_count: 2,
        last_active_at: new Date(now - 9 * hour).toISOString(),
      },
      {
        id: 104,
        name: "Mohira Alimova",
        username: "mohira_craft",
        phone_number: "+998997778899",
        is_phone_verified: true,
        segment: "3-6",
        status: "active" as const,
        visits_count: 9,
        orders_count: 1,
        last_active_at: new Date(now - 2 * day).toISOString(),
      },
      {
        id: 105,
        name: "Ziyoda Rahmonova",
        username: "ziyoda_uz",
        phone_number: null,
        is_phone_verified: false,
        segment: "pregnant",
        status: "inactive" as const,
        visits_count: 2,
        orders_count: 0,
        last_active_at: new Date(now - 11 * day).toISOString(),
      },
      {
        id: 106,
        name: "Gulchehra Sobirova",
        username: "gulchehra_m",
        phone_number: "+998913332211",
        is_phone_verified: true,
        segment: "school",
        status: "inactive" as const,
        visits_count: 4,
        orders_count: 1,
        last_active_at: new Date(now - 15 * day).toISOString(),
      },
    ];

    const activeCount = usersList.filter((u) => u.status === "active").length;
    const inactiveCount = usersList.length - activeCount;
    const verifiedCount = usersList.filter((u) => u.is_phone_verified).length;
    const totalVisits = usersList.reduce((acc, u) => acc + u.visits_count, 0);
    const allAdminOrders = [...state.orders, ...(state.adminOrders || INITIAL_ADMIN_ORDERS)];
    const validOrders = allAdminOrders.filter((o) => o.status !== "cancelled");
    const revenue = validOrders.reduce((a, o) => a + o.total_uzs, 0);
    const buyersCount = usersList.filter((u) => u.orders_count > 0).length;
    const conversionRate = usersList.length
      ? Math.round((buyersCount / usersList.length) * 1000) / 10
      : 0;

    let dailyMap: Record<string, number> = {};
    if (typeof window !== "undefined") {
      try {
        dailyMap = JSON.parse(localStorage.getItem("onalar_daily_visits_v1") || "{}") as Record<string, number>;
      } catch {
        dailyMap = {};
      }
    }
    const dayNames = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"];
    const baseline = [14, 19, 22, 17, 25, 29, 24];
    const weeklyVisits = Array.from({ length: 7 }, (_, idx) => {
      const offset = 6 - idx;
      const dt = new Date(now - offset * day);
      const iso = dt.toISOString().slice(0, 10);
      const logged = dailyMap[iso] || 0;
      return {
        label: dayNames[dt.getDay()],
        visits: baseline[idx] + logged + (offset === 0 ? Math.min(5, selfVisits) : 0),
      };
    });

    const soldMap = new Map<number, { sold: number; rev: number }>();
    for (const ord of validOrders) {
      for (const it of ord.items) {
        const cur = soldMap.get(it.product_id) || { sold: 0, rev: 0 };
        cur.sold += it.quantity;
        cur.rev += it.line_total_uzs;
        soldMap.set(it.product_id, cur);
      }
    }

    const topProducts = [...state.products]
      .map((p, idx) => {
        const real = soldMap.get(p.id);
        const demoSold = real ? real.sold : Math.max(2, 14 - idx * 3);
        const demoRev = real ? real.rev : demoSold * p.price_uzs;
        return {
          id: p.id,
          title: p.title,
          image_url: p.image_url,
          stock: p.stock,
          sold_count: demoSold,
          revenue_uzs: demoRev,
        };
      })
      .sort((a, b) => b.sold_count - a.sold_count)
      .slice(0, 4);

    const st: AdminStats = {
      users_count: usersList.length,
      active_users_count: activeCount,
      inactive_users_count: inactiveCount,
      verified_users_count: verifiedCount,
      total_visits: Math.max(totalVisits, weeklyVisits.reduce((a, d) => a + d.visits, 0)),
      today_visits: weeklyVisits[weeklyVisits.length - 1]?.visits || 4,
      conversion_rate: conversionRate,
      products_count: state.products.length,
      low_stock_count: state.products.filter((p) => p.stock <= 10).length,
      orders_count: allAdminOrders.length,
      pending_orders_count: allAdminOrders.filter((o) =>
        ["accepted", "confirmed", "preparing"].includes(o.status)
      ).length,
      revenue_uzs: revenue,
      avg_order_uzs: validOrders.length ? Math.round(revenue / validOrders.length) : 0,
      articles_count: INITIAL_ARTICLES.length,
      pending_news_count: state.news.filter((n) => n.verification_status === "pending").length,
      backups_count: state.backups.length,
      weekly_visits: weeklyVisits,
      top_products: topProducts,
      users_list: usersList,
    };
    return st as T;
  }

  if (path === "/api/admin/orders") {
    return [...state.orders, ...(state.adminOrders || INITIAL_ADMIN_ORDERS)] as T;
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
    const ord =
      state.orders.find((o) => o.id === id) ||
      (state.adminOrders || []).find((o) => o.id === id);
    if (ord) {
      ord.status = body.status;
      ord.status_label = labels[body.status] || body.status;
      saveState(state);
    }
    return ord as T;
  }

  if (path === "/api/admin/products" && method === "POST") {
    const price = Number(body.price_uzs);
    const costPrice =
      body.cost_price_uzs !== undefined && body.cost_price_uzs !== null && Number(body.cost_price_uzs) > 0
        ? Number(body.cost_price_uzs)
        : null;
    const oldPrice = body.old_price_uzs ? Number(body.old_price_uzs) : null;
    const discount =
      oldPrice && oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : 0;
    const prod: Product = {
      id: Date.now(),
      category_id: Number(body.category_id),
      category_name:
        (state.categories || CATEGORIES).find((c) => c.id === Number(body.category_id))?.name ||
        "Do'kon",
      title: String(body.title).trim(),
      slug: `prod-${Date.now()}`,
      description: String(body.description).trim(),
      price_uzs: price,
      cost_price_uzs: costPrice,
      old_price_uzs: oldPrice,
      discount_percent: discount,
      stock: Number(body.stock ?? 20),
      image_url: String(body.image_url).trim(),
      gallery: [String(body.image_url).trim()],
      target_segments: Array.isArray(body.target_segments) ? body.target_segments : [],
      delivery_info: "Yetkazib berish: 5–7 kun ichida",
      return_policy: "",
      is_featured: Boolean(body.is_featured ?? true),
      rating: 5.0,
      reviews_count: 1,
      is_favorite: false,
    };
    state.products.unshift(prod);
    saveState(state);
    return prod as T;
  }

  if (path.startsWith("/api/admin/products/") && method === "PATCH") {
    const id = Number(path.split("/").pop());
    const prod = state.products.find((p) => p.id === id);
    if (prod) {
      if (typeof body.category_id === "number") {
        prod.category_id = body.category_id;
        prod.category_name =
          (state.categories || CATEGORIES).find((c) => c.id === body.category_id)?.name ||
          prod.category_name;
      }
      if (typeof body.title === "string" && body.title.trim()) prod.title = body.title.trim();
      if (typeof body.description === "string" && body.description.trim()) {
        prod.description = body.description.trim();
      }
      if (typeof body.price_uzs === "number" && body.price_uzs > 0) prod.price_uzs = body.price_uzs;
      if (body.cost_price_uzs !== undefined) {
        prod.cost_price_uzs =
          body.cost_price_uzs && Number(body.cost_price_uzs) > 0
            ? Number(body.cost_price_uzs)
            : null;
      }
      if (body.old_price_uzs !== undefined) {
        prod.old_price_uzs = body.old_price_uzs && Number(body.old_price_uzs) > prod.price_uzs
          ? Number(body.old_price_uzs)
          : null;
      }
      prod.discount_percent =
        prod.old_price_uzs && prod.old_price_uzs > prod.price_uzs
          ? Math.round(((prod.old_price_uzs - prod.price_uzs) / prod.old_price_uzs) * 100)
          : 0;
      if (typeof body.stock === "number") prod.stock = Math.max(0, body.stock);
      if (typeof body.image_url === "string" && body.image_url.trim()) {
        prod.image_url = body.image_url.trim();
        prod.gallery = [prod.image_url];
      }
      if (Array.isArray(body.target_segments)) prod.target_segments = body.target_segments;
      if (typeof body.is_featured === "boolean") prod.is_featured = body.is_featured;
      saveState(state);
    }
    return prod as T;
  }

  if (path.startsWith("/api/admin/products/") && method === "DELETE") {
    const id = Number(path.split("/").pop());
    state.products = state.products.filter((p) => p.id !== id);
    saveState(state);
    return { deleted: true, id } as T;
  }

  if (path === "/api/admin/categories" && method === "POST") {
    const cats = state.categories || CATEGORIES;
    const name = String(body.name || "").trim();
    if (name.length < 2) throw new Error("Kategoriya nomi kamida 2 harf bo‘lishi kerak.");
    const newCat: Category = {
      id: Date.now(),
      slug: `toifa-${Date.now()}`,
      name,
      icon: String(body.icon || "🛍️").trim() || "🛍️",
      description: String(body.description || "").trim(),
    };
    state.categories = [...cats, newCat];
    saveState(state);
    return newCat as T;
  }

  if (path === "/api/admin/categories/reorder" && method === "POST") {
    const cats = state.categories || CATEGORIES;
    const order: number[] = Array.isArray(body.ordered_ids) ? body.ordered_ids : [];
    const sorted = [...cats].sort((a, b) => {
      const ia = order.indexOf(a.id);
      const ib = order.indexOf(b.id);
      return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    });
    state.categories = sorted;
    saveState(state);
    return sorted as T;
  }

  if (path.startsWith("/api/admin/categories/") && method === "PATCH") {
    const id = Number(path.split("?")[0].split("/").pop());
    const cats = state.categories || CATEGORIES;
    const cat = cats.find((c) => c.id === id);
    if (!cat) throw new Error("Kategoriya topilmadi.");
    if (typeof body.name === "string" && body.name.trim().length >= 2) cat.name = body.name.trim();
    if (typeof body.icon === "string" && body.icon.trim()) cat.icon = body.icon.trim();
    if (typeof body.description === "string") cat.description = body.description.trim();
    state.categories = cats;
    state.products = state.products.map((p) =>
      p.category_id === id ? { ...p, category_name: cat.name } : p
    );
    saveState(state);
    return cat as T;
  }

  if (path.startsWith("/api/admin/categories/") && method === "DELETE") {
    const [basePath, qs] = path.split("?");
    const id = Number(basePath.split("/").pop());
    const moveRaw = new URLSearchParams(qs || "").get("move_to");
    const cats = state.categories || CATEGORIES;
    const remaining = cats.filter((c) => c.id !== id);
    if (remaining.length === 0) throw new Error("Oxirgi kategoriyani o‘chirib bo‘lmaydi.");
    const affected = state.products.filter((p) => p.category_id === id);
    if (affected.length > 0 && !moveRaw) {
      throw new Error("Avval mahsulotlar ko‘chiriladigan kategoriyani tanlang.");
    }
    const target = remaining.find((c) => c.id === Number(moveRaw)) || remaining[0];
    state.products = state.products.map((p) =>
      p.category_id === id ? { ...p, category_id: target.id, category_name: target.name } : p
    );
    state.categories = remaining;
    saveState(state);
    return { deleted: true, id, moved_to: target.id, moved_products: affected.length } as T;
  }

  if (path === "/api/admin/news") return state.news as T;
  if (path === "/api/admin/news/collect" && method === "POST") {
    return { added_pending: 0, skipped: state.news.length } as T;
  }
  if (path.startsWith("/api/admin/news/") && method === "PATCH") {
    const parts = path.split("/");
    const id = Number(parts[4]);
    const action = parts[5];
    const item = state.news.find((n) => n.id === id);
    if (item) {
      item.verification_status = action === "approve" ? "approved" : "rejected";
      item.is_published = action === "approve";
      saveState(state);
    }
    return item as T;
  }

  if (path === "/api/admin/backups/export" && method === "GET") {
    return {
      exported_at: new Date().toISOString(),
      app: "OnaGo Super App",
      counts: {
        users: 1,
        products: state.products.length,
        orders: state.orders.length,
        news: state.news.length,
      },
      state,
    } as T;
  }

  if (path === "/api/admin/backups" && method === "GET") return state.backups as T;
  if (path === "/api/admin/backups" && method === "POST") {
    const log: BackupLog = {
      id: Date.now(),
      filename: `onalar_dokoni_snapshot_${Date.now()}.json.gz`,
      size_bytes: JSON.stringify(state).length,
      db_engine: "vercel-local",
      status: "success",
      created_at: new Date().toISOString(),
    };
    state.backups.unshift(log);
    saveState(state);
    return log as T;
  }

  return {} as T;
}
