import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import (
    AuthLoginIn,
    AuthRegisterIn,
    NotificationSettingsUpdate,
    OnboardingUpdate,
    PhoneVerifyIn,
    UserOut,
)
from ..security import get_current_user, hash_password, verify_password

router = APIRouter(prefix="/api", tags=["Auth & Profile"])


def _normalize_phone(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if not digits:
        return raw.strip()
    if not digits.startswith("+"):
        return f"+{digits}"
    return digits

SEGMENTS = [
    {"id": "pregnant", "label": "Bo'lajak ona", "emoji": "🤰", "desc": "Homiladorlik va tug'ruqqa tayyorgarlik"},
    {"id": "0-1", "label": "0–1 yoshli farzand", "emoji": "👶", "desc": "Chaqaloq parvarishi, uyqu va oziqlantirish"},
    {"id": "1-3", "label": "1–3 yoshli farzand", "emoji": "🧸", "desc": "Ilk qadamlar, nutq va Montessori mashg'ulotlari"},
    {"id": "3-6", "label": "3–6 yoshli farzand", "emoji": "🎨", "desc": "Bog'cha, ijodkorlik va maktabga tayyorgarlik"},
    {"id": "school", "label": "Maktab yoshidagi farzand", "emoji": "📚", "desc": "Ta'lim, kun tartibi va tarbiya"},
    {"id": "adult-child", "label": "18+ yoshli farzandlar onasi", "emoji": "🌺", "desc": "Katta farzandlar, shaxsiy hayot va yangi maqsadlar"},
    {"id": "homemaker", "label": "Uy bekasi va daromad", "emoji": "💼", "desc": "Oilaviy budjet va uyda daromad topish"},
]


@router.get("/auth/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user)):
    return user


@router.post("/auth/register", response_model=UserOut)
def register_with_password(
    payload: AuthRegisterIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_login = payload.login.strip().lower()
    existing = db.query(User).filter(User.login == clean_login, User.id != user.id).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Bu login allaqachon band. Boshqa login tanlang.",
        )

    user.login = clean_login
    user.password_hash = hash_password(payload.password)
    user.auth_method = "password"
    if payload.first_name and payload.first_name.strip():
        user.first_name = payload.first_name.strip()
    if payload.phone_number and payload.phone_number.strip():
        user.phone_number = _normalize_phone(payload.phone_number)
    db.commit()
    db.refresh(user)
    return user


@router.post("/auth/login", response_model=UserOut)
def login_with_password(
    payload: AuthLoginIn,
    db: Session = Depends(get_db),
):
    clean_login = payload.login.strip().lower()
    target = db.query(User).filter(User.login == clean_login).first()
    if not target or not verify_password(payload.password, target.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Login yoki parol noto'g'ri.",
        )
    return target


@router.post("/auth/verify-phone", response_model=UserOut)
def verify_telegram_phone(
    payload: PhoneVerifyIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    normalized = _normalize_phone(payload.phone_number)
    if len(re.sub(r"\D", "", normalized)) < 9:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Telefon raqami noto'g'ri formatda.",
        )
    user.phone_number = normalized
    user.is_phone_verified = True
    if not user.login:
        user.auth_method = "telegram"
    db.commit()
    db.refresh(user)
    return user


@router.get("/profile/segments")
def list_segments():
    return SEGMENTS


@router.post("/profile/onboarding", response_model=UserOut)
def update_onboarding(
    payload: OnboardingUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.segment = payload.segment
    db.commit()
    db.refresh(user)
    return user


@router.put("/profile/notifications", response_model=UserOut)
def update_notifications(
    payload: NotificationSettingsUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user.notify_daily_tip = payload.notify_daily_tip
    user.notify_discounts = payload.notify_discounts
    user.notify_news = payload.notify_news
    user.notify_orders = payload.notify_orders
    db.commit()
    db.refresh(user)
    return user
