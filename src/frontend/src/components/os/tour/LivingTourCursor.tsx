import { useEffect, useState } from "react";

/**
 * The guide's pointer on the Living surface: a small cursor that glides to the
 * step's real target and pulses once as if pressing it. It is decorative,
 * never intercepts input, and is not shown when the step has no target on
 * screen. Under reduced motion it appears in place without gliding or pulsing.
 */

interface Point {
  x: number;
  y: number;
}

function centreOf(target: HTMLElement): Point | null {
  if (!target.isConnected) return null;
  const rect = target.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

export default function LivingTourCursor({
  target,
  reducedMotion,
  clickKey,
}: {
  target: HTMLElement | null;
  reducedMotion: boolean;
  /** Changes on each step so the cursor re-targets and presses again. */
  clickKey: number;
}) {
  const [point, setPoint] = useState<Point | null>(null);
  const [clicking, setClicking] = useState(false);

  useEffect(() => {
    if (!target) {
      setPoint(null);
      return;
    }
    const update = () => setPoint(centreOf(target));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [target]);

  useEffect(() => {
    setClicking(false);
    if (reducedMotion || clickKey < 0) return;
    const arrive = window.setTimeout(() => setClicking(true), 620);
    const settle = window.setTimeout(() => setClicking(false), 1000);
    return () => {
      window.clearTimeout(arrive);
      window.clearTimeout(settle);
    };
  }, [clickKey, reducedMotion]);

  if (!point) return null;

  return (
    <svg
      aria-hidden="true"
      data-ocid="os.tour.cursor"
      viewBox="0 0 24 24"
      className={`living-tour-cursor ${clicking ? "living-tour-cursor-click" : ""}`}
      style={{
        left: 0,
        top: 0,
        transform: `translate(${point.x - 4}px, ${point.y - 2}px)`,
      }}
    >
      <path
        d="M4 2 L4 20 L9 15 L12.5 22 L15.5 20.5 L12 13.5 L19 13 Z"
        fill="currentColor"
        stroke="oklch(var(--living-surface))"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
