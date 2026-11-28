import { useTranslations } from "next-intl";
import Link from "next/link";
import { grammarHref } from "@/lib/grammar/sheets";

export interface LevelOption {
  level: string;
  available: boolean;
}

/** The levels of the course, as buttons: the current one is marked, one with no sheet is disabled and says « indisponible ». */
export function LevelPicker({ levels, current }: { levels: readonly LevelOption[]; current: string }) {
  const t = useTranslations("grammar");
  const base = "inline-flex min-h-11 min-w-14 flex-col items-center justify-center rounded-xl border px-4 text-sm font-semibold";
  return (
    <nav aria-label={t("levelsLabel")}>
      <ul className="flex flex-wrap gap-2">
        {levels.map(({ level, available }) => (
          <li key={level}>
            {available ? (
              <Link
                href={grammarHref(level)}
                aria-current={level === current ? "page" : undefined}
                className={`${base} ${level === current ? "border-lang bg-lang-soft text-ink" : "border-line text-muted"}`}
              >
                {level}
              </Link>
            ) : (
              <button type="button" disabled className={`${base} cursor-not-allowed border-dashed border-line text-muted opacity-60`}>
                {level}
                <span className="text-xs font-normal">{t("levelUnavailable")}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
