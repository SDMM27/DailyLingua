"use client";

import { useEffect, useRef, useState } from "react";

/** The system asks for less motion: counters then jump to the final value. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

/**
 * A number that counts to `target` when it changes (and from `from` on the first render, when given), with an ease-out
 * curve. Without `animate`, or with reduced motion, it is the target at once. Never used for a value that must be exact
 * for assistive technology: the caller keeps the real value in its aria-label.
 */
export function useCountUp(target: number, { animate, duration = 400, from, delay = 0 }: { animate: boolean; duration?: number; from?: number; delay?: number }): number {
  const [shown, setShown] = useState(animate ? (from ?? target) : target);
  const last = useRef(from ?? target);
  useEffect(() => {
    if (!animate || prefersReducedMotion() || last.current === target) {
      last.current = target;
      setShown(target);
      return;
    }
    const start = last.current;
    const t0 = performance.now() + delay;
    let frame = 0;
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - t0) / duration));
      const value = Math.round(start + (target - start) * (1 - (1 - progress) ** 3));
      last.current = value;
      setShown(value);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    setShown(start);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, animate, duration, delay]);
  return shown;
}
