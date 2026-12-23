"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { clearAuthSession, loadAuthSession } from "@/lib/authStore";
import { getTelegramWebApp, hapticNotify, initTelegramMiniApp } from "@/lib/telegram";
import {
  AIChatMessage,
  AINews,
  AITool,
  Article,
  BudgetSummary,
  CartSummary,
  Category,
  HomeFeed,
  Order,
  Product,
  SegmentOption,
  UserProfile,
} from "@/lib/types";
import { BottomNav, TabKey } from "@/components/BottomNav";
import { OnboardingModal } from "@/components/OnboardingModal";
import { HomeTab } from "@/components/HomeTab";
import { ShopTab } from "@/components/ShopTab";
import { ContentTab } from "@/components/ContentTab";
import { AiTab } from "@/components/AiTab";
import { ProfileTab } from "@/components/ProfileTab";
import { AdminPanel } from "@/components/AdminPanel";
import { WinterAtmosphere } from "@/components/WinterAtmosphere";
import { AuthGate } from "@/components/AuthGate";

export default function SuperAppPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("home");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [segments, setSegments] = useState<SegmentOption[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [homeFeed, setHomeFeed] = useState<HomeFeed | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartSummary>({
    items: [],
    items_count: 0,
    subtotal_uzs: 0,
    free_delivery_threshold_uzs: 300000,
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [devCalendar, setDevCalendar] = useState<
    { age: string; segment: string; milestone: string; tip: string }[]
  >([]);
  const [aiChat, setAiChat] = useState<AIChatMessage[]>([]);
  const [aiTools, setAiTools] = useState<AITool[]>([]);
  const [aiNews, setAiNews] = useState<AINews[]>([]);
  const [budget, setBudget] = useState<BudgetSummary | null>(null);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [winterEnabled, setWinterEnabled] = useState(true);
  const [toast, setToast] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (localStorage.getItem("onalar_winter_fx") === "off") {
      setWinterEnabled(false);
    }
  }, []);

  const handleToggleWinter = () => {
    setWinterEnabled((prev) => {
      const next = !prev;
      localStorage.setItem("onalar_winter_fx", next ? "on" : "off");
      return next;
    });
  };

  const flashToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  };

  const loadAllData = useCallback(async () => {
    try {
      setErrorMsg("");
      const [me, segs, feed, cats, prods, crt, ords, arts, cal, chat, tools, news, bdg] =
        await Promise.all([
          apiRequest<UserProfile>("/api/auth/me"),
          apiRequest<SegmentOption[]>("/api/profile/segments"),
          apiRequest<HomeFeed>("/api/content/home"),
          apiRequest<Category[]>("/api/shop/categories"),
          apiRequest<Product[]>("/api/shop/products"),
          apiRequest<CartSummary>("/api/shop/cart"),
          apiRequest<Order[]>("/api/shop/orders"),
          apiRequest<Article[]>("/api/content/articles"),
          apiRequest<{ age: string; segment: string; milestone: string; tip: string }[]>(
            "/api/content/dev-calendar"
          ),
          apiRequest<AIChatMessage[]>("/api/ai/chat"),
          apiRequest<AITool[]>("/api/ai/tools"),
          apiRequest<AINews[]>("/api/ai/news"),
          apiRequest<BudgetSummary>("/api/ai/budget"),
        ]);

      setUser(me);
      setSegments(segs);
      if (!me.segment) setShowOnboarding(true);
      setHomeFeed(feed);
      setCategories(cats);
      setProducts(prods);
      setCart(crt);
      setOrders(ords);
      setArticles(arts);
      setDevCalendar(cal);
      setAiChat(chat);
      setAiTools(tools);
      setAiNews(news);
      setBudget(bdg);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Backend bilan bog'lanib bo'lmadi (http://localhost:8000 ishlayotganini tekshiring)"
      );
    }
  }, []);

  useEffect(() => {
    initTelegramMiniApp();
    const existingSession = loadAuthSession();
    if (existingSession?.authenticated) {
      setIsAuthenticated(true);
      const isAdm = existingSession.role === "admin";
      setIsAdminSession(isAdm);
      if (isAdm) setAdminOpen(true);
      loadAllData();
    }
    setAuthChecked(true);
  }, [loadAllData]);

  // Telegram native BackButton integration
  useEffect(() => {
    const tg = getTelegramWebApp();
    if (!tg?.BackButton) return;
    const hasModal = Boolean(selectedProduct || selectedArticle || adminOpen);
    if (hasModal) {
      const handleBack = () => {
        if (adminOpen) setAdminOpen(false);
        else if (selectedProduct) setSelectedProduct(null);
        else if (selectedArticle) setSelectedArticle(null);
      };
      tg.BackButton.show();
      tg.BackButton.onClick(handleBack);
      return () => {
        tg.BackButton?.offClick(handleBack);
        tg.BackButton?.hide();
      };
    }
    tg.BackButton.hide();
  }, [selectedProduct, selectedArticle, adminOpen]);

  const handleSelectSegment = async (segmentId: string) => {
    const updated = await apiRequest<UserProfile>("/api/profile/onboarding", {
      method: "POST",
      body: JSON.stringify({ segment: segmentId }),
    });
    setUser(updated);
    setShowOnboarding(false);
    hapticNotify("success");
    flashToast("Sizning bo‘limingiz saqlandi!");
    await loadAllData();
  };

  const handleUpdateCart = async (productId: number, quantity: number) => {
    const updatedCart = await apiRequest<CartSummary>("/api/shop/cart", {
      method: "POST",
      body: JSON.stringify({ product_id: productId, quantity }),
    });
    setCart(updatedCart);
    if (quantity > 0) flashToast("Savatchaga qo‘shildi 🛍️");
  };

  const handleQuickAddToCart = async (productId: number) => {
    const currentQty = cart.items.find((i) => i.product_id === productId)?.quantity || 0;
    await handleUpdateCart(productId, currentQty + 1);
  };

  const handleToggleFavorite = async (productId: number) => {
    const res = await apiRequest<{ is_favorite: boolean }>(`/api/shop/favorites/product/${productId}`, {
      method: "POST",
    });
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, is_favorite: res.is_favorite } : p))
    );
    setHomeFeed((prev) =>
      prev
        ? {
            ...prev,
            featured_products: prev.featured_products.map((p) =>
              p.id === productId ? { ...p, is_favorite: res.is_favorite } : p
            ),
          }
        : prev
    );
    flashToast(res.is_favorite ? "Sevimlilarga qo‘shildi ❤️" : "Sevimlilardan olib tashlandi");
  };

  const handleLogout = () => {
    clearAuthSession();
    setIsAuthenticated(false);
    setIsAdminSession(false);
    setActiveTab("home");
    setShowOnboarding(false);
    setAdminOpen(false);
    flashToast("Hisobdan chiqildi");
  };

  if (!authChecked) {
    return (
      <main className="mx-auto min-h-screen max-w-md relative flex items-center justify-center">
        <WinterAtmosphere enabled={winterEnabled} />
        <div className="card-surface rounded-full px-5 py-2.5 text-xs font-extrabold text-[var(--app-muted)]">
          OnaGo yuklanmoqda...
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto min-h-screen max-w-md relative">
        <WinterAtmosphere enabled={winterEnabled} />
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#22181c] px-4 py-2 text-xs font-bold text-white shadow-xl">
            {toast}
          </div>
        )}
        <AuthGate
          onAuthenticated={async (authedUser, session) => {
            const isAdm = session.role === "admin";
            setUser({ ...authedUser, is_admin: isAdm });
            setIsAdminSession(isAdm);
            setIsAuthenticated(true);
            if (isAdm) {
              setAdminOpen(true);
              setShowOnboarding(false);
              flashToast("Admin Panelga xush kelibsiz!");
            } else {
              flashToast(
                session.isPhoneVerified
                  ? "Telegram raqamingiz tasdiqlandi ✓"
                  : `Xush kelibsiz, ${authedUser.first_name}! 🌷`
              );
            }
            await loadAllData();
          }}
        />
      </main>
    );
  }

  if (isAdminSession && adminOpen) {
    return (
      <main className="mx-auto min-h-screen max-w-md relative">
        <WinterAtmosphere enabled={winterEnabled} />
        {toast && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#22181c] px-4 py-2 text-xs font-bold text-white shadow-xl">
            {toast}
          </div>
        )}
        <AdminPanel
          categories={categories}
          fullScreen
          onClose={() => setAdminOpen(false)}
          onLogout={handleLogout}
          onDataChanged={loadAllData}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-screen max-w-md relative">
      <WinterAtmosphere enabled={winterEnabled} />
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#22181c] px-4 py-2 text-xs font-bold text-white shadow-xl">
          {toast}
        </div>
      )}

      {errorMsg && (
        <div className="m-4 rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-xs text-red-500 space-y-2">
          <div className="font-bold">Ulanishda xatolik:</div>
          <div>{errorMsg}</div>
          <button
            type="button"
            onClick={loadAllData}
            className="rounded-xl bg-red-500 px-3 py-1.5 font-bold text-white"
          >
            Qayta urinish
          </button>
        </div>
      )}

      {activeTab === "home" && (
        <HomeTab
          feed={homeFeed}
          user={user}
          segments={segments}
          cartCount={cart.items_count}
          winterEnabled={winterEnabled}
          onToggleWinter={handleToggleWinter}
          onOpenSegmentPicker={() => setShowOnboarding(true)}
          onNavigate={setActiveTab}
          onAddToCart={handleQuickAddToCart}
          onToggleFavorite={handleToggleFavorite}
          onOpenProduct={(p) => {
            setSelectedProduct(p);
            setActiveTab("shop");
          }}
          onOpenArticle={(a) => {
            setSelectedArticle(a);
            setActiveTab("content");
          }}
        />
      )}

      {activeTab === "shop" && (
        <ShopTab
          categories={categories}
          products={products}
          cart={cart}
          user={user}
          selectedProduct={selectedProduct}
          onSelectProduct={setSelectedProduct}
          onUpdateCart={handleUpdateCart}
          onToggleFavorite={handleToggleFavorite}
          onOrderCreated={async () => {
            await loadAllData();
          }}
        />
      )}

      {activeTab === "content" && (
        <ContentTab
          articles={articles}
          devCalendar={devCalendar}
          selectedArticle={selectedArticle}
          onSelectArticle={setSelectedArticle}
          onAddToCart={handleQuickAddToCart}
          onOpenProduct={(p) => {
            setSelectedProduct(p);
            setActiveTab("shop");
          }}
        />
      )}

      {activeTab === "ai" && (
        <AiTab
          chatMessages={aiChat}
          aiTools={aiTools}
          aiNews={aiNews}
          onChatUpdated={setAiChat}
        />
      )}

      {activeTab === "profile" && (
        <ProfileTab
          user={user}
          segments={segments}
          orders={orders}
          budget={budget}
          onChangeSegment={() => setShowOnboarding(true)}
          onUserUpdated={setUser}
          onBudgetUpdated={async () => {
            const bdg = await apiRequest<BudgetSummary>("/api/ai/budget");
            setBudget(bdg);
          }}
          onOpenAdmin={() => setAdminOpen(true)}
          onLogout={handleLogout}
          onNavigateHome={() => setActiveTab("home")}
        />
      )}

      <BottomNav activeTab={activeTab} cartCount={cart.items_count} onChange={setActiveTab} />

      {showOnboarding && segments.length > 0 && (
        <OnboardingModal
          segments={segments}
          currentSegment={user?.segment}
          onSelect={handleSelectSegment}
          onClose={user?.segment ? () => setShowOnboarding(false) : undefined}
        />
      )}

      {adminOpen && isAdminSession && (
        <AdminPanel
          categories={categories}
          onClose={() => setAdminOpen(false)}
          onLogout={handleLogout}
          onDataChanged={loadAllData}
        />
      )}
    </main>
  );
}
