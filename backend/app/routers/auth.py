from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import User
from ..schemas import NotificationSettingsUpdate, OnboardingUpdate, UserOut
from ..security import get_current_user

router = APIRouter(prefix="/api", tags=["Auth & Profile"])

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
