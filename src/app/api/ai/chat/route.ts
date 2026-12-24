import { NextRequest, NextResponse } from "next/server";

type AiMode = "general" | "story" | "menu" | "income";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface RequestPayload {
  message?: string;
  mode?: AiMode;
  history?: ChatTurn[];
}

const MEDICAL_RED_FLAGS = [
  "antibiotik",
  "dori yoz",
  "doza",
  "tabletka",
  "ukol",
  "39",
  "40",
  "isitma",
  "qon ket",
  "hushdan",
  "nafas yetish",
];

function buildSmartFallback(message: string, mode: AiMode): string {
  const lower = message.toLowerCase();

  if (MEDICAL_RED_FLAGS.some((kw) => lower.includes(kw))) {
    return (
      "⚠️ **Muhim tibbiy eslatma:** Men AI yordamchiman — tibbiy tashxis qo‘ya olmayman va dori-darmon/doza belgilay olmayman.\n\n" +
      "🚨 Iltimos, farzandingiz yoki o‘zingizda yuqori isitma yoki xavfli belgilar bo‘lsa, darhol **pediatr/shifokorga** murojaat qiling (shoshilinch holatda **103**)."
    );
  }

  if (mode === "story" || lower.includes("ertak")) {
    return (
      "📖 **«Yulduzcha va Mehribon Qorparcha» (uxlash oldi ertagi)**\n\n" +
      "Bir bor ekan, bir yo‘q ekan — yumshoq bulutlar ustida kichkina, juda qiziquvchan Qorparcha yashar ekan. Har kechqurun oy chiqqanda u derazalardan mo‘ralab, ertaroq uxlagan aqlli bolajonlarga eng shirin tushlarni sovg‘a qilar ekan.\n\n" +
      "Bir kuni u kichkina quyonchaning uyqusi kelmayotganini ko‘rib qolibdi. Qorparcha derazaga ohista qo‘nib, mayin shivirlabdi: *«Ko‘zlaringni yum, chuqur nafas ol — ertaga seni ajoyib o‘yinlar kutmoqda»*. Quyoncha tabassum qilibdi-da, bir zumda shirin uyquga ketibdi. 🌙✨\n\n" +
      "💡 *Agar farzandingiz ismini va yoshini yozsangiz, aynan uning nomi bilan yangi ertak yozib beraman!*"
    );
  }

  if (mode === "menu" || lower.includes("menyu") || lower.includes("ro‘yxat") || lower.includes("xarid") || lower.includes("taom")) {
    return (
      "🍽️ **3 kunlik qulay oilaviy taomnoma va xaridlar ro‘yxati:**\n\n" +
      "• **1-kun:** Tovuq sho‘rva + sabzavotli salat | Nonushta: suli bo‘tqasi va meva\n" +
      "• **2-kun:** Grechka va dimlangan go‘sht (kotlet) + qatiq | Nonushta: omlet va ko‘kat\n" +
      "• **3-kun:** Sabzavotli moshxo‘rda yoki mastava | Nonushta: tvorogli sirnik\n\n" +
      "🛒 **Asosiy bozor ro‘yxati:**\n" +
      "1. Tovuq/mol go‘shti (1.5 kg), tuxum (15 dona)\n" +
      "2. Grechka, guruch, suli yormasi (gerkules)\n" +
      "3. Sabzi, kartoshka, piyoz, ko‘katlar, olma/banan\n" +
      "4. Sut, qatiq, tvorog va sariyog‘\n\n" +
      "Oilangiz nechta kishi ekanini yozsangiz, aniq miqdorlari bilan hisoblab beraman!"
    );
  }

  if (mode === "income" || lower.includes("daromad") || lower.includes("pul") || lower.includes("biznes")) {
    return (
      "💼 **Onalar uchun uyda turib boshlash mumkin bo‘lgan 4 ta real daromad yo‘nalishi:**\n\n" +
      "1. **Telegram do‘kon / Kanal kontent-menejeri:** Kuniga 1–2 soatda post va sotuv matnlari yozish (OnaGo’dagi AI vositalari bilan juda oson).\n" +
      "2. **Canva + AI dizayn:** Kichik bizneslar uchun katalog, storis va taklifnomalar tayyorlash.\n" +
      "3. **Bolalar uchun PDF rivojlantiruvchi mashqlar:** Bo‘yash va mantiqiy varaqalar tayyorlab Telegramda sotish.\n" +
      "4. **Uy sharoitida pishiriq / qo‘l mehnati:** Instagram Reels va Telegram orqali mahalliy buyurtmalar olish.\n\n" +
      "Qaysi yo‘nalish sizga yaqinroq? Birinchi 7 kunlik aniq boshlash rejasini tuzib beraman! 🌷"
    );
  }

  return (
    "🌷 **OnaAI tavsiyasi:**\n" +
    `Sizning «${message.slice(0, 70)}» mavzuidagi savolingiz bo‘yicha 3 ta amaliy qadam:\n\n` +
    "1. **Oddiy va tizimli boshlang:** Katta vazifani 15 daqiqalik kichik qadamlarga bo‘ling.\n" +
    "2. **Farzand bilan birga qiling:** Kundalik ishlarni o‘yin shakliga aylantirsangiz, bola ham band bo‘ladi, siz ham charchamaysiz.\n" +
    "3. **O‘zingizni asrang:** Kuniga kamida 15 daqiqa faqat o‘zingiz uchun sokin dam olish ajrating.\n\n" +
    "Batafsilroq yordam berishim uchun farzandingiz yoshi yoki vaziyatni sal kengroq yozing!"
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RequestPayload;
    const message = (body.message || "").trim();
    const mode: AiMode = body.mode || "general";
    const history = Array.isArray(body.history) ? body.history.slice(-6) : [];

    if (!message) {
      return NextResponse.json({ error: "Savol bo‘sh bo‘lishi mumkin emas." }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const isRedFlag = MEDICAL_RED_FLAGS.some((kw) => message.toLowerCase().includes(kw));

    if (geminiKey && !isRedFlag) {
      const modePrompts: Record<AiMode, string> = {
        general:
          "Siz O‘zbekiston ayollari va onalari uchun mehribon, aqlli va amaliy OnaAI yordamchisisiz.",
        story:
          "Siz bolalar uchun o‘zbek tilida juda iliq, tarbiyaviy va tinchlantiruvchi kechki ertaklar yozuvchi professional ertakchisiz.",
        menu:
          "Siz o‘zbek oilalari uchun sog‘lom, hamyonbop haftalik taomnoma va aniq bozor/xarid ro‘yxati tuzuvchi mutaxassissiz.",
        income:
          "Siz uyda farzand tarbiyasi bilan birga halol va real onlayn/oflayn daromad boshlash bo‘yicha amaliy maslahat beruvchi biznes murabbiysiz.",
      };

      const systemText =
        `${modePrompts[mode]}\n` +
        `QOIDALAR:\n` +
        `1. Faqat ravon, samimiy O‘ZBEK (lotin) tilida javob bering.\n` +
        `2. Javoblar tuzilgan, o‘qishga qulay (qisqa bandlar va emoji bilan) bo‘lsin.\n` +
        `3. Hech qachon tibbiy tashxis qo‘ymang va dori/doza belgilamang; kasallik belgilarida shifokorga yo‘naltiring.`;

      const contents = [
        { role: "user", parts: [{ text: systemText }] },
        { role: "model", parts: [{ text: "Tushundim! O‘zbek tilida foydali va xavfsiz yordam beraman." }] },
        ...history.map((h) => ({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.content }],
        })),
        { role: "user", parts: [{ text: message }] },
      ];

      for (const modelName of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ contents }),
            }
          );

          if (resp.ok) {
            const data = await resp.json();
            const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (replyText) {
              return NextResponse.json({
                id: Date.now(),
                role: "assistant",
                content: replyText.trim(),
                created_at: new Date().toISOString(),
                source: modelName,
              });
            }
          }
        } catch {
          // try next model
        }
      }
    }

    return NextResponse.json({
      id: Date.now(),
      role: "assistant",
      content: buildSmartFallback(message, mode),
      created_at: new Date().toISOString(),
      source: "smart-engine",
    });
  } catch {
    return NextResponse.json(
      { error: "OnaAI bilan aloqada xatolik yuz berdi." },
      { status: 500 }
    );
  }
}
