export interface TelegramWebApp {
  initData: string;
  initDataUnsafe: {
    user?: {
      id: number;
      first_name: string;
      last_name?: string;
      username?: string;
      language_code?: string;
      photo_url?: string;
    };
    start_param?: string;
  };
  version: string;
  platform: string;
  colorScheme: "light" | "dark";
  themeParams: Record<string, string | undefined>;
  isExpanded: boolean;
  viewportHeight: number;
  viewportStableHeight: number;
  ready: () => void;
  expand: () => void;
  close: () => void;
  setHeaderColor: (color: string) => void;
  setBackgroundColor: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  enableClosingConfirmation?: () => void;
  disableClosingConfirmation?: () => void;
  openLink: (url: string, options?: { try_instant_view?: boolean }) => void;
  openTelegramLink: (url: string) => void;
  requestContact?: (callback?: (sent: boolean) => void) => void;
  onEvent: (eventType: string, cb: (...args: unknown[]) => void) => void;
  offEvent: (eventType: string, cb: (...args: unknown[]) => void) => void;
  BackButton?: {
    isVisible: boolean;
    show: () => void;
    hide: () => void;
    onClick: (cb: () => void) => void;
    offClick: (cb: () => void) => void;
  };
  HapticFeedback?: {
    impactOccurred: (style: "light" | "medium" | "heavy" | "rigid" | "soft") => void;
    notificationOccurred: (type: "error" | "success" | "warning") => void;
    selectionChanged: () => void;
  };
  LocationManager?: {
    isInited: boolean;
    isLocationAvailable: boolean;
    isAccessGranted: boolean;
    init: (cb?: () => void) => void;
    getLocation: (cb: (data: { latitude: number; longitude: number } | null) => void) => void;
    openSettings: () => void;
  };
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

export function getTelegramWebApp(): TelegramWebApp | null {
  if (typeof window === "undefined") return null;
  return window.Telegram?.WebApp ?? null;
}

export function initTelegramMiniApp(): { isTelegram: boolean; performanceClass: string } {
  const tg = getTelegramWebApp();
  let performanceClass = "HIGH";

  if (typeof navigator !== "undefined") {
    const match = navigator.userAgent.match(/Telegram-Android\/[^)]*;\s*(LOW|AVERAGE|HIGH)\)/i);
    if (match?.[1]) {
      performanceClass = match[1].toUpperCase();
      if (performanceClass === "LOW") {
        document.documentElement.classList.add("perf-low");
      }
    }
  }

  if (!tg) return { isTelegram: false, performanceClass };

  const applyTheme = () => {
    const isDark = tg.colorScheme === "dark";
    document.documentElement.classList.toggle("tg-dark", isDark);
    try {
      tg.setHeaderColor(isDark ? "#171015" : "#fde9f0");
      tg.setBackgroundColor(isDark ? "#171015" : "#fde9f0");
      tg.setBottomBarColor?.(isDark ? "#21151d" : "#f9d5e3");
    } catch {
      // Older Bot API clients ignore unsupported color calls
    }
  };

  tg.ready();
  tg.expand();
  applyTheme();
  tg.onEvent("themeChanged", applyTheme);

  return { isTelegram: Boolean(tg.initData), performanceClass };
}

export function hapticImpact(style: "light" | "medium" | "heavy" = "light") {
  getTelegramWebApp()?.HapticFeedback?.impactOccurred(style);
}

export function hapticNotify(type: "success" | "error" | "warning") {
  getTelegramWebApp()?.HapticFeedback?.notificationOccurred(type);
}

export function hapticSelect() {
  getTelegramWebApp()?.HapticFeedback?.selectionChanged();
}

export function openExternalUrl(url: string) {
  const tg = getTelegramWebApp();
  if (tg && tg.initData) {
    tg.openLink(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

export interface TelegramContactResult {
  status: "sent" | "cancelled" | "unsupported";
  phoneNumber?: string;
}

export function normalizeUzPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("998")) return `+${digits}`;
  if (digits.length === 9) return `+998${digits}`;
  return `+${digits}`;
}

export function requestTelegramContact(): Promise<TelegramContactResult> {
  return new Promise((resolve) => {
    const tg = getTelegramWebApp();
    if (!tg || !tg.initData || typeof tg.requestContact !== "function") {
      resolve({ status: "unsupported" });
      return;
    }

    let settled = false;
    let capturedPhone: string | undefined;

    const finish = (result: TelegramContactResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      try {
        tg.offEvent("contactRequested", onContactEvent);
      } catch {
        // ignore
      }
      resolve(result);
    };

    const onContactEvent = (event?: unknown) => {
      const payload = event as
        | {
            status?: string;
            responseUnsafe?: { contact?: { phone_number?: string } };
          }
        | undefined;

      const phone = payload?.responseUnsafe?.contact?.phone_number;
      if (phone) {
        capturedPhone = normalizeUzPhone(phone);
      }

      if (payload?.status === "sent") {
        finish({ status: "sent", phoneNumber: capturedPhone });
      } else if (payload?.status === "cancelled") {
        finish({ status: "cancelled" });
      }
    };

    const timeoutId = setTimeout(() => {
      finish({ status: "cancelled" });
    }, 45000);

    try {
      tg.onEvent("contactRequested", onContactEvent);
      tg.requestContact((sent: boolean) => {
        if (sent) {
          // Give contactRequested event a short moment to deliver responseUnsafe.contact
          setTimeout(() => {
            finish({ status: "sent", phoneNumber: capturedPhone });
          }, 250);
        } else {
          finish({ status: "cancelled" });
        }
      });
    } catch {
      finish({ status: "unsupported" });
    }
  });
}
