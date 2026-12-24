export interface UserProfile {
  id: number;
  telegram_id: number;
  first_name: string;
  last_name?: string | null;
  username?: string | null;
  photo_url?: string | null;
  login?: string | null;
  phone_number?: string | null;
  is_phone_verified?: boolean;
  auth_method?: "telegram" | "password" | string;
  segment?: string | null;
  is_admin: boolean;
  notify_daily_tip: boolean;
  notify_discounts: boolean;
  notify_news: boolean;
  notify_orders: boolean;
  bonus_points: number;
}

export interface SegmentOption {
  id: string;
  label: string;
  emoji: string;
  desc: string;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  icon: string;
  description: string;
}

export interface Product {
  id: number;
  category_id: number;
  category_name: string;
  title: string;
  slug: string;
  description: string;
  price_uzs: number;
  cost_price_uzs?: number | null;
  old_price_uzs?: number | null;
  discount_percent: number;
  stock: number;
  image_url: string;
  gallery: string[];
  video_url?: string | null;
  target_segments: string[];
  delivery_info: string;
  return_policy: string;
  is_featured: boolean;
  rating: number;
  reviews_count: number;
  is_favorite: boolean;
}

export interface CartItem {
  product_id: number;
  title: string;
  price_uzs: number;
  cost_price_uzs?: number | null;
  old_price_uzs?: number | null;
  image_url: string;
  quantity: number;
  line_total_uzs: number;
}

export interface CartSummary {
  items: CartItem[];
  items_count: number;
  subtotal_uzs: number;
  free_delivery_threshold_uzs: number;
}

export interface OrderItem {
  product_id: number;
  product_title: string;
  unit_price_uzs: number;
  quantity: number;
  line_total_uzs: number;
}

export interface Order {
  id: number;
  order_number: string;
  status: string;
  status_label: string;
  payment_method: string;
  delivery_zone: string;
  delivery_fee_uzs: number;
  subtotal_uzs: number;
  discount_uzs: number;
  total_uzs: number;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  note?: string | null;
  created_at: string;
  items: OrderItem[];
}

export interface Article {
  id: number;
  slug: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  target_segments: string[];
  source_name: string;
  source_url?: string | null;
  published_at: string;
  is_expert_verified: boolean;
  expert_name?: string | null;
  image_url: string;
  linked_products: Product[];
  read_minutes: number;
  views_count: number;
  is_favorite: boolean;
}

export interface AITool {
  id: number;
  name: string;
  category: string;
  description: string;
  how_it_helps_mothers: string;
  url: string;
  is_free: boolean;
  uzbek_supported: boolean;
  icon: string;
}

export interface AINews {
  id: number;
  title_uz: string;
  original_title: string;
  source_name: string;
  original_url: string;
  published_at: string;
  collected_at: string;
  summary_uz: string;
  relevance_for_mothers: string;
  verification_status: string;
  is_published: boolean;
}

export interface AIChatMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface BudgetEntry {
  id: number;
  entry_type: "income" | "expense";
  category: string;
  title: string;
  amount_uzs: number;
  created_at: string;
}

export interface BudgetSummary {
  total_income_uzs: number;
  total_expense_uzs: number;
  balance_uzs: number;
  entries: BudgetEntry[];
}

export interface HomeFeed {
  greeting: string;
  daily_tip: string;
  promo: {
    code: string;
    title: string;
    subtitle: string;
  };
  featured_products: Product[];
  popular_articles: Article[];
  latest_news: AINews[];
}

export interface AdminUserRow {
  id: number;
  name: string;
  username?: string | null;
  phone_number?: string | null;
  is_phone_verified: boolean;
  segment?: string | null;
  favorite_section?: string | null;
  status: "active" | "inactive";
  visits_count: number;
  orders_count: number;
  last_active_at: string;
  first_seen_at?: string | null;
}

export interface DailyVisitPoint {
  label: string;
  visits: number;
}

export interface DailyRevenuePoint {
  label: string;
  revenue_uzs: number;
  orders_count: number;
}

export interface FeatureUsageStat {
  key: string;
  label: string;
  visits: number;
  percent: number;
}

export interface AdminTopProduct {
  id: number;
  title: string;
  image_url: string;
  stock: number;
  sold_count: number;
  revenue_uzs: number;
}

export interface AdminStats {
  users_count: number;
  active_users_count: number;
  inactive_users_count: number;
  new_users_today?: number;
  verified_users_count: number;
  total_visits: number;
  today_visits: number;
  conversion_rate?: number;
  products_count: number;
  low_stock_count: number;
  orders_count: number;
  pending_orders_count: number;
  revenue_uzs: number;
  avg_order_uzs: number;
  articles_count: number;
  pending_news_count: number;
  backups_count: number;
  weekly_visits: DailyVisitPoint[];
  weekly_revenue?: DailyRevenuePoint[];
  feature_usage?: FeatureUsageStat[];
  top_products?: AdminTopProduct[];
  users_list: AdminUserRow[];
}

export interface BackupLog {
  id: number;
  filename: string;
  size_bytes: number;
  db_engine: string;
  status: string;
  created_at: string;
}
