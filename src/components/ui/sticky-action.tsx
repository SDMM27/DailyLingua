"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * Keeps an exercise's next-step button in view: it sticks to the bottom of the screen (above the
 * phone tab bar and the home indicator) while the exercise is taller than the screen, and sits in
 * place otherwise. The paper fade behind it hides the answers that scroll beneath.
 *
 * `reveal`: set (to a new value per answer) once the learner has answered, the page scrolls just
 * enough for the feedback above the button to show, instead of staying hidden behind it.
 */
export function StickyAction({ children, reveal }: { children: ReactNode; reveal?: string | number }) {
  const anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reveal === undefined) return;
    // Both may be missing (older webviews, jsdom): the button still works, only the scroll is skipped.
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    anchor.current?.scrollIntoView?.({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [reveal]);
  return (
    <>
      {/* The end of the feedback: kept clear of the button and the tab bar when revealed. */}
      <div ref={anchor} aria-hidden className="scroll-mb-[calc(9rem+env(safe-area-inset-bottom))] md:scroll-mb-24" />
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-1 mt-5 bg-gradient-to-t from-surface from-70% to-transparent px-1 pt-3 pb-1 md:bottom-4">
        {children}
      </div>
    </>
  );
}
