import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { languageStyle } from "@/lib/units/language-style";

/** A station on the vertical line: today large and filled, the milestone with its bar, the one after it faded. */
function Station({ current = false, faded = false, children }: { current?: boolean; faded?: boolean; children: React.ReactNode }) {
  return (
    <li aria-current={current ? "step" : undefined} className={`relative pb-7 last:pb-0 ${faded ? "opacity-55" : ""}`}>
      <i
        aria-hidden="true"
        className={`absolute -start-[34px] top-[3px] grid size-6 place-items-center rounded-full border-2 ${current ? "border-lang bg-lang" : "border-border-strong bg-bg"}`}
      >
        {current && <span className="size-2.5 rounded-full bg-bg" />}
      </i>
      {children}
    </li>
  );
}

/**
 * The Progress page of a learner who has just started (fewer than three study days, nothing measured yet): the day
 * number, one line of encouragement, a small path with a first milestone taken from the real badge thresholds, and the
 * placement test as one quiet line. No row of empty days, no table of zeros.
 */
export async function FirstDays({ language, languageName, day, words, nextWords, placement }: {
  language: string;
  languageName: string;
  /** 1 on the first day. */
  day: number;
  /** The first words milestone and where the learner stands; null when the badges are off. */
  words: { current: number; target: number } | null;
  /** The words milestone after it. */
  nextWords: number | null;
  /** The placement test is still to do. */
  placement: boolean;
}) {
  const t = await getTranslations("progress.first");
  const ratio = words && words.target > 0 ? Math.min(1, words.current / words.target) : 0;
  return (
    <div style={languageStyle(language)}>
      <h1 className="font-display text-[38px] leading-[1.05] tracking-tight">{t("day", { count: day })}</h1>
      <p className="mt-2 max-w-[30ch] text-base text-muted">{t(day === 1 ? "leadFirst" : "leadNext")}</p>
      <ol aria-label={t("path")} className="relative mt-9 ms-3.5 ps-[34px] before:absolute before:start-[11px] before:top-3.5 before:bottom-5 before:w-0.5 before:bg-[repeating-linear-gradient(var(--sd-line)_0_5px,transparent_5px_10px)] before:content-['']">
        <Station current>
          <h2 className="mt-1 mb-1.5 font-display text-[26px] leading-[1.1]">{t("today")}</h2>
          <p className="text-[15px] text-muted">{t("todaySub", { language: languageName })}</p>
          {day === 1 && <span className="mt-2 inline-block rounded-full bg-lang-soft px-2.5 py-[3px] font-mono text-xs font-medium tracking-[0.06em] text-lang uppercase">{t("badge")}</span>}
        </Station>
        {words && (
          <Station>
            <span className="meta block">{t("milestone")}</span>
            <h2 className="mt-1 mb-1.5 font-display text-[26px] leading-[1.1]">{t("milestoneTitle", { target: words.target })}</h2>
            <p className="text-[15px] text-muted">{t("milestoneProgress", { current: words.current, target: words.target })}</p>
            <div
              role="progressbar" aria-label={t("milestoneTitle", { target: words.target })} aria-valuemin={0} aria-valuemax={words.target} aria-valuenow={Math.min(words.current, words.target)}
              className="mt-3 h-1.5 overflow-hidden rounded-[3px] bg-line"
            >
              <div className="h-full rounded-[3px] bg-accent" style={{ width: `${ratio * 100}%` }} />
            </div>
          </Station>
        )}
        {words && nextWords !== null && (
          <Station faded><h2 className="font-display text-xl leading-tight">{t("next", { target: nextWords })}</h2></Station>
        )}
      </ol>
      {placement && (
        <p className="mt-8 text-center text-sm text-muted">
          {t("placement", { language: languageName })}{" "}
          <Link href={`/placement/${language}`} className="inline-flex min-h-11 items-center text-accent-strong underline underline-offset-4">{t("placementLink")}</Link>
        </p>
      )}
    </div>
  );
}
