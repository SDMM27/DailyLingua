"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";

const ICON_BUTTON = "inline-flex size-11 items-center justify-center rounded-xl border border-line bg-surface text-ink";

/** The search toggle (a 44 px button) and, when open, a GET form: the query lives in the URL (`?q=`). */
export function WordsSearch({ query, list }: { query: string; list: string }) {
  const t = useTranslations("words");
  const [open, setOpen] = useState(query !== "");
  const formId = useId();
  return (
    <>
      <button type="button" aria-label={t("search")} aria-expanded={open} aria-controls={formId} onClick={() => setOpen((value) => !value)} className={ICON_BUTTON}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4" />
        </svg>
      </button>
      <form id={formId} role="search" action="/library/words" hidden={!open} className="order-last flex w-full gap-2">
        {list !== "all" && <input type="hidden" name="list" value={list} />}
        <input
          type="search"
          name="q"
          defaultValue={query}
          aria-label={t("searchLabel")}
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-muted bg-surface px-4 text-base text-ink"
        />
        <button type="submit" className="min-h-11 rounded-xl border border-muted px-4 text-base font-semibold text-ink">{t("searchSubmit")}</button>
      </form>
    </>
  );
}
