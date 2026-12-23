import json

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AINews, Article, Favorite, Product, User
from ..schemas import AINewsOut, ArticleOut, ProductOut
from ..security import get_current_user
from .shop import serialize_product

router = APIRouter(prefix="/api/content", tags=["Content & Mother Center"])

DAILY_TIPS = {
    "pregnant": "Bugun kamida 20 daqiqa toza havoda sayr qiling va yetarli suv ichishni unutmang 🌷",
    "0-1": "Chaqalog'ingiz bilan ko'z-ko'zga qarab 10 daqiqa gaplashing — bu nutq va ishonchni rivojlantiradi 👶",
    "1-3": "Farzandingiz bilan 15 daqiqa rangli kitob yoki Montessori o'yinchoq o'ynang 🧸",
    "3-6": "Bugun bolangizga «Bugun senga nima eng ko'p yoqdi?» deb savol bering va diqqat bilan tinglang 🎨",
    "school": "Farzandingiz bilan birgalikda 15 daqiqa kitob o'qing va maktabdagi muvaffaqiyati uchun maqtang 📚",
    "adult-child": "Katta farzandlaringiz bilan samimiy suhbatlashing va bugun o'zingizning shaxsiy orzularingizga ham 30 daqiqa ajrating 🌺",
    "homemaker": "Bugun o'zingizga ham 30 daqiqa vaqt ajrating — xotirjam ona baxtli oilaning tayanchi ❤️",
}

DEV_CALENDAR = [
    {
        "age": "0–3 oy",
        "segment": "0-1",
        "milestone": "Boshni ko'tarish, tovushga burilish va onaga tabassum qilish",
        "tip": "Har kuni qorincha ustida yotqizish (tummy time) mashqini 3–5 daqiqadan boshlang.",
    },
    {
        "age": "4–6 oy",
        "segment": "0-1",
        "milestone": "Ag'darilish, buyumlarni ushlash va turli tovushlar chiqarish",
        "tip": "Yumshoq rangli shiqildoqlar va xavfsiz tish qashig'ichlar bilan o'ynang.",
    },
    {
        "age": "7–12 oy",
        "segment": "0-1",
        "milestone": "Mustaqil o'tirish, emaklash, ilk so'zlar va qo'shimcha ovqatlanish",
        "tip": "Silikonli mustaqil ovqatlanish idishlari orqali mustaqillikni rag'batlantiring.",
    },
    {
        "age": "1–2 yosh",
        "segment": "1-3",
        "milestone": "Yurish, 20–50 ta so'z aytish, shakl va ranglarni ajratish",
        "tip": "Montessori yog'och sorter va piramidalar bilan kuniga 15 daqiqa shug'ullaning.",
    },
    {
        "age": "2–3 yosh",
        "segment": "1-3",
        "milestone": "Qisqa gaplar tuzish, mustaqil kiyinishga urinish, rolli o'yinlar",
        "tip": "Rasmli ertak kitoblarini birga o'qing va rasmlarni so'zlab berishni so'rang.",
    },
    {
        "age": "3–6 yosh",
        "segment": "3-6",
        "milestone": "Mantiqiy fikrlash, harf va raqamlar, ijtimoiy muloqot",
        "tip": "3D magnit konstruktor va ijodiy topshiriqlar orqali tasavvurni kuchaytiring.",
    },
]


def _serialize_article(article: Article, db: Session, fav_article_ids: set[int], fav_prod_ids: set[int]) -> ArticleOut:
    linked_ids = json.loads(article.linked_product_ids_json or "[]")
    linked_products: list[ProductOut] = []
    if linked_ids:
        prods = db.query(Product).filter(Product.id.in_(linked_ids), Product.is_active.is_(True)).all()
        linked_products = [serialize_product(p, fav_prod_ids) for p in prods]

    return ArticleOut(
        id=article.id,
        slug=article.slug,
        title=article.title,
        summary=article.summary,
        content=article.content,
        category=article.category,
        target_segments=json.loads(article.target_segments_json or "[]"),
        source_name=article.source_name,
        source_url=article.source_url,
        published_at=article.published_at,
        is_expert_verified=article.is_expert_verified,
        expert_name=article.expert_name,
        image_url=article.image_url,
        linked_products=linked_products,
        read_minutes=article.read_minutes,
        views_count=article.views_count,
        is_favorite=article.id in fav_article_ids,
    )


@router.get("/home")
def get_home_feed(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    segment = user.segment or "1-3"
    fav_prod_ids = {
        f.item_id
        for f in db.query(Favorite)
        .filter(Favorite.user_id == user.id, Favorite.item_type == "product")
        .all()
    }
    fav_art_ids = {
        f.item_id
        for f in db.query(Favorite)
        .filter(Favorite.user_id == user.id, Favorite.item_type == "article")
        .all()
    }

    all_products = db.query(Product).filter(Product.is_active.is_(True)).order_by(Product.is_featured.desc()).all()
    recommended_products = [
        p for p in all_products if segment in json.loads(p.target_segments_json or "[]")
    ] or all_products
    featured_products = [serialize_product(p, fav_prod_ids) for p in recommended_products[:6]]

    all_articles = db.query(Article).order_by(Article.id.desc()).all()
    recommended_articles = [
        a for a in all_articles if segment in json.loads(a.target_segments_json or "[]")
    ] or all_articles
    articles_out = [
        _serialize_article(a, db, fav_art_ids, fav_prod_ids) for a in recommended_articles[:4]
    ]

    latest_news = (
        db.query(AINews)
        .filter(AINews.is_published.is_(True))
        .order_by(AINews.published_at.desc())
        .limit(3)
        .all()
    )

    return {
        "greeting": f"Assalomu alaykum, {user.first_name}! 🌷",
        "daily_tip": DAILY_TIPS.get(segment, DAILY_TIPS["homemaker"]),
        "promo": {
            "code": "ONA10",
            "title": "Onalar uchun 10% chegirma",
            "subtitle": "300 000 so'mdan yuqori xaridlarga Toshkent bo'ylab bepul yetkazib berish",
        },
        "featured_products": featured_products,
        "popular_articles": articles_out,
        "latest_news": [AINewsOut.model_validate(n) for n in latest_news],
    }


@router.get("/articles", response_model=list[ArticleOut])
def list_articles(
    category: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Article)
    if category:
        query = query.filter(Article.category == category)
    articles = query.order_by(Article.id.desc()).all()

    fav_prod_ids = {
        f.item_id
        for f in db.query(Favorite)
        .filter(Favorite.user_id == user.id, Favorite.item_type == "product")
        .all()
    }
    fav_art_ids = {
        f.item_id
        for f in db.query(Favorite)
        .filter(Favorite.user_id == user.id, Favorite.item_type == "article")
        .all()
    }
    return [_serialize_article(a, db, fav_art_ids, fav_prod_ids) for a in articles]


@router.get("/dev-calendar")
def get_dev_calendar():
    return DEV_CALENDAR
