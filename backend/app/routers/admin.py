import json
import re

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AINews, Article, BackupLog, Order, Product, User
from ..schemas import AINewsOut, BackupLogOut, OrderOut, OrderStatusUpdate, ProductCreate, ProductOut
from ..security import require_admin
from ..services.backup_service import create_database_backup
from ..services.news_engine import collect_fresh_ai_news
from ..services.telegram_bot import STATUS_LABELS_UZ, notify_order_status_change
from .shop import serialize_order, serialize_product

router = APIRouter(prefix="/api/admin", tags=["Admin Panel & Backups"])


@router.get("/stats")
def get_admin_stats(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    orders = db.query(Order).all()
    revenue = sum(o.total_uzs for o in orders if o.status != "cancelled")
    return {
        "users_count": db.query(User).count(),
        "products_count": db.query(Product).filter(Product.is_active.is_(True)).count(),
        "orders_count": len(orders),
        "pending_orders_count": sum(1 for o in orders if o.status in ("accepted", "confirmed", "preparing")),
        "revenue_uzs": revenue,
        "articles_count": db.query(Article).count(),
        "pending_news_count": db.query(AINews).filter(AINews.verification_status == "pending").count(),
        "backups_count": db.query(BackupLog).count(),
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
