import logging
import httpx

from ..config import settings

logger = logging.getLogger(__name__)

MEDICAL_KEYWORDS = (
    "dori",
    "antibiotik",
    "isitma",
    "harorat",
    "tashxis",
    "kasal",
    "yo'tal",
    "yotal",
    "ich ket",
    "qusish",
    "allergiya",
    "toshma",
    "og'riq",
    "ogriq",
    "shifokor",
    "doza",
    "tabletka",
    "sirop",
    "homiladorlikda qon",
    "temperatura",
)

SYSTEM_PROMPT_UZ = """Siz "Onalar do'koni" Telegram Super App ichidagi mehribon, zamonaviy va amaliy "AI Ona Yordamchisi"siz.
Faqat o'zbek tilida, sodda, samimiy va aniq javob bering.
QAT'IY XAVFSIZLIK QOIDALARI:
1. Hech qachon tibbiy tashxis qo'ymang va dori-darmon yoki doza belgilamang.
2. Agar savol bolaning yoki onaning salomatligi, isitmasi, dorilar yoki xavfli belgilar haqida bo'lsa, darhol pediatr yoki shifokorga murojaat qilishni tavsiya qiling.
3. Javoblarni qisqa bandlar bilan, amaliy va foydali qilib bering."""


def _contains_medical_risk(text: str) -> bool:
    lowered = text.lower()
    return any(kw in lowered for kw in MEDICAL_KEYWORDS)


def _fallback_uzbek_reply(message: str, segment: str | None) -> str:
    lowered = message.lower()

    if _contains_medical_risk(lowered):
        return (
            "⚠️ **Muhim tibbiy eslatma:** Men AI yordamchiman — tibbiy tashxis qo‘ya olmayman va dori-darmon tavsiya qila olmayman.\n\n"
            "Agar farzandingizda yoki o‘zingizda isitma, og‘riq, toshma yoki boshqa bezovtalik bo‘lsa, iltimos, kechiktirmasdan **pediatr yoki oilaviy shifokorga** (shoshilinch holatda **103** ga) murojaat qiling.\n\n"
            "Shifokor ko‘rigigacha xonani shamollatib turish, yetarli suyuqlik ichish va bola holatini kuzatib borish muhim."
        )

    if any(k in lowered for k in ("o'yin", "oyin", "mashg'ulot", "mashgulot", "rivoj")):
        return (
            "🧸 **Uyda o‘ynash uchun 4 ta foydali rivojlantiruvchi mashg‘ulot:**\n\n"
            "1. **Ranglarni ajratish (10 daqiqa):** Har xil rangdagi qopqoq yoki kubiklarni stakanlarga ajratish — mayda motorika va diqqatni rivojlantiradi.\n"
            "2. **Kichik oshpaz:** Xamir yoki plastilindan mevalar yasash — qo‘l mushaklari va tasavvurni kuchaytiradi.\n"
            "3. **Hissiyotlar qutisi:** Yumshoq, qattiq va silliq buyumlarni ko‘zni yumib topish.\n"
            "4. **Birgalikda 15 daqiqa kitob o‘qish:** Rasmlarga qarab qahramonlar haqida savol-javob qilish.\n\n"
            "💡 *Do‘konimizning «O‘yinchoqlar» va «Ta'limiy mahsulotlar» bo‘limida Montessori to‘plamlarini ham ko‘rishingiz mumkin.*"
        )

    if any(k in lowered for k in ("ertak", "hikoya", "uxla")):
        return (
            "🌙 **Qisqa ertak: Mehribon quyoncha va yulduzcha**\n\n"
            "Bir bor ekan, bir yo‘q ekan, yashil o‘rmon chetida kichkina oq quyoncha yashar ekan. Kech kirib, hamma uyquga yotganda u osmondagi mitti yulduzcha bilan suhbatlashishni yaxshi ko‘rarkan.\n"
            "Bir kuni yulduzcha pastga egilib: «Ey dono quyoncha, ertaga kuchli va quvnoq bo‘lishing uchun hozir shirin uxlab dam olishing kerak», debdi.\n"
            "Quyoncha yumshoq adyolini yopinib, onasini quchoqlabdi va eng chiroyli tushlarni ko‘rib uxlab qolibdi. ✨\n\n"
            "Agar farzandingizning sevimli qahramonini aytsangiz, aynan o‘sha qahramon haqida shaxsiy ertak yozib beraman!"
        )

    if any(k in lowered for k in ("daromad", "pul", "ish", "biznes", "uyda")):
        return (
            "💼 **Onalar uchun uyda turib boshlash mumkin bo‘lgan 4 ta real yo‘nalish:**\n\n"
            "1. **SMM va kontent dizayn (Canva + telefon):** Kichik do‘konlar uchun post, storis va katalog tayyorlash.\n"
            "2. **O‘zbekcha kopirayting va tarjima:** Telegram kanallar va do‘konlar uchun mahsulot tavsiflari yozish (AI vositalari bilan 3 barobar tezroq).\n"
            "3. **Onlayn repetitorlik yoki qo‘l mehnati:** Bolalar uchun to‘qish, rivojlantiruvchi materiallar yoki til darslari.\n"
            "4. **Marketplace / Telegram do‘kon boshqaruvi:** Buyurtmalarni qabul qilish va mijozlar bilan ishlash (operatorlik).\n\n"
            "👉 *«AI vositalar» bo‘limida bepul telefon ilovalari ro‘yxatini ham ko‘rib chiqing.*"
        )

    if any(k in lowered for k in ("xarid", "ro'yxat", "royxat", "bozor", "budjet")):
        return (
            "🛒 **Haftalik oilaviy oqilona xaridlar ro‘yxati:**\n\n"
            "• **Asosiy oziq-ovqat:** sabzavotlar, mavsumiy mevalar, sut-qatiq, tuxum, yorma va don mahsulotlari.\n"
            "• **Bola uchun:** nam salfetka, taglik zaxirasi, bolalar sovuni, foydali tamaddi (quritilgan meva/olma).\n"
            "• **Uy-ro‘zg‘or:** ekologik kir yuvish geli, oshxona qog‘oz sochiqlari.\n\n"
            "💡 *Maslahat:* Profil bo‘limidagi **Oilaviy budjet** vositasiga xarajatlarni kiritib borsangiz, oylik tejash 15–20% gacha oshadi."
        )

    segment_note = f" (Sizning bo‘limingiz: {segment})" if segment else ""
    return (
        f"🌷 Assalomu alaykum! Men **AI Ona Yordamchisi**man{segment_note}.\n\n"
        "Sizga quyidagilarda yordam bera olaman:\n"
        "• Farzandingiz yoshiga mos **o‘yin va mashg‘ulotlar** tavsiyasi\n"
        "• Uyqudan oldin **shaxsiy ertaklar** yozib berish\n"
        "• **Haftalik xaridlar** va oilaviy budjet rejasi\n"
        "• **Uyda daromad topish** va zamonaviy AI vositalari bo‘yicha yo‘l-yo‘riq\n\n"
        "Savolingizni bemalol yozing — birga yechim topamiz!"
    )


async def generate_ai_reply(message: str, segment: str | None = None) -> str:
    # Hard medical safety check before any LLM call
    if _contains_medical_risk(message):
        return _fallback_uzbek_reply(message, segment)

    if settings.ai_provider == "gemini" and settings.gemini_api_key:
        try:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"gemini-2.0-flash:generateContent?key={settings.gemini_api_key}"
            )
            payload = {
                "contents": [
                    {
                        "role": "user",
                        "parts": [
                            {
                                "text": f"{SYSTEM_PROMPT_UZ}\nFoydalanuvchi segmenti: {segment or 'umumiy'}\nSavol: {message}"
                            }
                        ],
                    }
                ]
            }
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(url, json=payload)
                if resp.status_code == 200:
                    data = resp.json()
                    text = (
                        data.get("candidates", [{}])[0]
                        .get("content", {})
                        .get("parts", [{}])[0]
                        .get("text")
                    )
                    if text:
                        return text.strip()
        except Exception as exc:
            logger.warning("Gemini API fallback triggered: %s", exc)

    if settings.ai_provider == "openai" and settings.openai_api_key:
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {settings.openai_api_key}"},
                    json={
                        "model": "gpt-4o-mini",
                        "messages": [
                            {"role": "system", "content": SYSTEM_PROMPT_UZ},
                            {
                                "role": "user",
                                "content": f"Segment: {segment or 'umumiy'}\nSavol: {message}",
                            },
                        ],
                    },
                )
                if resp.status_code == 200:
                    return resp.json()["choices"][0]["message"]["content"].strip()
        except Exception as exc:
            logger.warning("OpenAI API fallback triggered: %s", exc)

    return _fallback_uzbek_reply(message, segment)
