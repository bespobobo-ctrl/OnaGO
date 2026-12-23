import json
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import CartItem, Category, Favorite, Order, OrderItem, Product, User
from ..schemas import (
    CartItemOut,
    CartSummaryOut,
    CartUpdateIn,
    CategoryOut,
    OrderCreateIn,
    OrderItemOut,
    OrderOut,
    ProductOut,
)
from ..security import get_current_user
from ..services.telegram_bot import STATUS_LABELS_UZ, notify_new_order

router = APIRouter(prefix="/api/shop", tags=["Online Shop"])

DELIVERY_FEES = {
    "tashkent": 20000,
    "region": 35000,
    "pickup": 0,
}
FREE_DELIVERY_THRESHOLD = 300000


def serialize_product(p: Product, fav_ids: set[int]) -> ProductOut:
    discount = 0
    if p.old_price_uzs and p.old_price_uzs > p.price_uzs:
        discount = round(((p.old_price_uzs - p.price_uzs) / p.old_price_uzs) * 100)
    return ProductOut(
        id=p.id,
        category_id=p.category_id,
        category_name=p.category.name if p.category else "",
        title=p.title,
        slug=p.slug,
        description=p.description,
        price_uzs=p.price_uzs,
        old_price_uzs=p.old_price_uzs,
        discount_percent=discount,
        stock=p.stock,
        image_url=p.image_url,
        gallery=json.loads(p.gallery_json or "[]"),
        video_url=p.video_url,
        target_segments=json.loads(p.target_segments_json or "[]"),
        delivery_info=p.delivery_info,
        return_policy=p.return_policy,
        is_featured=p.is_featured,
        rating=p.rating,
        reviews_count=p.reviews_count,
        is_favorite=p.id in fav_ids,
    )


def serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        status=order.status,
        status_label=STATUS_LABELS_UZ.get(order.status, order.status),
        payment_method=order.payment_method,
        delivery_zone=order.delivery_zone,
        delivery_fee_uzs=order.delivery_fee_uzs,
        subtotal_uzs=order.subtotal_uzs,
        discount_uzs=order.discount_uzs,
        total_uzs=order.total_uzs,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        delivery_address=order.delivery_address,
        note=order.note,
        created_at=order.created_at,
        items=[OrderItemOut.model_validate(i) for i in order.items],
    )


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    return db.query(Category).order_by(Category.sort_order.asc()).all()


@router.get("/products", response_model=list[ProductOut])
def list_products(
    category_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    segment: str | None = Query(default=None),
    featured_only: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Product).filter(Product.is_active.is_(True))
    if category_id:
        query = query.filter(Product.category_id == category_id)
    if featured_only:
        query = query.filter(Product.is_featured.is_(True))
    if q:
        pattern = f"%{q.strip()}%"
        query = query.filter(Product.title.ilike(pattern) | Product.description.ilike(pattern))

    products = query.order_by(Product.is_featured.desc(), Product.id.desc()).all()
    if segment:
        matched = [p for p in products if segment in json.loads(p.target_segments_json or "[]")]
        if matched:
            products = matched

    fav_ids = {
        f.item_id
        for f in db.query(Favorite)
        .filter(Favorite.user_id == user.id, Favorite.item_type == "product")
        .all()
    }
    return [serialize_product(p, fav_ids) for p in products]


@router.get("/cart", response_model=CartSummaryOut)
def get_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(CartItem).filter(CartItem.user_id == user.id).all()
    items: list[CartItemOut] = []
    subtotal = 0
    total_qty = 0
    for row in rows:
        if not row.product or not row.product.is_active:
            continue
        line_total = row.product.price_uzs * row.quantity
        subtotal += line_total
        total_qty += row.quantity
        items.append(
            CartItemOut(
                product_id=row.product_id,
                title=row.product.title,
                price_uzs=row.product.price_uzs,
                old_price_uzs=row.product.old_price_uzs,
                image_url=row.product.image_url,
                quantity=row.quantity,
                line_total_uzs=line_total,
            )
        )
    return CartSummaryOut(
        items=items,
        items_count=total_qty,
        subtotal_uzs=subtotal,
        free_delivery_threshold_uzs=FREE_DELIVERY_THRESHOLD,
    )


@router.post("/cart", response_model=CartSummaryOut)
def update_cart(
    payload: CartUpdateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.query(Product).filter(Product.id == payload.product_id, Product.is_active.is_(True)).first()
    if not product:
        raise HTTPException(status_code=404, detail="Mahsulot topilmadi")

    existing = (
        db.query(CartItem)
        .filter(CartItem.user_id == user.id, CartItem.product_id == payload.product_id)
        .first()
    )
    if payload.quantity <= 0:
        if existing:
            db.delete(existing)
    else:
        if payload.quantity > product.stock:
            raise HTTPException(status_code=400, detail=f"Omborda faqat {product.stock} dona qolgan")
        if existing:
            existing.quantity = payload.quantity
        else:
            db.add(CartItem(user_id=user.id, product_id=payload.product_id, quantity=payload.quantity))

    db.commit()
    return get_cart(user=user, db=db)


@router.post("/favorites/{item_type}/{item_id}")
def toggle_favorite(
    item_type: str,
    item_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if item_type not in ("product", "article"):
        raise HTTPException(status_code=400, detail="Noto'g'ri sevimli turi")

    existing = (
        db.query(Favorite)
        .filter(
            Favorite.user_id == user.id,
            Favorite.item_type == item_type,
            Favorite.item_id == item_id,
        )
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"is_favorite": False}

    db.add(Favorite(user_id=user.id, item_type=item_type, item_id=item_id))
    db.commit()
    return {"is_favorite": True}


@router.get("/favorites/products", response_model=list[ProductOut])
def list_favorite_products(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fav_ids = {
        f.item_id
        for f in db.query(Favorite)
        .filter(Favorite.user_id == user.id, Favorite.item_type == "product")
        .all()
    }
    if not fav_ids:
        return []
    products = db.query(Product).filter(Product.id.in_(fav_ids), Product.is_active.is_(True)).all()
    return [serialize_product(p, fav_ids) for p in products]


@router.post("/orders", response_model=OrderOut)
def create_order(
    payload: OrderCreateIn,
    background_tasks: BackgroundTasks,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Idempotency protection: prevent duplicate orders on double tap / retry
    if idempotency_key:
        existing_order = (
            db.query(Order)
            .filter(Order.idempotency_key == idempotency_key, Order.user_id == user.id)
            .first()
        )
        if existing_order:
            return serialize_order(existing_order)

    cart_rows = db.query(CartItem).filter(CartItem.user_id == user.id).all()
    if not cart_rows:
        raise HTTPException(status_code=400, detail="Savatchangiz bo'sh")

    # Backend-only price & discount calculation
    subtotal = 0
    order_items: list[OrderItem] = []
    for row in cart_rows:
        product = row.product
        if not product or not product.is_active:
            raise HTTPException(status_code=400, detail="Savatchadagi mahsulot mavjud emas")
        if row.quantity > product.stock:
            raise HTTPException(status_code=400, detail=f"{product.title} yetarli miqdorda emas")
        line_total = product.price_uzs * row.quantity
        subtotal += line_total
        product.stock -= row.quantity
        order_items.append(
            OrderItem(
                product_id=product.id,
                product_title=product.title,
                unit_price_uzs=product.price_uzs,
                quantity=row.quantity,
                line_total_uzs=line_total,
            )
        )

    discount = 0
    if payload.promo_code:
        code_upper = payload.promo_code.strip().upper()
        if code_upper == "ONA10":
            discount += int(subtotal * 0.10)
        elif code_upper.startswith("QOR15") and subtotal >= 100000:
            discount += 15000
        elif code_upper.startswith("QOR35") and subtotal >= 200000:
            discount += 35000
        elif code_upper.startswith("QOR70") and subtotal >= 350000:
            discount += 70000

    if payload.use_bonus and user.bonus_points > 0:
        max_bonus = min(user.bonus_points, int(subtotal * 0.20))
        discount += max_bonus
        user.bonus_points -= max_bonus

    delivery_fee = DELIVERY_FEES.get(payload.delivery_zone, 20000)
    if subtotal >= FREE_DELIVERY_THRESHOLD and payload.delivery_zone != "region":
        delivery_fee = 0

    total = max(0, subtotal - discount + delivery_fee)
    order_number = f"ON-{datetime.now(timezone.utc).strftime('%y%m%d')}-{secrets.token_hex(2).upper()}"

    order = Order(
        order_number=order_number,
        user_id=user.id,
        idempotency_key=idempotency_key,
        status="accepted",
        payment_method=payload.payment_method,
        delivery_zone=payload.delivery_zone,
        delivery_fee_uzs=delivery_fee,
        subtotal_uzs=subtotal,
        discount_uzs=discount,
        total_uzs=total,
        customer_name=payload.customer_name.strip(),
        customer_phone=payload.customer_phone.strip(),
        delivery_address=payload.delivery_address.strip(),
        note=payload.note,
        items=order_items,
    )
    db.add(order)

    # Clear cart, award 2% cashback bonus points, and award Qor Parcha snowflakes
    for row in cart_rows:
        db.delete(row)
    user.bonus_points += int(total * 0.02)
    tier_mult = 2.0 if user.snowflake_lifetime >= 300 else 1.5 if user.snowflake_lifetime >= 100 else 1.0
    earned_snow = max(10, round((subtotal / 25000) * 3 * tier_mult))
    user.snowflake_balance += earned_snow
    user.snowflake_lifetime += earned_snow

    db.commit()
    db.refresh(order)

    background_tasks.add_task(notify_new_order, order)
    return serialize_order(order)


@router.get("/orders", response_model=list[OrderOut])
def list_my_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    orders = db.query(Order).filter(Order.user_id == user.id).order_by(Order.id.desc()).all()
    return [serialize_order(o) for o in orders]
