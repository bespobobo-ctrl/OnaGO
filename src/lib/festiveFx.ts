import confetti from "canvas-confetti";

export function fireWinterCelebration() {
  if (typeof window === "undefined") return;
  if (document.documentElement.classList.contains("perf-low")) return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const colors = ["#ffffff", "#fde68a", "#f9a8d4", "#f07ea5", "#e0f2fe"];

  confetti({
    particleCount: 42,
    spread: 68,
    startVelocity: 32,
    gravity: 0.85,
    scalar: 0.9,
    ticks: 130,
    origin: { y: 0.62 },
    colors,
  });

  setTimeout(() => {
    confetti({
      particleCount: 24,
      angle: 60,
      spread: 52,
      startVelocity: 28,
      origin: { x: 0.05, y: 0.68 },
      colors,
    });
    confetti({
      particleCount: 24,
      angle: 120,
      spread: 52,
      startVelocity: 28,
      origin: { x: 0.95, y: 0.68 },
      colors,
    });
  }, 160);
}
