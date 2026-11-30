"use client";

import { useEffect, useRef, type ReactNode } from "react";

const FOCUSABLE = "a[href], summary, button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex='-1'])";

/**
 * A modal sheet: rises from the bottom on a phone, a centred panel from 1024 px. `role="dialog"` with `aria-modal`;
 * focus goes to the title (`[data-sheet-title]`) on open, Tab stays inside, Escape and the scrim call `onClose`, and
 * focus goes back to where it was.
 */
export function Sheet({ labelledBy, onClose, children }: { labelledBy: string; onClose(): void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.querySelector<HTMLElement>("[data-sheet-title]")?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      close.current();
      return;
    }
    if (event.key !== "Tab" || !panel.current) return;
    // Skip what is hidden, such as the content of a closed <details>: it cannot take the focus.
    const focusable = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (element) => element.checkVisibility?.() ?? element.getClientRects().length > 0,
    );
    const first = focusable[0];
    const last = focusable.at(-1);
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current || active?.hasAttribute("data-sheet-title"))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <>
      <div aria-hidden="true" className="fixed inset-0 z-40 bg-scrim" onClick={() => close.current()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onKeyDown={onKeyDown}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-dvh w-full max-w-md overflow-y-auto rounded-t-sheet border-t border-line bg-surface px-5 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl motion-safe:animate-[sheet-in_var(--motion-base)_var(--ease-out)] motion-reduce:animate-[sheet-fade_100ms_linear] lg:inset-y-0 lg:my-auto lg:h-fit lg:max-w-lg lg:rounded-sheet lg:border lg:p-6"
      >
        {children}
      </div>
    </>
  );
}
