import type { ReactNode, Ref } from "react";
import Link from "next/link";
import { ArrowLeftIcon, CloseIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import type { Language } from "@/lib/schemas/common";

/** The path of a language: where a quest starts from and comes back to. `arrived`: Leo walks to his new place. */
export function pathHref(language: Language, arrived = false): `/?${string}` {
  return `/?langue=${language}${arrived ? "&avance=1" : ""}`;
}

/** The full screen of a quest: the way back, the progress and the way out above, one thing in the middle, its button always in sight below. */
export function QuestFrame({
  language,
  progress,
  onBack,
  footer,
  bodyRef,
  children,
}: {
  language: Language;
  /** Position among the steps; absent before the quest is written. */
  progress?: { value: number; total: number };
  /** Back to the previous step; absent on the first one. */
  onBack?: () => void;
  footer?: ReactNode;
  bodyRef?: Ref<HTMLDivElement>;
  children: ReactNode;
}) {
  return (
    <div className="voyage fixed inset-0 z-40 flex h-dvh flex-col bg-paper pt-[env(safe-area-inset-top)]" style={accentVars(language)}>
      <header className="mx-auto flex w-full max-w-xl shrink-0 items-center gap-2 px-2 pt-2">
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Étape précédente" className="grid size-11 shrink-0 place-items-center">
            <ArrowLeftIcon width={22} height={22} />
          </button>
        ) : (
          <span className="size-11 shrink-0" />
        )}
        {progress ? (
          <div role="progressbar" aria-label="Avancement de la quête" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.value} className="flex flex-1 gap-1.5">
            {Array.from({ length: progress.total }, (_, i) => (
              <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= progress.value ? "bg-[var(--accent)]" : "bg-line"}`} />
            ))}
          </div>
        ) : (
          <span className="flex-1" />
        )}
        <Link href={pathHref(language)} aria-label="Quitter la quête" className="grid size-11 shrink-0 place-items-center">
          <CloseIcon width={22} height={22} />
        </Link>
      </header>
      <div ref={bodyRef} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none">
        <div className="mx-auto flex min-h-full max-w-xl flex-col px-5 pt-5 pb-3">{children}</div>
      </div>
      {footer && <footer className="mx-auto w-full max-w-xl shrink-0 px-5 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">{footer}</footer>}
    </div>
  );
}
