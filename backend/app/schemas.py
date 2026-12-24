from datetime import datetime
from pydantic import BaseModel, Field


class UserOut(BaseModel):
    id: int
    telegram_id: int
    first_name: str
    last_name: str | None = None
    username: str | None = None
    photo_url: str | None = None
    login: str | None = None
    phone_number: str | None = None
    is_phone_verified: bool = False
    auth_method: str = "telegram"
    segment: str | None = None
    is_admin: bool
    notify_daily_tip: bool
    notify_discounts: bool
    notify_news: bool
    notify_orders: bool
    bonus_points: int

    model_config = {"from_attributes": True}


class AuthRegisterIn(BaseModel):
    login: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)
    first_name: str | None = Field(default=None, max_length=128)
    phone_number: str | None = Field(default=None, max_length=32)


class AuthLoginIn(BaseModel):
    login: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)


class PhoneVerifyIn(BaseModel):
    phone_number: str = Field(..., min_length=7, max_length=32)
    source: str = Field(default="telegram_contact", max_length=32)


class ProfileUpdateIn(BaseModel):
    first_name: str | None = Field(default=None, min_length=2, max_length=64)
    last_name: str | None = Field(default=None, max_length=64)
    username: str | None = Field(default=None, max_length=32)
    photo_url: str | None = Field(default=None, max_length=450000)


class OnboardingUpdate(BaseModel):
    segment: str = Field(..., min_length=2, max_length=64)


class NotificationSettingsUpdate(BaseModel):
    notify_daily_tip: bool
    notify_discounts: bool
    notify_news: bool
    notify_orders: bool


class CategoryOut(BaseModel):
    id: int
    slug: str
    name: str
    icon: str
    description: str

    model_config = {"from_attributes": True}


class ProductOut(BaseModel):
    id: int
    category_id: int
    category_name: str = ""
    title: str
    slug: str
    description: str
    price_uzs: int
    old_price_uzs: int | None = None
    discount_percent: int = 0
    stock: int
    image_url: str
    gallery: list[str] = []
    video_url: str | None = None
    target_segments: list[str] = []
    delivery_info: str
    return_policy: str
    is_featured: bool
    rating: float
    reviews_count: int
    is_favorite: bool = False


class ProductCreate(BaseModel):
    category_id: int
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5)
    price_uzs: int = Field(..., gt=0)
    old_price_uzs: int | None = None
    stock: int = Field(default=15, ge=0)
    image_url: str
    target_segments: list[str] = []
    is_featured: bool = False


class ProductUpdate(BaseModel):
    category_id: int | None = None
    title: str | None = Field(default=None, min_length=3, max_length=200)
    description: str | None = Field(default=None, min_length=5)
    price_uzs: int | None = Field(default=None, gt=0)
    old_price_uzs: int | None = None
    stock: int | None = Field(default=None, ge=0)
    image_url: str | None = None
    target_segments: list[str] | None = None
    is_featured: bool | None = None
    is_active: bool | None = None


class CartUpdateIn(BaseModel):
    product_id: int
    quantity: int = Field(..., ge=0, le=50)


class CartItemOut(BaseModel):
    product_id: int
    title: str
    price_uzs: int
    old_price_uzs: int | None = None
    image_url: str
    quantity: int
    line_total_uzs: int


class CartSummaryOut(BaseModel):
    items: list[CartItemOut]
    items_count: int
    subtotal_uzs: int
    free_delivery_threshold_uzs: int = 300000


class OrderCreateIn(BaseModel):
    customer_name: str = Field(..., min_length=2, max_length=128)
    customer_phone: str = Field(..., min_length=7, max_length=32)
    delivery_zone: str = Field(default="tashkent")  # tashkent | region | pickup
    delivery_address: str = Field(..., min_length=5, max_length=500)
    payment_method: str = Field(default="cash")  # cash | card_transfer | click | payme | telegram_stars
    promo_code: str | None = None
    use_bonus: bool = False
    note: str | None = None


class OrderItemOut(BaseModel):
    product_id: int
    product_title: str
    unit_price_uzs: int
    quantity: int
    line_total_uzs: int

    model_config = {"from_attributes": True}


class OrderOut(BaseModel):
    id: int
    order_number: str
    status: str
    status_label: str
    payment_method: str
    delivery_zone: str
    delivery_fee_uzs: int
    subtotal_uzs: int
    discount_uzs: int
    total_uzs: int
    customer_name: str
    customer_phone: str
    delivery_address: str
    note: str | None = None
    created_at: datetime
    items: list[OrderItemOut]


class OrderStatusUpdate(BaseModel):
    status: str  # accepted | confirmed | preparing | delivering | completed | cancelled


class ArticleOut(BaseModel):
    id: int
    slug: str
    title: str
    summary: str
    content: str
    category: str
    target_segments: list[str]
    source_name: str
    source_url: str | None = None
    published_at: datetime
    is_expert_verified: bool
    expert_name: str | None = None
    image_url: str
    linked_products: list[ProductOut] = []
    read_minutes: int
    views_count: int
    is_favorite: bool = False


class AIToolOut(BaseModel):
    id: int
    name: str
    category: str
    description: str
    how_it_helps_mothers: str
    url: str
    is_free: bool
    uzbek_supported: bool
    icon: str

    model_config = {"from_attributes": True}


class AINewsOut(BaseModel):
    id: int
    title_uz: str
    original_title: str
    source_name: str
    original_url: str
    published_at: datetime
    collected_at: datetime
    summary_uz: str
    relevance_for_mothers: str
    verification_status: str
    is_published: bool

    model_config = {"from_attributes": True}


class AIChatIn(BaseModel):
    message: str = Field(..., min_length=2, max_length=1200)


class AIChatMessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime

    model_config = {"from_attributes": True}


class BudgetEntryIn(BaseModel):
    entry_type: str = Field(..., pattern="^(income|expense)$")
    category: str = Field(..., min_length=2, max_length=64)
    title: str = Field(..., min_length=2, max_length=160)
    amount_uzs: int = Field(..., gt=0)


class BudgetEntryOut(BaseModel):
    id: int
    entry_type: str
    category: str
    title: str
    amount_uzs: int
    created_at: datetime

    model_config = {"from_attributes": True}


class BackupLogOut(BaseModel):
    id: int
    filename: str
    size_bytes: int
    db_engine: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=128)
    icon: str = Field(default="🛍️", max_length=32)
    description: str = Field(default="", max_length=255)


class CategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=128)
    icon: str | None = Field(default=None, max_length=32)
    description: str | None = Field(default=None, max_length=255)


class CategoryReorderIn(BaseModel):
    ordered_ids: list[int]
