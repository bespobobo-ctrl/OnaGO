import logging
import httpx

from ..config import settings

logger = logging.getLogger(__name__)

STATUS_LABELS_UZ = {
    "accepted": "Qabul qilindi",
    "confirmed": "Tasdiqlandi",
    "preparing": "Tayyorlanmoqda",
    "delivering": "Yetkazilmoqda",
    "completed": "Yakunlandi",
    "cancelled": "Bekor qilindi",
}


async def send_telegram_message(chat_id: int | str, text: str) -> bool:
    if not settings.telegram_bot_token or settings.telegram_bot_token == "dev_bot_token":
        logger.info("[TelegramBot DEMO] To %s: %s", chat_id, text[:140])
        return False

    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                url,
                json={"chat_id": chat_id, "text": text, "parse_mode": "HTML"},
            )
            return resp.status_code == 200
    except Exception as exc:
        logger.warning("Telegram message delivery failed: %s", exc)
        return False


async def notify_new_order(order) -> None:
    items_text = "\n".join(
        f"• {item.product_title} × {item.quantity} = {item.line_total_uzs:,} so'm"
        for item in order.items
    )
    operator_msg = (
        f"🛍 <b>Yangi buyurtma #{order.order_number}</b>\n\n"
        f"👤 Mijoz: {order.customer_name}\n"
        f"📞 Telefon: {order.customer_phone}\n"
        f"📍 Manzil: {order.delivery_address} ({order.delivery_zone})\n"
        f"💳 To'lov: {order.payment_method}\n\n"
        f"<b>Mahsulotlar:</b>\n{items_text}\n\n"
        f"💰 Jami: <b>{order.total_uzs:,} so'm</b>"
    )
    if settings.telegram_operator_chat_id:
        await send_telegram_message(settings.telegram_operator_chat_id, operator_msg)

    if order.user and order.user.notify_orders:
        user_msg = (
            f"🌷 Buyurtmangiz <b>#{order.order_number}</b> qabul qilindi!\n"
            f"Holat: <b>Qabul qilindi</b>\n"
            f"Jami summa: <b>{order.total_uzs:,} so'm</b>\n\n"
            f"Tez orada operatorimiz siz bilan bog'lanadi."
        )
        await send_telegram_message(order.user.telegram_id, user_msg)


async def notify_order_status_change(order) -> None:
    if not order.user or not order.user.notify_orders:
        return
    label = STATUS_LABELS_UZ.get(order.status, order.status)
    msg = (
        f"📦 Buyurtma <b>#{order.order_number}</b> holati yangilandi:\n"
        f"Yangi holat: <b>{label}</b>"
    )
    await send_telegram_message(order.user.telegram_id, msg)
