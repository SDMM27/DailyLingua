import Link from "next/link";
import { languageStyle } from "@/components/ui/language-style";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";

export interface ProgressTab {
  id: "parcours" | "activite" | "recompenses";
  label: string;
}

export const PROGRESS_TABS: ProgressTab[] = [
  { id: "parcours", label: "Parcours" },
  { id: "activite", label: "Activité" },
  { id: "recompenses", label: "Récompenses" },
];

export function progressHref(tab: ProgressTab["id"], language: Language): `/progres?${string}` {
  return `/progres?onglet=${tab}&langue=${language}`;
}

/** One pill per studied language; hidden when there is only one. */
export function LanguagePills({
  languages,
  active,
  tab,
}: {
  languages: { language: Language; level: string }[];
  active: Language;
  tab: ProgressTab["id"];
}) {
  if (languages.length < 2) return null;
  return (
    <nav aria-label="Langue" className="mb-7 flex flex-wrap gap-2">
      {languages.map(({ language, level }) => {
        const style = languageStyle(language);
        const on = language === active;
        return (
          <Link
            key={language}
            href={progressHref(tab, language)}
            scroll={false}
            replace
            aria-current={on ? "true" : undefined}
            className={`flex min-h-11 items-center gap-2.5 rounded-full border py-1 pr-4 pl-2 text-[15px] ${
              on ? `border-2 ${style.border} ${style.softBg}` : "border-line bg-surface"
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-[30px] place-items-center rounded-[10px] text-xs font-semibold uppercase ${style.softBg} ${style.text}`}
            >
              {language}
            </span>
            {languageInfo(language).nameFr} {level}
          </Link>
        );
      })}
    </nav>
  );
}

export function ProgressTabs({ active, language }: { active: ProgressTab["id"]; language: Language }) {
  const style = languageStyle(language);
  return (
    <div role="tablist" aria-label="Sections" className="mb-6 flex gap-1 border-b border-line">
      {PROGRESS_TABS.map((t) => {
        const on = t.id === active;
        return (
          <Link
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            aria-selected={on}
            aria-controls="progress-panel"
            href={progressHref(t.id, language)}
            scroll={false}
            replace
            className={`-mb-px flex min-h-12 flex-1 items-center justify-center border-b-[3px] px-3 text-[15px] font-medium sm:flex-none sm:px-4 ${
              on ? `text-ink ${style.border}` : "border-transparent text-ink-soft"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
