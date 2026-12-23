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

const FLAKES: Flake[] = [
  { id: 1, left: "5%", size: 7, duration: "11s", delay: "-1s", opacity: 0.72, drift: "18px", isCrystal: false },
  { id: 2, left: "12%", size: 12, duration: "15s", delay: "-6s", opacity: 0.55, drift: "-20px", isCrystal: true },
  { id: 3, left: "19%", size: 5, duration: "9.5s", delay: "-3s", opacity: 0.65, drift: "14px", isCrystal: false },
  { id: 4, left: "26%", size: 9, duration: "13s", delay: "-8s", opacity: 0.6, drift: "-15px", isCrystal: false },
  { id: 5, left: "33%", size: 13, duration: "16.5s", delay: "-2s", opacity: 0.5, drift: "22px", isCrystal: true },
  { id: 6, left: "41%", size: 6, duration: "10.5s", delay: "-5s", opacity: 0.7, drift: "-12px", isCrystal: false },
  { id: 7, left: "48%", size: 8, duration: "14s", delay: "-10s", opacity: 0.58, drift: "16px", isCrystal: false },
  { id: 8, left: "55%", size: 11, duration: "15.5s", delay: "-4s", opacity: 0.52, drift: "-18px", isCrystal: true },
  { id: 9, left: "62%", size: 5, duration: "9s", delay: "-7s", opacity: 0.68, drift: "12px", isCrystal: false },
  { id: 10, left: "69%", size: 9, duration: "12.5s", delay: "-1.5s", opacity: 0.62, drift: "-16px", isCrystal: false },
  { id: 11, left: "76%", size: 13, duration: "17s", delay: "-9s", opacity: 0.48, drift: "20px", isCrystal: true },
  { id: 12, left: "83%", size: 6, duration: "10s", delay: "-3.5s", opacity: 0.72, drift: "-14px", isCrystal: false },
  { id: 13, left: "90%", size: 8, duration: "13.5s", delay: "-11s", opacity: 0.6, drift: "15px", isCrystal: false },
  { id: 14, left: "95%", size: 11, duration: "16s", delay: "-5.5s", opacity: 0.52, drift: "-18px", isCrystal: true },
  { id: 15, left: "22%", size: 4, duration: "8.5s", delay: "-4.5s", opacity: 0.55, drift: "10px", isCrystal: false },
  { id: 16, left: "51%", size: 4, duration: "9.2s", delay: "-2.2s", opacity: 0.5, drift: "-10px", isCrystal: false },
  { id: 17, left: "73%", size: 5, duration: "11.2s", delay: "-6.8s", opacity: 0.58, drift: "12px", isCrystal: false },
  { id: 18, left: "37%", size: 6, duration: "12s", delay: "-8.5s", opacity: 0.62, drift: "-14px", isCrystal: false },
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
