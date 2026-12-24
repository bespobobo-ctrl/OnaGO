"use client";

import { useEffect, useState } from "react";

interface Flake {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  drift: string;
  isCrystal: boolean;
}

// Lightweight 8-flake mobile-optimized snowfall (zero GPU overload)
const FLAKES: Flake[] = [
  { id: 1, left: "8%", size: 6, duration: "13s", delay: "-1s", opacity: 0.6, drift: "16px", isCrystal: false },
  { id: 2, left: "21%", size: 11, duration: "17s", delay: "-6s", opacity: 0.45, drift: "-18px", isCrystal: true },
  { id: 3, left: "34%", size: 5, duration: "11.5s", delay: "-3s", opacity: 0.55, drift: "14px", isCrystal: false },
  { id: 4, left: "49%", size: 7, duration: "15s", delay: "-9s", opacity: 0.5, drift: "-14px", isCrystal: false },
  { id: 5, left: "63%", size: 11, duration: "18s", delay: "-4s", opacity: 0.42, drift: "16px", isCrystal: true },
  { id: 6, left: "75%", size: 5, duration: "12s", delay: "-7s", opacity: 0.58, drift: "-12px", isCrystal: false },
  { id: 7, left: "86%", size: 7, duration: "14.5s", delay: "-2s", opacity: 0.52, drift: "14px", isCrystal: false },
  { id: 8, left: "94%", size: 10, duration: "16.5s", delay: "-5s", opacity: 0.45, drift: "-16px", isCrystal: true },
];

export function WinterAtmosphere({ enabled }: { enabled: boolean }) {
  const [isLowPerf, setIsLowPerf] = useState(false);

  useEffect(() => {
    const low =
      document.documentElement.classList.contains("perf-low") ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setIsLowPerf(low);
  }, []);

  if (!enabled || isLowPerf) return null;

  return (
    <div
      aria-hidden="true"
      className="winter-layer pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <div className="winter-frost-top absolute inset-x-0 top-0 h-16" />
      {FLAKES.map((flake) => (
        <span
          key={flake.id}
          className={flake.isCrystal ? "winter-crystal" : "winter-dot"}
          style={
            {
              left: flake.left,
              width: `${flake.size}px`,
              height: `${flake.size}px`,
              opacity: flake.opacity,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              "--snow-drift": flake.drift,
            } as React.CSSProperties
          }
        >
          {flake.isCrystal ? "❄" : null}
        </span>
      ))}
    </div>
  );
}
