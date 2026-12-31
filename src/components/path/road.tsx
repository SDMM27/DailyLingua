"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

const neverChanges = () => () => {};

/**
 * The street, scrolled in its own frame between the page's header and the tabs: it opens on today, with the days done
 * above and the coming ones below. Mount it again (`key`) to come back to today.
 */
export function Road({ header, past, today, ahead }: { header: ReactNode; past: ReactNode; today: ReactNode; ahead: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const here = useRef<HTMLDivElement>(null);
  const [away, setAway] = useState(false);
  // The past is added above today after hydration, together with the scroll that hides the change.
  const hydrated = useSyncExternalStore(neverChanges, () => true, () => false);

  useLayoutEffect(() => {
    if (hydrated && scroller.current && here.current) scroller.current.scrollTop = here.current.offsetTop;
  }, [hydrated]);

  function handleScroll() {
    if (!scroller.current || !here.current) return;
    setAway(Math.abs(scroller.current.scrollTop - here.current.offsetTop) > scroller.current.clientHeight * 0.6);
  }

  function backToToday() {
    const smooth = window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
    scroller.current?.scrollTo({ top: here.current?.offsetTop ?? 0, behavior: smooth ? "smooth" : "auto" });
  }

  return (
    <div className="fixed inset-x-0 top-0 bottom-[calc(3.8rem+env(safe-area-inset-bottom))] flex flex-col bg-paper pt-[env(safe-area-inset-top)] md:top-[57px] md:bottom-0">
      {header}
      <div ref={scroller} onScroll={handleScroll} className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        {hydrated && past}
        <div ref={here} className="flex h-full flex-col">
          {today}
        </div>
        {ahead}
      </div>
      {away && (
        <button
          type="button"
          onClick={backToToday}
          className="absolute bottom-4 left-1/2 min-h-11 -translate-x-1/2 rounded-full bg-ink px-5 text-sm font-bold whitespace-nowrap text-paper shadow-lg"
        >
          Revenir à aujourd’hui
        </button>
      )}
    </div>
  );
}
