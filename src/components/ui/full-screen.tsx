"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { ProgressBar } from "@/components/ui/primitives";
import { accentVars } from "@/components/ui/language-style";
import type { Language } from "@/lib/schemas/common";

/** Above this, the segments of the bar would be too thin to be seen. */
const MAX_SEGMENTS = 20;

/** A review over the whole screen: the way out and the progress above, one thing at a time below. */
export function FullScreen({
  label,
  language,
  position,
  total,
  action,
  onClose,
  children,
}: {
  label: string;
  language: Language;
  /** Things already done, out of `total`. */
  position: number;
  total: number;
  /** At the right of the bar. */
  action?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    // Not on the cross, where the browser puts it.
    element?.focus({ preventScroll: true });
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={label}
      onCancel={(event) => {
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
      className="voyage m-0 h-dvh max-h-none w-full max-w-none bg-paper text-ink focus:outline-none"
      style={accentVars(language)}
    >
      <div className="mx-auto flex min-h-full max-w-xl flex-col pt-[env(safe-area-inset-top)] pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <header className="flex shrink-0 items-center gap-2 px-2 pt-2">
          <button type="button" onClick={onClose} aria-label="Quitter la révision" className="grid size-11 shrink-0 place-items-center">
            <CloseIcon width={22} height={22} />
          </button>
          {total > MAX_SEGMENTS ? (
            <ProgressBar value={position / total} label="Progression des révisions" className="flex-1" barClassName="bg-[var(--accent)]" />
          ) : (
            <div role="progressbar" aria-label="Progression des révisions" aria-valuemin={0} aria-valuemax={total} aria-valuenow={position} className="flex flex-1 gap-1.5">
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i < position ? "bg-[var(--accent)]" : "bg-line"}`} />
              ))}
            </div>
          )}
          {action ?? <span className="size-11 shrink-0" />}
        </header>
        <div className="flex flex-1 flex-col px-5 pt-4">{children}</div>
      </div>
    </dialog>
  );
}

/** « Bien », « Facile »…: four large buttons, each with the date it leads to. */
export function GradeButtons<T extends string>({ grades, onGrade }: { grades: { grade: T; label: string; due: string }[]; onGrade: (grade: T) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {grades.map(({ grade, label, due }) => (
        <button
          key={grade}
          type="button"
          onClick={() => onGrade(grade)}
          className="min-h-15 rounded-[18px] border-2 border-line bg-surface px-2 py-2 text-center font-bold transition-colors hover:bg-surface-sunk"
        >
          {label}
          <span className="block text-[13px] font-normal text-ink-soft">{due}</span>
        </button>
      ))}
    </div>
  );
}
