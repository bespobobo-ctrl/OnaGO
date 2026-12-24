import { NextRequest, NextResponse } from "next/server";

export interface CopyVariant {
  id: string;
  style: string;
  badge: string;
  text: string;
}

interface RequestBody {
  title?: string;
  category?: string;
  priceUzs?: number;
  oldPriceUzs?: number;
  imageUrl?: string;
}

function formatPrice(val?: number): string {
  if (!val || val <= 0) return "";
  return `${val.toLocaleString("ru-RU")} so‘m`;
}

function buildSmartFallbackVariants(body: RequestBody): CopyVariant[] {
  const title = (body.title || "Yangi mahsulot").trim();
  const category = (body.category || "Ayollar va onalar uchun").trim();
  const priceText = formatPrice(body.priceUzs);
  const oldPriceText = formatPrice(body.oldPriceUzs);
  const hasDiscount =
    Boolean(body.priceUzs && body.oldPriceUzs && body.oldPriceUzs > body.priceUzs);
  const discountPct = hasDiscount
    ? Math.round(((body.oldPriceUzs! - body.priceUzs!) / body.oldPriceUzs!) * 100)
    : 0;

  const lowerCat = category.toLowerCase();
  let benefitLine = "Kundalik hayotda qulaylik, sifat va nafislikni birlashtiradi.";
  let careLine = "Har bir detal sinchkovlik bilan tanlangan, uzoq muddat xizmat qiladi.";
  if (lowerCat.includes("kosmetika") || lowerCat.includes("soch")) {
    benefitLine = "Tabiiy go‘zalligingizni mayin parvarish bilan yanada yorqinlashtiradi.";
    careLine = "Nozik teri va kundalik foydalanish uchun qulay, yoqimli tekstura.";
  } else if (lowerCat.includes("ko‘ylak") || lowerCat.includes("kiyim")) {
    benefitLine = "Qomatga chiroyli o‘tiradigan, nafas oluvchi va juda qulay bichim.";
    careLine = "Kundalik yurishda ham, mehmonchilikda ham o‘zingizni erkin his qilasiz.";
  } else if (lowerCat.includes("uy") || lowerCat.includes("ro‘zg‘or")) {
    benefitLine = "Uy ishlarini yengillashtiradi va oshxona/xonadonga tartib olib kiradi.";
    careLine = "Mustahkam material, tozalash oson va kundalik foydalanishga chidamli.";
  }

  return [
    {
      id: "luxury",
      style: "Premium & Nafis",
      badge: "✨ Premium",
      text: `${title} — ${category} bo‘limining eng nafis tanlovi. ${benefitLine} ${careLine} O‘zingizni yoki yaqinlaringizni munosib sovg‘a bilan xursand qiling. Yetkazib berish: 5–7 kun ichida.`,
    },
    {
      id: "aida",
      style: "Tezkor sotuv (AIDA)",
      badge: "🔥 Xit sotuv",
      text: `${title} bilan kuningiz yanada qulay va chiroyli bo‘lsin! ${benefitLine}${
        hasDiscount
          ? ` Hozir -${discountPct}% chegirma bilan (${oldPriceText} o‘rniga atigi ${priceText})!`
          : priceText
          ? ` Qulay narx: ${priceText}.`
          : ""
      } Soni cheklangan — hoziroq savatchaga qo‘shib buyurtma bering!`,
    },
    {
      id: "warm",
      style: "Samimiy & Onalarcha",
      badge: "🌷 Samimiy",
      text: `Har bir ayol o‘zi uchun eng sifatli va qulayini tanlashga loyiq. ${title} aynan shunday mahsulot: ${benefitLine} ${careLine} Mijozlarimiz mamnuniyat bilan tavsiya qilishmoqda. Yetkazib berish 5–7 kun ichida eshigingizgacha.`,
    },
    {
      id: "bullets",
      style: "Qisqa & Aniq",
      badge: "📋 Aniq faktlar",
      text: `${title} (${category}):\n• Sifatli va ishonchli tanlov — ${benefitLine}\n• Qulaylik: ${careLine}\n• Yetkazib berish: O‘zbekiston bo‘ylab 5–7 kun ichida${
        priceText ? `\n• Narxi: ${priceText}` : ""
      }`,
    },
    {
      id: "social",
      style: "Telegram / Do‘kon posti",
      badge: "📱 Sotuv matni",
      text: `🌸 YANGILIK: ${title}!\n\n${benefitLine}\n✅ Yuqori sifat va zamonaviy ko‘rinish\n✅ Kundalik foydalanish uchun ideal\n🚚 5–7 kun ichida ishonchli yetkazib berish${
        priceText ? `\n💳 Narxi: ${priceText}` : ""
      }\n\nBuyurtma berish uchun «Savatchaga» tugmasini bosing!`,
    },
  ];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RequestBody;
    const title = (body.title || "").trim();
    const category = (body.category || "").trim();
    const geminiKey = process.env.GEMINI_API_KEY;

    if (geminiKey) {
      const parts: Array<
        { text: string } | { inline_data: { mime_type: string; data: string } }
      > = [];

      // Attach uploaded product photo if it is a data URL so Gemini Vision inspects the real product
      if (body.imageUrl && body.imageUrl.startsWith("data:image/")) {
        const match = body.imageUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          parts.push({
            inline_data: {
              mime_type: match[1],
              data: match[2],
            },
          });
        }
      }

      const prompt =
        `Siz O‘zbekistondagi premium "OnaGo" ayollar va onalar onlayn do‘konining professional sotuv kopirayterisiz.\n` +
        `Mahsulot ma’lumotlari:\n` +
        `- Nomi: ${title || "Rasmdan aniqlang"}\n` +
        `- Kategoriya: ${category || "Do‘kon"}\n` +
        `- Sotuv narxi: ${body.priceUzs ? `${body.priceUzs.toLocaleString("ru-RU")} so‘m` : "ko‘rsatilmagan"}\n` +
        `- Eski narxi: ${body.oldPriceUzs ? `${body.oldPriceUzs.toLocaleString("ru-RU")} so‘m` : "yo‘q"}\n` +
        `- Yetkazib berish: 5–7 kun ichida.\n\n` +
        `Agar rasm berilgan bo‘lsa, rasmdagi rang, material, dizayn va detallarni aniq tasvirlab, faqat O‘ZBEK (lotin) tilida 5 xil mutlaqo har xil uslubda sotuv opisaniyasi yozing:\n` +
        `1. "luxury" (Premium & Nafis)\n` +
        `2. "aida" (Tezkor sotuv — AIDA)\n` +
        `3. "warm" (Samimiy & Onalarcha)\n` +
        `4. "bullets" (Qisqa & Aniq nuqtalar bilan)\n` +
        `5. "social" (Telegram / Instagram sotuv posti)\n\n` +
        `Har bir opisaniya 2–4 jumla (yoki 3–4 qisqa band), ishonarli, tabiiy o‘zbek tilida bo‘lsin. Qaytarish kafolati haqida YOZMANG.\n` +
        `Faqat toza JSON massiv qaytaring (markdown bloklarsiz): ` +
        `[{"id":"luxury","style":"Premium & Nafis","badge":"✨ Premium","text":"..."}, ...]`;

      parts.push({ text: prompt });

      for (const modelName of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ role: "user", parts }],
                generationConfig: {
                  temperature: 0.8,
                  responseMimeType: "application/json",
                },
              }),
            }
          );

          if (resp.ok) {
            const data = await resp.json();
            const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (rawText) {
              const parsed = JSON.parse(rawText) as CopyVariant[];
              if (Array.isArray(parsed) && parsed.length >= 3) {
                return NextResponse.json({
                  variants: parsed.slice(0, 5),
                  source: modelName,
                });
              }
            }
          }
        } catch {
          // try next model
        }
      }
    }

    return NextResponse.json({
      variants: buildSmartFallbackVariants(body),
      source: "smart-engine",
    });
  } catch {
    return NextResponse.json(
      { error: "Opisaniya generatsiya qilishda xatolik yuz berdi." },
      { status: 500 }
    );
  }
}
