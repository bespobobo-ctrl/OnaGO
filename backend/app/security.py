from datetime import datetime, timezone
import hashlib
import hmac
import json
import secrets
import time
from urllib.parse import parse_qsl

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import DailyVisit, User


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"pbkdf2_sha256${salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    try:
        _, salt, expected_hex = stored_hash.split("$", 2)
    except ValueError:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


def create_admin_token(login: str) -> str:
    ts = str(int(time.time()))
    payload = f"{login}:{ts}"
    sig = hmac.new(
        settings.admin_token_secret.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{payload}:{sig}"


def verify_admin_token(token: str | None) -> bool:
    if not token:
        return False
    parts = token.split(":")
    if len(parts) != 3:
        return False
    login, ts_raw, sig = parts
    if login != settings.admin_login:
        return False
    try:
        ts = int(ts_raw)
    except ValueError:
        return False
    if abs(time.time() - ts) > 86400 * 7:
        return False
    expected = hmac.new(
        settings.admin_token_secret.encode("utf-8"),
        f"{login}:{ts_raw}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(sig, expected)


def validate_telegram_init_data(
    init_data: str,
    bot_token: str,
    max_age_seconds: int = 86400,
) -> dict:
    """
    Validates Telegram WebApp initData according to official documentation:
    https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    """
    if not init_data:
        raise ValueError("initData is empty")

    parsed_pairs = parse_qsl(init_data, keep_blank_values=True)
    data = dict(parsed_pairs)

    received_hash = data.pop("hash", None)
    if not received_hash:
        raise ValueError("hash parameter is missing from initData")

    data_check_string = "\n".join(f"{k}={v}" for k, v in sorted(data.items()))

    secret_key = hmac.new(
        key=b"WebAppData",
        msg=bot_token.encode("utf-8"),
        digestmod=hashlib.sha256,
    ).digest()

    computed_hash = hmac.new(
        key=secret_key,
        msg=data_check_string.encode("utf-8"),
        digestmod=hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(computed_hash, received_hash):
        raise ValueError("Invalid initData HMAC-SHA-256 signature")

    auth_date_raw = data.get("auth_date")
    if auth_date_raw:
        try:
            auth_date = int(auth_date_raw)
        except ValueError as exc:
            raise ValueError("Invalid auth_date") from exc
        if max_age_seconds > 0 and (time.time() - auth_date) > max_age_seconds:
            raise ValueError("initData has expired (auth_date too old)")

    if "user" in data:
        try:
            data["user"] = json.loads(data["user"])
        except json.JSONDecodeError as exc:
            raise ValueError("Malformed user JSON in initData") from exc

    return data


def build_third_party_data_check_string(bot_id: int, init_data: str) -> str:
    """
    Builds the Ed25519 data-check-string for third-party initData verification
    as defined in Telegram Mini Apps docs (Bot API 8.0+).
    """
    parsed = dict(parse_qsl(init_data, keep_blank_values=True))
    parsed.pop("hash", None)
    parsed.pop("signature", None)
    lines = [f"{bot_id}:WebAppData"]
    lines.extend(f"{k}={v}" for k, v in sorted(parsed.items()))
    return "\n".join(lines)


def get_current_user(
    x_telegram_init_data: str | None = Header(default=None, alias="X-Telegram-Init-Data"),
    db: Session = Depends(get_db),
) -> User:
    tg_user_data: dict | None = None

    if x_telegram_init_data:
        try:
            validated = validate_telegram_init_data(
                x_telegram_init_data,
                settings.telegram_bot_token,
                settings.init_data_max_age_seconds,
            )
            tg_user_data = validated.get("user")
        except ValueError as exc:
            if not settings.allow_dev_auth:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail=f"Telegram autentifikatsiyasi rad etildi: {exc}",
                ) from exc

    if not tg_user_data:
        if not settings.allow_dev_auth:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Telegram initData talab qilinadi",
            )
        tg_user_data = {
            "id": 123456789,
            "first_name": "Madina",
            "last_name": "Karimova",
            "username": "madina_ona",
            "language_code": "uz",
            "photo_url": None,
        }

    telegram_id = int(tg_user_data["id"])
    user = db.query(User).filter(User.telegram_id == telegram_id).first()
    is_admin = telegram_id in settings.telegram_admin_ids

    if not user:
        user = User(
            telegram_id=telegram_id,
            first_name=tg_user_data.get("first_name", "Aziz ona"),
            last_name=tg_user_data.get("last_name"),
            username=tg_user_data.get("username"),
            photo_url=tg_user_data.get("photo_url"),
            language_code=tg_user_data.get("language_code", "uz"),
            is_admin=is_admin,
        )
        db.add(user)
        today_key = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        dv = db.query(DailyVisit).filter(DailyVisit.visit_date == today_key).first()
        if dv:
            dv.visits_count += 1
        else:
            db.add(DailyVisit(visit_date=today_key, visits_count=1))
        db.commit()
        db.refresh(user)
    else:
        changed = False
        for attr in ("first_name", "last_name", "username", "photo_url"):
            new_val = tg_user_data.get(attr)
            if new_val is not None and getattr(user, attr) != new_val:
                setattr(user, attr, new_val)
                changed = True
        if is_admin and not user.is_admin:
            user.is_admin = True
            changed = True
        now = datetime.now(timezone.utc)
        last = user.last_active_at
        if last is None or (now - (last if last.tzinfo else last.replace(tzinfo=timezone.utc))).total_seconds() > 300:
            user.visits_count = (user.visits_count or 0) + 1
            user.last_active_at = now
            today_key = now.strftime("%Y-%m-%d")
            dv = db.query(DailyVisit).filter(DailyVisit.visit_date == today_key).first()
            if dv:
                dv.visits_count += 1
            else:
                db.add(DailyVisit(visit_date=today_key, visits_count=1))
            changed = True
        if changed:
            db.commit()
            db.refresh(user)

    return user


def require_admin(
    x_admin_token: str | None = Header(default=None, alias="X-Admin-Token"),
    user: User = Depends(get_current_user),
) -> User:
    if verify_admin_token(x_admin_token):
        return user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Admin panelga faqat admin login va paroli bilan kirish mumkin",
    )
