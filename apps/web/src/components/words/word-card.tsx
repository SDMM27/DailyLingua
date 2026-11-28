"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";

export type WordCardState = "new" | "learning" | "review" | "relearning" | "suspended" | "known";

const DOT: Record<"new" | "learning" | "known" | "suspended", string> = {
  new: "bg-word-new-line",
  learning: "bg-lang",
  known: "bg-success",
  suspended: "bg-muted",
};

function statusOf(state: WordCardState): keyof typeof DOT {
  if (state === "known" || state === "suspended" || state === "new") return state;
  return "learning";
}

/**
 * One word. The whole face is a button that reveals the translation and the example; "Modifier" is a separate
 * button below it. The status dot is always paired with its label for a screen reader. A word of a paused list is
 * dimmed and says so.
 */
export function WordCard({ id, term, translation, example, state, language, paused, editHref }: {
  id: string;
  term: string;
  translation: string | null;
  example: string | null;
  state: WordCardState;
  language: string;
  paused: boolean;
  editHref: string;
}) {
  const t = useTranslations("words");
  const [open, setOpen] = useState(false);
  const status = statusOf(state);
  const panel = `word-${id}`;
  return (
    <li className={`flex flex-col rounded-card border border-line bg-surface ${paused ? "opacity-60" : ""}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 flex-1 flex-col items-start gap-1 p-4 text-start"
      >
        <span className="flex w-full items-center gap-2">
          <span role="img" aria-label={t(`state.${status}`)} className={`size-2.5 shrink-0 rounded-full ${DOT[status]}`} />
          <span className="sd-display min-w-0 break-words text-xl" lang={language} dir="auto">{term}</span>
        </span>
        <span id={panel} hidden={!open} className="space-y-1">
          <span className="block text-ink">{translation}</span>
          {example && <span className="block text-sm text-muted" lang={language} dir="auto">{example}</span>}
        </span>
      </button>
      {paused && <p className="meta px-4 pb-2">{t("pausedWord")}</p>}
      <Link
        href={editHref}
        aria-label={t("editLabel", { term })}
        className="flex min-h-11 items-center border-t border-line px-4 text-sm font-semibold text-accent-strong"
      >
        {t("edit")}
      </Link>
    </li>
  );
}
