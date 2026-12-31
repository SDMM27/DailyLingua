"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";

/**
 * A small screen that comes up from the bottom, for one thing at a time. A native modal: it keeps
 * the focus inside, closes with Escape and gives the focus back. `keepOnBackdrop`: a touch outside
 * does not close it (a form with something typed in).
 */
export function BottomSheet({
  title,
  lang,
  onClose,
  keepOnBackdrop = false,
  children,
}: {
  title: string;
  /** Language of the title, when it is not French. */
  lang?: string;
  onClose: () => void;
  keepOnBackdrop?: boolean;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  // Before the element leaves the page: a dialog removed while open does not give the focus back.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  // On the title, not on the first field: no keyboard jumping up on a phone.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [title]);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={id}
      onCancel={(event) => {
        // A <select> or a file picker closing also bubbles a « cancel ».
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        onClose();
      }}
      onClose={(event) => {
        // Closed by the browser itself (a second « back » on Android): the page decides, not it.
        const element = event.currentTarget;
        if (event.target !== element || element.open) return;
        element.showModal();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !keepOnBackdrop) onClose();
      }}
      className="voyage-sheet mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[26px] bg-paper text-ink backdrop:bg-black/50 sm:my-auto sm:rounded-[26px]"
    >
      <div className="space-y-5 px-5 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="-mr-2 flex items-center justify-between gap-3">
          <h2 ref={heading} id={id} lang={lang} tabIndex={-1} className="min-w-0 font-serif text-[21px] leading-tight font-semibold break-words focus:outline-none">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="grid size-11 shrink-0 place-items-center">
            <CloseIcon width={22} height={22} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
