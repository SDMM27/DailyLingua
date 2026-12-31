import type { ReactNode, Ref } from "react";
import Link from "next/link";
import { CloseIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import type { Language } from "@/lib/schemas/common";

/** The path of a language: where a quest starts from and comes back to. `arrived`: Leo walks to his new place. */
export function pathHref(language: Language, arrived = false): `/?${string}` {
  return `/?langue=${language}${arrived ? "&avance=1" : ""}`;
}

/** The full screen of a quest: a way out and the progress above, one thing in the middle, its button always in sight below. */
export function QuestFrame({
  language,
  progress,
  footer,
  bodyRef,
  children,
}: {
  language: Language;
  /** Position among the steps; absent before the quest is written. */
  progress?: { value: number; total: number };
  footer?: ReactNode;
  bodyRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div className="voyage fixed inset-0 z-40 flex h-dvh flex-col bg-paper pt-[env(safe-area-inset-top)]" style={accentVars(language)}>
      <header className="mx-auto flex w-full max-w-xl shrink-0 items-center gap-3 px-2 pt-2 pr-4">
        <Link href={pathHref(language)} aria-label="Quitter la quête" className="grid size-11 shrink-0 place-items-center">
          <CloseIcon width={22} height={22} />
        </Link>
        {progress && (
          <div role="progressbar" aria-label="Avancement de la quête" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.value} className="flex flex-1 gap-1.5">
            {Array.from({ length: progress.total }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= progress.value ? "bg-[var(--accent)]" : "bg-line"}`} />
            ))}
          </div>
        )}
      </header>
      <div ref={bodyRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none">
        <div className="mx-auto flex min-h-full max-w-xl flex-col px-5 pt-5 pb-3">{children}</div>
      </div>
      {footer && <footer className="mx-auto w-full max-w-xl shrink-0 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</footer>}
    </div>
  );
}
