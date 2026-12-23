import { NextRequest, NextResponse } from "next/server";

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "";
const MINI_APP_URL = process.env.MINI_APP_URL || "https://ona-go.vercel.app";

async function sendTelegram(method: string, payload: Record<string, unknown>) {
  if (!BOT_TOKEN) return null;
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function POST(req: NextRequest) {
  if (!BOT_TOKEN) {
    return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN is not set" }, { status: 500 });
  }

  try {
    const update = await req.json();
    const message = update?.message;
    if (!message?.chat?.id) {
      return NextResponse.json({ ok: true });
    }

    const chatId = message.chat.id;
    const text: string = (message.text || "").trim();
    const firstName: string = message.from?.first_name || "Aziz ona";

    if (message.contact?.phone_number) {
      const rawPhone: string = String(message.contact.phone_number);
      const formattedPhone = rawPhone.startsWith("+") ? rawPhone : `+${rawPhone}`;
      await sendTelegram("sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `✅ <b>Telefon raqamingiz tasdiqlandi!</b>\n\n` +
          `📱 Raqam: <code>${formattedPhone}</code>\n` +
          `🌷 <b>${firstName}</b>, OnaGo profilingiz endi Telegram raqamingiz bilan himoyalangan.\n\n` +
          `Ilovaga qaytish uchun pastdagi tugmani bosing 👇`,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "🌷 OnaGo ilovasiga qaytish",
                web_app: { url: MINI_APP_URL },
              },
            ],
          ],
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (text.startsWith("/start") || text.startsWith("/shop") || text.startsWith("/ai")) {
      await sendTelegram("sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `Assalomu alaykum, <b>${firstName}</b>! 🌷\n\n` +
          `<b>Onalar Do‘koni — Super App</b>ga xush kelibsiz!\n\n` +
          `🛍 <b>Online Do‘kon</b> — ona va bola uchun sifatli mahsulotlar\n` +
          `📚 <b>Ona va bola markazi</b> — mutaxassis tasdiqlagan maslahatlar\n` +
          `✨ <b>AI Ona Yordamchisi</b> — o‘zbek tilida kundalik yordamchi\n` +
          `💰 <b>Oilaviy budjet</b> va rivojlanish kalendari\n\n` +
          `Ilovani ochish uchun pastdagi tugmani bosing 👇`,
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "🌷 Onalar Do‘konini ochish",
                web_app: { url: MINI_APP_URL },
              },
            ],
          ],
        },
      });
    } else if (text.startsWith("/help")) {
      await sendTelegram("sendMessage", {
        chat_id: chatId,
        parse_mode: "HTML",
        text:
          `ℹ️ <b>Yordam</b>\n\n` +
          `• /start — Asosiy menyu va Mini App tugmasi\n` +
          `• /shop — Do‘konni ochish\n` +
          `• /ai — AI Ona yordamchisi\n\n` +
          `Savollar bo‘lsa, ilova ichidagi operator tugmasi orqali bog‘lanishingiz mumkin.`,
      });
    } else {
      await sendTelegram("sendMessage", {
        chat_id: chatId,
        text: "Ilovadan foydalanish uchun pastdagi tugmani bosing 👇",
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: "🌷 Ilovani ochish",
                web_app: { url: MINI_APP_URL },
              },
            ],
          ],
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Telegram webhook error:", err);
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

export async function GET() {
  return NextResponse.json({
    status: "ok",
    webhook: "Onalar Do'koni Telegram Bot Webhook",
    configured: Boolean(BOT_TOKEN),
  });
}
