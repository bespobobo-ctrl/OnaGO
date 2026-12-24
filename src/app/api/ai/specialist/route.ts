import { NextRequest, NextResponse } from "next/server";

type SpecialistRole = "dietolog" | "psixolog" | "muolaja";

interface RequestPayload {
  role: SpecialistRole;
  answers: Record<string, string>;
  message: string;
}

const RED_FLAG_KEYWORDS = [
  "antibiotik",
  "doza",
  "tabletka",
  "ukol",
  "qon ket",
  "hushdan",
  "nafas yetish",
  "39",
  "40",
  "isitma",
  "o'tkir og'riq",
  "yurak",
];

function buildContextAwareFallback(role: SpecialistRole, answers: Record<string, string>, message: string): string {
  const lower = message.toLowerCase();
  const answerLines = Object.entries(answers)
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");

  const hasRedFlag = RED_FLAG_KEYWORDS.some((kw) => lower.includes(kw));

  if (role === "dietolog") {
    const goal = answers.goal || "sog'lom ovqatlanish";
    const allergy = answers.allergy || "cheklov yo'q";
    const water = answers.water || "1–1.5 litr";
    const habit = answers.habit || "3 marta asosiy";

    if (hasRedFlag) {
      return (
        `⚠️ **Muhim eslatma (Dietolog):** Dori-darmon yoki tibbiy doza belgilash vakolatiga ega emasman.\n\n` +
        `Sizning anketangiz (${goal}, cheklov: ${allergy}) bo‘yicha ovqatlanish tartibini xavfsiz tuzishim mumkin, ammo o‘tkir simptomlarda shifokorga murojaat qiling.`
      );
    }

    if (lower.includes("menyu") || lower.includes("taom") || lower.includes("nima ye") || lower.includes("reja")) {
      return (
        `🥗 **Sizning anketangizga qat'iy mos 1 kunlik namuna taomnoma**\n` +
        `*(Maqsad: ${goal} • Cheklov: ${allergy} • Odat: ${habit})*\n\n` +
        `• **Nonushta (08:30):** Tuxumli omlet + ko‘katlar + jo‘xori bo‘tqasi (${allergy.includes("Sut") ? "suvda yoki o‘simlik sutida" : "kam yog‘li sut/qatiq bilan"}).\n` +
        `• **Tushlik (13:00):** Qaynatilgan yoki pechda pishirilgan tovuq/baliq + grechka/bulgur + yangi sabzavot salati.\n` +
        `• **Peshin tamaddi (16:30):** 1 dona olma + 6–8 dona bodom/yong‘oq.\n` +
        `• **Kechki ovqat (19:00):** Sabzavotli sho‘rva yoki dimlangan sabzavotlar + yengil oqsil.\n` +
        `• **Suv rejimi:** Hozir "${water}" ichyapsiz — har bir taomdan 20 daqiqa oldin 1 stakan iliq suv qo‘shing.\n\n` +
        `Qaysi mahsulotlarni almashtirishni istasangiz yozing!`
      );
    }

    return (
      `🥗 **Dietolog tavsiyasi (anketangiz asosida):**\n` +
      `Sizning asosiy maqsadingiz **«${goal}»**, cheklovingiz **«${allergy}»**, ovqatlanish odatingiz **«${habit}»** ekanini inobatga oldim.\n\n` +
      `1. **Asosiy qoida:** Har bir likopchaning yarmi sabzavot, choragi oqsil (tuxum, tovuq, baliq, dukkaklilar), choragi foydali uglevod bo‘lsin.\n` +
      `2. **Cheklovga amal:** «${allergy}» sababli ushbu mahsulotlarni xavfsiz muqobillari bilan almashtiramiz.\n` +
      `3. **Suv balansi:** Hozirgi «${water}» darajasini asta-sekin kuniga 2 litrgacha olib chiqing.\n\n` +
      `Agar xohlasangiz, **«1 kunlik menyu tuzib ber»** deb yozing — aynan anketangizga mos menyu beraman!`
    );
  }

  if (role === "psixolog") {
    const emotion = answers.emotion || "hissiy charchoq";
    const duration = answers.duration || "so'nggi kunlarda";
    const reaction = answers.reaction || "ichimga yutaman";
    const need = answers.need || "tinchlanish";

    return (
      `🧠 **Psixologik qo‘llab-quvvatlash (anketangiz asosida):**\n` +
      `Sizda **«${emotion}»** holati **«${duration}»** davom etayotganini va stress paytida ko‘proq **«${reaction}»** yo‘lini tutishingizni ko‘rib turibman. Bu his-tuyg‘ularingiz mutlaqo tabiiy — o‘zingizni ayblamang.\n\n` +
      `• **Hozirgi ehtiyojingiz («${need}») uchun amaliy qadam:**\n` +
      `1. **5-4-3-2-1 yerga qo‘nish mashqi:** Xonadagi 5 ta buyumni ko‘ring, 4 ta narsani ushlang, 3 ta tovushni eshiting — bu miyadagi xavotir signalini 2 daqiqada pasaytiradi.\n` +
      `2. **Hissiyotni nomlash:** «Men hozir ${emotion.toLowerCase()} his qilyapman va bu o‘tib ketadi» deb ichingizda ayting.\n` +
      `3. **Kichik chegara:** Bugun kamida 1 ta ikkinchi darajali ishni keyinga qoldiring.\n\n` +
      `Hozir sizni eng ko‘p qiynayotgan vaziyatni bemalol yozib bering — birgalikda yengil yechim topamiz. 🌷`
    );
  }

  // Muolaja
  const symptom = answers.symptom || "umumiy bezovtalik";
  const who = answers.who || "O'zim uchun";
  const severity = answers.severity || "yengil";
  const doctor = answers.doctor || "hali o'tmadim";

  if (hasRedFlag || severity.includes("Kuchli")) {
    return (
      `🩺 **Muhim tibbiy ogohlantirish (Muolaja):**\n` +
      `Anketangizda **«${symptom}»** (${who}) va **«${severity}»** darajasi ko‘rsatilgan. Men AI maslahatchiman — tibbiy tashxis qo‘ya olmayman va dori belgilay olmayman.\n\n` +
      `🚨 **Tavsiya:** Iltimos, kechiktirmasdan shifokor ko‘rigidan o‘ting (shoshilinch holatlarda **103** ga qo‘ng‘iroq qiling).\n` +
      `Shifokorga borguncha: tinch dam olish, xonani shamollatish va yetarli iliq suyuqlik ichishni ta'minlang.`
    );
  }

  return (
    `🩺 **Muolaja va parvarish bo‘yicha xavfsiz yo‘l-yo‘riq**\n` +
    `*(Kim uchun: ${who} • Bezovtalik: ${symptom} • Daraja: ${severity} • Shifokor ko‘rigi: ${doctor})*\n\n` +
    `1. **Uy sharoitida xavfsiz yengillashtirish:** «${symptom}» holatida avvalo yetarli uyqu, toza havo, iliq suv va ortiqcha zo‘riqishni kamaytirish muhim.\n` +
    `2. **Kuzatuv kundaligi:** Bezovtalik qaysi soatda kuchayishini 2–3 kun yozib boring — bu shifokorga aniq sababni topishda katta yordam beradi.\n` +
    `3. **Tibbiy eslatma:** Men dori-darmon va doza tavsiya qilmayman. Agar «${symptom}» 3–5 kundan ortiq davom etsa yoki kuchaysa, mutaxassis shifokorga murojaat qiling.\n\n` +
    `*(Anketa ma'lumotlari saqlandi: ${answerLines.slice(0, 80)}...)*\n` +
    `Yana qanday savolingiz bor?`
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as RequestPayload;
    const { role, answers = {}, message = "" } = body;

    if (!role || !message.trim()) {
      return NextResponse.json({ error: "Savol bo'sh bo'lishi mumkin emas" }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const hasRedFlag = RED_FLAG_KEYWORDS.some((kw) => message.toLowerCase().includes(kw));

    // If Gemini API key is configured and no red-flag medical emergency, use live Gemini with strict questionnaire context
    if (geminiKey && !hasRedFlag) {
      const roleLabels: Record<SpecialistRole, string> = {
        dietolog: "professional onalar va bolalar dietologi",
        psixolog: "mehribon va professional oila hamda onalar psixologi",
        muolaja: "ehtiyotkor sog'lom turmush va parvarish (muolaja) maslahatchisi",
      };

      const systemInstruction =
        `Siz "Onalar Do'koni" Super App ichidagi ${roleLabels[role]}siz. Faqat o'zbek tilida, aniq, samimiy va professional javob bering.\n` +
        `QAT'IY QOIDA 1: Javobingizda foydalanuvchining quyidagi to'ldirgan anketasiga QAT'IY amal qiling va hech qachon cheklovlariga zid tavsiya bermang:\n` +
        `${JSON.stringify(answers, null, 2)}\n` +
        `QAT'IY QOIDA 2: Hech qachon tibbiy tashxis qo'ymang va retseptli dori/doza belgilamang. Xavfli belgilarda shifokorga yo'naltiring.`;

      for (const modelName of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const resp = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    role: "user",
                    parts: [{ text: `${systemInstruction}\n\nFoydalanuvchi savoli: ${message}` }],
                  },
                ],
              }),
            }
          );

          if (resp.ok) {
            const data = await resp.json();
            const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (reply) {
              return NextResponse.json({ reply: reply.trim(), source: modelName });
            }
          }
        } catch {
          // try next model
        }
      }
    }

    const reply = buildContextAwareFallback(role, answers, message);
    return NextResponse.json({ reply, source: "context-engine" });
  } catch {
    return NextResponse.json({ error: "Server xatosi" }, { status: 500 });
  }
}
