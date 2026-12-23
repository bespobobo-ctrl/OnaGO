"use client";

import { useState } from "react";
import {
  Search,
  Heart,
  Plus,
  Minus,
  ShoppingCart,
  Star,
  Truck,
  ShieldCheck,
  X,
  CheckCircle2,
  PhoneCall,
} from "lucide-react";
import { CartSummary, Category, Order, Product, UserProfile } from "@/lib/types";
import { apiRequest, formatUZS } from "@/lib/api";
import { getTelegramWebApp, hapticImpact, hapticNotify, hapticSelect } from "@/lib/telegram";

interface Props {
  categories: Category[];
  products: Product[];
  cart: CartSummary;
  user: UserProfile | null;
  selectedProduct: Product | null;
  onSelectProduct: (p: Product | null) => void;
  onUpdateCart: (productId: number, quantity: number) => Promise<void>;
  onToggleFavorite: (productId: number) => Promise<void>;
  onOrderCreated: (order: Order) => void;
}

export function ShopTab({
  categories,
  products,
  cart,
  user,
  selectedProduct,
  onSelectProduct,
  onUpdateCart,
  onToggleFavorite,
  onOrderCreated,
}: Props) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<number | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  // Checkout state
  const [customerName, setCustomerName] = useState(user?.first_name || "");
  const [customerPhone, setCustomerPhone] = useState("+998");
  const [deliveryZone, setDeliveryZone] = useState<"tashkent" | "region" | "pickup">("tashkent");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [promoCode, setPromoCode] = useState("");
  const [useBonus, setUseBonus] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  const filtered = products.filter((p) => {
    if (activeCategory && p.category_id !== activeCategory) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    }
    return true;
  });

  const getQtyInCart = (productId: number) =>
    cart.items.find((i) => i.product_id === productId)?.quantity || 0;

  const openCartDrawer = () => {
    setCartOpen(true);
    setCreatedOrder(null);
    setOrderError("");
    getTelegramWebApp()?.enableClosingConfirmation?.();
  };

  const closeCartDrawer = () => {
    setCartOpen(false);
    getTelegramWebApp()?.disableClosingConfirmation?.();
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError("");
    setSubmitting(true);
    try {
      const idempotencyKey = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const order = await apiRequest<Order>("/api/shop/orders", {
        method: "POST",
        idempotencyKey,
        body: JSON.stringify({
          customer_name: customerName || user?.first_name || "Mijoz",
          customer_phone: customerPhone,
          delivery_zone: deliveryZone,
          delivery_address:
            deliveryZone === "pickup" ? "Do'kondan olib ketish (Toshkent)" : deliveryAddress,
          payment_method: paymentMethod,
          promo_code: promoCode || null,
          use_bonus: useBonus,
        }),
      });
      hapticNotify("success");
      setCreatedOrder(order);
      onOrderCreated(order);
    } catch (err) {
      hapticNotify("error");
      setOrderError(err instanceof Error ? err.message : "Buyurtmada xatolik");
    } finally {
      setSubmitting(false);
    }
  };

  const remainingForFree = Math.max(0, cart.free_delivery_threshold_uzs - cart.subtotal_uzs);

  return (
    <div className="space-y-4 px-4 pb-6 pt-3">
      {/* Header + Cart Button */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold">Onalar Do‘koni</h1>
          <p className="text-xs text-[var(--app-muted)]">Sifatli va tekshirilgan mahsulotlar</p>
        </div>
        <button
          type="button"
          onClick={openCartDrawer}
          className="relative inline-flex items-center gap-1.5 rounded-full ink-button px-4 py-2.5 text-xs font-bold active:scale-95 transition"
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Savatcha</span>
          {cart.items_count > 0 && (
            <span className="rounded-full bg-white/25 px-1.5 py-0.5 text-[10px]">
              {cart.items_count}
            </span>
          )}
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--app-muted)]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Mahsulot qidirish (masalan: Montessori, bodi...)"
          className="w-full rounded-2xl card-surface pl-10 pr-4 py-2.5 text-xs outline-none focus:border-[var(--app-primary)]"
        />
      </div>

      {/* Category Pills */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => {
            hapticSelect();
            setActiveCategory(null);
          }}
          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
            activeCategory === null
              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
              : "card-surface text-[var(--app-muted)]"
          }`}
        >
          Barchasi
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              hapticSelect();
              setActiveCategory(cat.id);
            }}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              activeCategory === cat.id
                ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] shadow-sm"
                : "card-surface text-[var(--app-muted)]"
            }`}
          >
            {cat.icon} {cat.name}
          </button>
        ))}
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-2 gap-3">
        {filtered.map((product) => {
          const qty = getQtyInCart(product.id);
          return (
            <div key={product.id} className="card-surface overflow-hidden rounded-[26px] flex flex-col">
              <div className="relative aspect-[4/3] bg-rose-50/40">
                <img
                  src={product.image_url}
                  alt={product.title}
                  onClick={() => onSelectProduct(product)}
                  className="h-full w-full object-cover cursor-pointer"
                />
                {product.discount_percent > 0 && (
                  <span className="absolute left-2 top-2 rounded-lg bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    -{product.discount_percent}%
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    hapticImpact("light");
                    onToggleFavorite(product.id);
                  }}
                  className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-rose-500 shadow-sm"
                >
                  <Heart className={`w-3.5 h-3.5 ${product.is_favorite ? "fill-rose-500" : ""}`} />
                </button>
              </div>
              <div className="p-2.5 flex flex-col flex-1 justify-between">
                <div>
                  <div className="flex items-center gap-1 text-[10px] text-[var(--app-muted)]">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                    <span className="font-semibold">{product.rating}</span>
                    <span>({product.reviews_count})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="mt-1 text-left text-xs font-bold leading-snug line-clamp-2"
                  >
                    {product.title}
                  </button>
                </div>

                <div className="mt-2.5">
                  <div className="text-xs font-extrabold text-[var(--app-primary)]">
                    {formatUZS(product.price_uzs)}
                  </div>
                  {product.old_price_uzs && (
                    <div className="text-[10px] text-[var(--app-muted)] line-through">
                      {formatUZS(product.old_price_uzs)}
                    </div>
                  )}

                  {qty > 0 ? (
                    <div className="mt-2 flex items-center justify-between rounded-xl soft-surface p-1">
                      <button
                        type="button"
                        onClick={() => {
                          hapticImpact("light");
                          onUpdateCart(product.id, qty - 1);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-surface)]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-extrabold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => {
                          hapticImpact("light");
                          onUpdateCart(product.id, qty + 1);
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-primary)] text-white"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        hapticImpact("medium");
                        onUpdateCart(product.id, 1);
                      }}
                      className="mt-2 w-full rounded-full ink-button py-2 text-xs font-bold active:scale-[0.98] transition"
                    >
                      Savatchaga
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Product Detail Bottom Sheet */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl card-surface p-5 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <span className="rounded-full soft-surface px-2.5 py-1 text-[11px] font-bold text-[var(--app-primary)]">
                {selectedProduct.category_name}
              </span>
              <button
                type="button"
                onClick={() => onSelectProduct(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <img
              src={selectedProduct.image_url}
              alt={selectedProduct.title}
              className="aspect-[16/10] w-full rounded-2xl object-cover"
            />

            <h2 className="mt-3 text-lg font-extrabold leading-snug">{selectedProduct.title}</h2>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-[var(--app-primary)]">
                {formatUZS(selectedProduct.price_uzs)}
              </span>
              {selectedProduct.old_price_uzs && (
                <span className="text-xs text-[var(--app-muted)] line-through">
                  {formatUZS(selectedProduct.old_price_uzs)}
                </span>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--app-muted)]">
              {selectedProduct.description}
            </p>

            <div className="mt-4 space-y-2 rounded-2xl soft-surface p-3 text-xs">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[var(--app-primary)] shrink-0" />
                <span>{selectedProduct.delivery_info}</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--app-sage)] shrink-0" />
                <span>{selectedProduct.return_policy}</span>
              </div>
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  hapticImpact("medium");
                  onUpdateCart(selectedProduct.id, getQtyInCart(selectedProduct.id) + 1);
                  onSelectProduct(null);
                  openCartDrawer();
                }}
                className="flex-1 rounded-2xl bg-[var(--app-primary)] py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25"
              >
                Savatchaga qo‘shish
              </button>
              <a
                href={`https://t.me/${process.env.NEXT_PUBLIC_BOT_USERNAME || "OnaGo_bot"}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center rounded-2xl card-surface px-4 text-xs font-bold"
              >
                <PhoneCall className="w-4 h-4 text-[var(--app-primary)]" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-t-3xl card-surface p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-extrabold">Savatcha va buyurtma</h2>
              <button
                type="button"
                onClick={closeCartDrawer}
                className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdOrder ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-14 h-14 text-[var(--app-sage)] mx-auto" />
                <h3 className="text-lg font-extrabold">Buyurtmangiz qabul qilindi!</h3>
                <p className="text-xs text-[var(--app-muted)]">
                  Buyurtma raqami: <strong className="text-[var(--app-text)]">#{createdOrder.order_number}</strong>
                  <br />
                  Jami summa: <strong>{formatUZS(createdOrder.total_uzs)}</strong>
                </p>
                <p className="text-xs text-[var(--app-muted)]">
                  Operatorimiz tez orada bog‘lanadi. Buyurtma holatini Profil bo‘limidan kuzatishingiz mumkin.
                </p>
                <button
                  type="button"
                  onClick={closeCartDrawer}
                  className="mt-2 w-full rounded-2xl bg-[var(--app-primary)] py-3 text-sm font-bold text-white"
                >
                  Ajoyib, yopish
                </button>
              </div>
            ) : cart.items.length === 0 ? (
              <div className="py-10 text-center text-sm text-[var(--app-muted)]">
                Savatchangiz hozircha bo‘sh 🛍️
              </div>
            ) : (
              <form onSubmit={handleCheckout} className="space-y-4">
                {remainingForFree > 0 ? (
                  <div className="rounded-xl soft-surface px-3 py-2 text-[11px] text-[var(--app-primary)] font-semibold">
                    Bepul yetkazib berish (Toshkent) uchun yana {formatUZS(remainingForFree)} qo‘shing
                  </div>
                ) : (
                  <div className="rounded-xl bg-emerald-500/10 px-3 py-2 text-[11px] text-[var(--app-sage)] font-semibold">
                    ✓ Toshkent bo‘ylab bepul yetkazib berish faollashdi!
                  </div>
                )}

                <div className="space-y-2.5">
                  {cart.items.map((item) => (
                    <div key={item.product_id} className="flex items-center gap-3 rounded-2xl border border-[var(--app-border)] p-2.5">
                      <img src={item.image_url} alt={item.title} className="h-14 w-14 rounded-xl object-cover" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold line-clamp-1">{item.title}</div>
                        <div className="text-xs font-extrabold text-[var(--app-primary)] mt-0.5">
                          {formatUZS(item.line_total_uzs)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onUpdateCart(item.product_id, item.quantity - 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg soft-surface"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-bold w-5 text-center">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateCart(item.product_id, item.quantity + 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--app-primary)] text-white"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Delivery & Contact */}
                <div className="space-y-2.5 pt-2 border-t border-[var(--app-border)]">
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ismingiz"
                    className="w-full rounded-xl card-surface px-3.5 py-2.5 text-xs outline-none focus:border-[var(--app-primary)]"
                  />
                  <input
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="w-full rounded-xl card-surface px-3.5 py-2.5 text-xs outline-none focus:border-[var(--app-primary)]"
                  />

                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "tashkent", label: "Toshkent (20k)" },
                      { id: "region", label: "Viloyat (35k)" },
                      { id: "pickup", label: "Olib ketish (0)" },
                    ].map((z) => (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setDeliveryZone(z.id as "tashkent" | "region" | "pickup")}
                        className={`rounded-xl py-2 px-2 text-[11px] font-bold border ${
                          deliveryZone === z.id
                            ? "border-[var(--app-primary)] bg-rose-500/10 text-[var(--app-primary)]"
                            : "border-[var(--app-border)] text-[var(--app-muted)]"
                        }`}
                      >
                        {z.label}
                      </button>
                    ))}
                  </div>

                  {deliveryZone !== "pickup" && (
                    <input
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Aniq yetkazib berish manzili"
                      className="w-full rounded-xl card-surface px-3.5 py-2.5 text-xs outline-none focus:border-[var(--app-primary)]"
                    />
                  )}

                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--app-muted)]">
                      To‘lov usuli
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: "cash", label: "💵 Naqd to‘lov" },
                        { id: "card_transfer", label: "💳 Karta o‘tkazma" },
                        { id: "click", label: "⚡ Click" },
                        { id: "payme", label: "💠 Payme" },
                        { id: "telegram_stars", label: "⭐ Telegram Stars" },
                      ].map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => {
                            hapticSelect();
                            setPaymentMethod(pm.id);
                          }}
                          className={`rounded-xl py-2 px-2.5 text-[11px] font-bold text-left transition border ${
                            paymentMethod === pm.id
                              ? "bg-[var(--app-ink)] text-[var(--app-ink-contrast)] border-transparent shadow-sm"
                              : "soft-surface text-[var(--app-text)] border-[var(--app-border-subtle)]"
                          }`}
                        >
                          {pm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promokod (masalan: ONA10)"
                      className="flex-1 rounded-xl card-surface px-3.5 py-2 text-xs outline-none"
                    />
                    {user && user.bonus_points > 0 && (
                      <label className="inline-flex items-center gap-1.5 rounded-xl soft-surface px-2.5 text-[11px] font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={useBonus}
                          onChange={(e) => setUseBonus(e.target.checked)}
                        />
                        Bonus ({formatUZS(user.bonus_points)})
                      </label>
                    )}
                  </div>
                </div>

                {orderError && (
                  <div className="rounded-xl bg-red-500/10 px-3 py-2 text-xs text-red-500 font-semibold">
                    {orderError}
                  </div>
                )}

                <div className="flex items-center justify-between text-sm font-extrabold pt-1">
                  <span>Mahsulotlar jami:</span>
                  <span className="text-[var(--app-primary)]">{formatUZS(cart.subtotal_uzs)}</span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-2xl bg-[var(--app-primary)] py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 disabled:opacity-60"
                >
                  {submitting ? "Yuborilmoqda..." : "Buyurtmani tasdiqlash"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
