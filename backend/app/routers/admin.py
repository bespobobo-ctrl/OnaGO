from datetime import datetime, timedelta, timezone
import json
import re

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AINews, Article, BackupLog, Category, DailyVisit, Order, Product, User
from ..schemas import (
    AINewsOut,
    BackupLogOut,
    CategoryCreate,
    CategoryOut,
    CategoryReorderIn,
    CategoryUpdate,
    OrderOut,
    OrderStatusUpdate,
    ProductCreate,
    ProductOut,
    ProductUpdate,
)
from ..security import require_admin
from ..services.backup_service import create_database_backup
from ..services.news_engine import collect_fresh_ai_news
from ..services.telegram_bot import STATUS_LABELS_UZ, notify_order_status_change
from .shop import serialize_order, serialize_product

router = APIRouter(prefix="/api/admin", tags=["Admin Panel & Backups"])


@router.get("/stats")
def get_admin_stats(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    active_cutoff = now - timedelta(days=7)
    today_cutoff = now - timedelta(hours=24)

    users = db.query(User).order_by(User.last_active_at.desc()).all()
    orders = db.query(Order).all()
    products = db.query(Product).filter(Product.is_active.is_(True)).all()

    orders_by_user: dict[int, int] = {}
    for o in orders:
        orders_by_user[o.user_id] = orders_by_user.get(o.user_id, 0) + 1

    active_users = 0
    today_visits = 0
    total_visits = 0
    verified_users = 0
    users_list = []

    for u in users:
        last = u.last_active_at or u.created_at or now
        last_aware = last if last.tzinfo else last.replace(tzinfo=timezone.utc)
        is_active = last_aware >= active_cutoff
        if is_active:
            active_users += 1
        if last_aware >= today_cutoff:
            today_visits += 1
        v_count = max(1, int(u.visits_count or 1))
        total_visits += v_count
        if u.is_phone_verified:
            verified_users += 1
        users_list.append(
            {
                "id": u.id,
                "name": f"{u.first_name or ''} {u.last_name or ''}".strip() or "Aziz ona",
                "username": u.username,
                "phone_number": u.phone_number,
                "is_phone_verified": bool(u.is_phone_verified),
                "segment": u.segment,
                "status": "active" if is_active else "inactive",
                "visits_count": v_count,
                "orders_count": orders_by_user.get(u.id, 0),
                "last_active_at": last_aware.isoformat(),
            }
        )

    inactive_users = max(0, len(users) - active_users)
    valid_orders = [o for o in orders if o.status != "cancelled"]
    revenue = sum(o.total_uzs for o in valid_orders)
    avg_order = int(revenue / len(valid_orders)) if valid_orders else 0
    low_stock_count = sum(1 for p in products if p.stock <= 10)

    day_labels = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"]
    daily_rows = {
        row.visit_date: row.visits_count
        for row in db.query(DailyVisit).all()
    }
    weekly_visits = []
    for i in range(6, -1, -1):
        day_dt = now - timedelta(days=i)
        d_key = day_dt.strftime("%Y-%m-%d")
        logged = daily_rows.get(d_key, 0)
        if i == 0:
            logged = max(logged, today_visits)
        weekly_visits.append({"label": day_labels[day_dt.weekday()], "visits": logged})

    buyers_count = len({o.user_id for o in valid_orders})
    conversion_rate = round((buyers_count / len(users)) * 100, 1) if users else 0.0

    sold_map: dict[int, dict[str, int]] = {}
    for o in valid_orders:
        for it in o.items:
            entry = sold_map.setdefault(it.product_id, {"sold": 0, "rev": 0})
            entry["sold"] += it.quantity
            entry["rev"] += it.line_total_uzs

    top_products = sorted(
        [
            {
                "id": p.id,
                "title": p.title,
                "image_url": p.image_url,
                "stock": p.stock,
                "sold_count": sold_map.get(p.id, {}).get("sold", 0),
                "revenue_uzs": sold_map.get(p.id, {}).get("rev", 0),
            }
            for p in products
        ],
        key=lambda x: (x["sold_count"], x["revenue_uzs"], -x["stock"]),
        reverse=True,
    )[:4]

    return {
        "users_count": len(users),
        "active_users_count": active_users,
        "inactive_users_count": inactive_users,
        "verified_users_count": verified_users,
        "total_visits": max(total_visits, sum(d["visits"] for d in weekly_visits)),
        "today_visits": max(today_visits, daily_rows.get(now.strftime("%Y-%m-%d"), 0)),
        "conversion_rate": conversion_rate,
        "products_count": len(products),
        "low_stock_count": low_stock_count,
        "orders_count": len(orders),
        "pending_orders_count": sum(1 for o in orders if o.status in ("accepted", "confirmed", "preparing")),
        "revenue_uzs": revenue,
        "avg_order_uzs": avg_order,
        "articles_count": db.query(Article).count(),
        "pending_news_count": db.query(AINews).filter(AINews.verification_status == "pending").count(),
        "backups_count": db.query(BackupLog).count(),
        "weekly_visits": weekly_visits,
        "top_products": top_products,
        "users_list": users_list[:50],
    }


@router.get("/orders", response_model=list[OrderOut])
def list_all_orders(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    orders = db.query(Order).order_by(Order.id.desc()).limit(100).all()
    return [serialize_order(o) for o in orders]


@router.patch("/orders/{order_id}/status", response_model=OrderOut)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdate,
    background_tasks: BackgroundTasks,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if payload.status not in STATUS_LABELS_UZ:
        raise HTTPException(status_code=400, detail="Noto'g'ri buyurtma holati")

    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Buyurtma topilmadi")

    order.status = payload.status
    db.commit()
    db.refresh(order)
    background_tasks.add_task(notify_order_status_change, order)
    return serialize_order(order)


@router.post("/products", response_model=ProductOut)
def create_product(
    payload: ProductCreate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    slug_base = re.sub(r"[^a-z0-9]+", "-", payload.title.lower()).strip("-") or "mahsulot"
    slug = f"{slug_base}-{db.query(Product).count() + 1}"
    product = Product(
        category_id=payload.category_id,
        title=payload.title.strip(),
        slug=slug,
        description=payload.description.strip(),
        price_uzs=payload.price_uzs,
        old_price_uzs=payload.old_price_uzs,
        stock=payload.stock,
        image_url=payload.image_url.strip(),
        gallery_json=json.dumps([payload.image_url.strip()]),
        target_segments_json=json.dumps(payload.target_segments),
        is_featured=payload.is_featured,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    return serialize_product(product, set())


@router.post("/categories", response_model=CategoryOut)
def create_category(
    payload: CategoryCreate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    base = re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-") or "toifa"
    slug = base
    i = 2
    while db.query(Category).filter(Category.slug == slug).first():
        slug = f"{base}-{i}"
        i += 1
    max_order = max([c.sort_order or 0 for c in db.query(Category).all()] or [0])
    cat = Category(
        slug=slug,
        name=payload.name.strip(),
        icon=(payload.icon or "🛍️").strip() or "🛍️",
        description=payload.description.strip(),
        sort_order=max_order + 1,
    )
    db.add(cat)
    db.commit()
    db.refresh(cat)
    return cat


@router.post("/categories/reorder", response_model=list[CategoryOut])
def reorder_categories(
    payload: CategoryReorderIn,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cats = {c.id: c for c in db.query(Category).all()}
    for idx, cid in enumerate(payload.ordered_ids):
        if cid in cats:
            cats[cid].sort_order = idx + 1
    db.commit()
    return db.query(Category).order_by(Category.sort_order.asc()).all()


@router.patch("/categories/{category_id}", response_model=CategoryOut)
def update_category(
    category_id: int,
    payload: CategoryUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Kategoriya topilmadi")
    if payload.name is not None:
        cat.name = payload.name.strip()
    if payload.icon is not None and payload.icon.strip():
        cat.icon = payload.icon.strip()
    if payload.description is not None:
        cat.description = payload.description.strip()
    db.commit()
    db.refresh(cat)
    return cat


@router.delete("/categories/{category_id}")
def delete_category(
    category_id: int,
    move_to: int | None = Query(default=None),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    cat = db.query(Category).filter(Category.id == category_id).first()
    if not cat:
        raise HTTPException(status_code=404, detail="Kategoriya topilmadi")
    remaining = (
        db.query(Category)
        .filter(Category.id != category_id)
        .order_by(Category.sort_order.asc())
        .all()
    )
    if not remaining:
        raise HTTPException(status_code=400, detail="Oxirgi kategoriyani o'chirib bo'lmaydi")

    active_count = (
        db.query(Product)
        .filter(Product.category_id == category_id, Product.is_active.is_(True))
        .count()
    )
    if active_count and move_to is None:
        raise HTTPException(
            status_code=400,
            detail="Avval mahsulotlar ko'chiriladigan kategoriyani tanlang",
        )
    target_id = move_to if move_to is not None else remaining[0].id
    if not any(c.id == target_id for c in remaining):
        raise HTTPException(status_code=400, detail="Ko'chirish uchun noto'g'ri kategoriya")

    moved = (
        db.query(Product)
        .filter(Product.category_id == category_id)
        .update({Product.category_id: target_id}, synchronize_session=False)
    )
    db.delete(cat)
    db.commit()
    return {"deleted": True, "id": category_id, "moved_to": target_id, "moved_products": moved}


@router.patch("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    payload: ProductUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Mahsulot topilmadi")
    if payload.category_id is not None:
        product.category_id = payload.category_id
    if payload.title is not None:
        product.title = payload.title.strip()
    if payload.description is not None:
        product.description = payload.description.strip()
    if payload.price_uzs is not None:
        product.price_uzs = payload.price_uzs
    if payload.old_price_uzs is not None:
        product.old_price_uzs = payload.old_price_uzs if payload.old_price_uzs > 0 else None
    if payload.stock is not None:
        product.stock = payload.stock
    if payload.image_url is not None and payload.image_url.strip():
        product.image_url = payload.image_url.strip()
        product.gallery_json = json.dumps([payload.image_url.strip()])
    if payload.target_segments is not None:
        product.target_segments_json = json.dumps(payload.target_segments)
    if payload.is_featured is not None:
        product.is_featured = payload.is_featured
    if payload.is_active is not None:
        product.is_active = payload.is_active
    db.commit()
    db.refresh(product)
    return serialize_product(product, set())


@router.delete("/products/{product_id}")
def delete_product(
    product_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Mahsulot topilmadi")
    product.is_active = False
    db.commit()
    return {"deleted": True, "id": product_id}


@router.get("/news", response_model=list[AINewsOut])
def list_all_news(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(AINews).order_by(AINews.collected_at.desc()).limit(50).all()


@router.post("/news/collect")
async def trigger_news_collection(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return await collect_fresh_ai_news(db)


@router.patch("/news/{news_id}/{action}", response_model=AINewsOut)
def review_news(
    news_id: int,
    action: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Faqat approve yoki reject mumkin")

    news = db.query(AINews).filter(AINews.id == news_id).first()
    if not news:
        raise HTTPException(status_code=404, detail="Yangilik topilmadi")

    if action == "approve":
        news.verification_status = "approved"
        news.is_published = True
        news.title_uz = news.title_uz.replace("[Tekshiruvda] ", "")
    else:
        news.verification_status = "rejected"
        news.is_published = False

    db.commit()
    db.refresh(news)
    return news


@router.get("/backups", response_model=list[BackupLogOut])
def list_backups(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return db.query(BackupLog).order_by(BackupLog.id.desc()).limit(30).all()


@router.post("/backups", response_model=BackupLogOut)
def trigger_backup(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    return create_database_backup(db)


@router.get("/backups/export")
def export_backup_json(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    products = [serialize_product(p, set()) for p in db.query(Product).all()]
    orders = [serialize_order(o) for o in db.query(Order).order_by(Order.id.desc()).limit(200).all()]
    users = [
        {
            "id": u.id,
            "telegram_id": u.telegram_id,
            "first_name": u.first_name,
            "last_name": u.last_name,
            "username": u.username,
            "phone_number": u.phone_number,
            "is_phone_verified": u.is_phone_verified,
            "segment": u.segment,
            "visits_count": u.visits_count,
        }
        for u in db.query(User).all()
    ]
    return {
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "app": "OnaGo Super App",
        "counts": {
            "users": len(users),
            "products": len(products),
            "orders": len(orders),
        },
        "users": users,
        "products": products,
        "orders": orders,
    }
