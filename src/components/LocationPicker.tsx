"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, LocateFixed, Check, X, Loader2 } from "lucide-react";
import { getTelegramWebApp, hapticImpact, hapticNotify } from "@/lib/telegram";
import "leaflet/dist/leaflet.css";

interface Props {
  initialLat?: number;
  initialLng?: number;
  onConfirm: (result: { address: string; lat: number; lng: number }) => void;
  onClose: () => void;
}

// Default center: Tashkent, Uzbekistan
const DEFAULT_LAT = 41.2995;
const DEFAULT_LNG = 69.2401;

export function LocationPicker({
  initialLat = DEFAULT_LAT,
  initialLng = DEFAULT_LNG,
  onConfirm,
  onClose,
}: Props) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: initialLat,
    lng: initialLng,
  });
  const [address, setAddress] = useState<string>("Xaritani surib aniq nuqtani tanlang...");
  const [resolving, setResolving] = useState<boolean>(false);
  const [locating, setLocating] = useState<boolean>(false);
  const [dragging, setDragging] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string>("");

  const reverseGeocode = async (lat: number, lng: number) => {
    setResolving(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=uz`,
        { headers: { Accept: "application/json" } }
      );
      if (res.ok) {
        const data = await res.json();
        const addr = data?.address;
        const parts = [
          addr?.city || addr?.town || addr?.state,
          addr?.suburb || addr?.neighbourhood || addr?.city_district,
          addr?.road,
          addr?.house_number,
        ].filter(Boolean);
        const formatted =
          parts.length > 0
            ? parts.join(", ")
            : data?.display_name?.split(",").slice(0, 3).join(", ") ||
              `Joylashuv (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        setAddress(formatted);
      } else {
        setAddress(`Joylashuv (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      }
    } catch {
      setAddress(`Joylashuv (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
    } finally {
      setResolving(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    let debounceTimer: ReturnType<typeof setTimeout>;

    const setupMap = async () => {
      if (!mapContainerRef.current || mapInstanceRef.current) return;
      const L = (await import("leaflet")).default;
      if (!mounted || !mapContainerRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [initialLat, initialLng],
        zoom: 15,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      map.on("movestart", () => setDragging(true));
      map.on("moveend", () => {
        setDragging(false);
        const c = map.getCenter();
        setCoords({ lat: c.lat, lng: c.lng });
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          reverseGeocode(c.lat, c.lng);
        }, 350);
      });

      mapInstanceRef.current = map;
      reverseGeocode(initialLat, initialLng);
    };

    setupMap();

    return () => {
      mounted = false;
      clearTimeout(debounceTimer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [initialLat, initialLng]);

  const flyTo = (lat: number, lng: number) => {
    setCoords({ lat, lng });
    mapInstanceRef.current?.flyTo([lat, lng], 16, { duration: 0.7 });
    reverseGeocode(lat, lng);
  };

  const handleUseMyLocation = () => {
    hapticImpact("medium");
    setLocating(true);
    setGpsError("");

    const tg = getTelegramWebApp();
    // 1. Prefer native Telegram Bot API 8.0+ LocationManager when available
    if (tg?.LocationManager) {
      const requestTgLocation = () => {
        tg.LocationManager?.getLocation((loc) => {
          setLocating(false);
          if (loc) {
            hapticNotify("success");
            flyTo(loc.latitude, loc.longitude);
          } else {
            fallbackBrowserGeo();
          }
        });
      };
      if (tg.LocationManager.isInited) {
        requestTgLocation();
      } else {
        tg.LocationManager.init(requestTgLocation);
      }
      return;
    }

    fallbackBrowserGeo();
  };

  const fallbackBrowserGeo = () => {
    if (!navigator.geolocation) {
      setLocating(false);
      setGpsError("Qurilmada GPS qo‘llab-quvvatlanmaydi. Xaritani qo‘l bilan suring.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        hapticNotify("success");
        flyTo(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setLocating(false);
        setGpsError("GPS ruxsati berilmadi. Xaritani surib aniq nuqtani belgilang.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#171015]/75 backdrop-blur-md">
      <div className="w-full max-w-md rounded-t-[34px] glass-strong p-4 space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold">Yetkazish nuqtasini tanlang</h3>
            <p className="text-[11px] text-[var(--app-muted)]">
              Xaritani suring yoki GPS tugmasini bosing
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full soft-surface"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Draggable Map with Fixed Center Pin (Yandex Go / Uzum style) */}
        <div className="relative h-72 w-full overflow-hidden rounded-[26px] border border-[var(--app-border-subtle)]">
          <div ref={mapContainerRef} className="h-full w-full z-0" />

          {/* Fixed Center Animated Delivery Pin */}
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
            <div className="relative -mt-8 flex flex-col items-center">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-full bg-[var(--app-primary)] text-white shadow-xl ring-4 ring-white transition-transform duration-150 ${
                  dragging ? "-translate-y-2 scale-110" : "translate-y-0 scale-100"
                }`}
              >
                <MapPin className="w-5 h-5" />
              </div>
              <div
                className={`mt-1 h-2 w-2 rounded-full bg-[#1f161a]/50 transition-all ${
                  dragging ? "scale-75 opacity-40" : "scale-100 opacity-80"
                }`}
              />
            </div>
          </div>

          {/* Floating "My GPS Location" Button */}
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-[#1f161a] px-3.5 py-2 text-xs font-extrabold text-white shadow-xl active:scale-95 transition"
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5 text-[#f07ea5]" />
            )}
            Mening joylashuvim
          </button>
        </div>

        {gpsError && (
          <div className="rounded-xl bg-amber-500/15 px-3 py-2 text-[11px] font-semibold text-[var(--app-amber)]">
            {gpsError}
          </div>
        )}

        {/* Selected Address Preview */}
        <div className="rounded-2xl soft-surface p-3 space-y-1">
          <div className="flex items-center justify-between text-[10px] font-bold text-[var(--app-muted)]">
            <span>ANIQLANGAN MANZIL</span>
            <span>
              {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
            </span>
          </div>
          <div className="text-xs font-extrabold leading-snug">
            {resolving ? "Manzil aniqlanmoqda..." : address}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            hapticNotify("success");
            onConfirm({
              address: `${address} (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)})`,
              lat: coords.lat,
              lng: coords.lng,
            });
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--app-primary)] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-rose-500/30 active:scale-[0.98] transition"
        >
          <Check className="w-4 h-4" /> Shu nuqtani tasdiqlash
        </button>
      </div>
    </div>
  );
}
