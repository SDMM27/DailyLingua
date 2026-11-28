import { formatLongDate, weekdayInitial } from "@dailylingua/core";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";

const ARROW = "inline-flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-ink";

function Arrow({ href, label, direction }: { href: string | null; label: string; direction: "previous" | "next" }) {
  const icon = (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={direction === "previous" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"} />
    </svg>
  );
  if (!href) return <span aria-hidden="true" className={`${ARROW} opacity-40`}>{icon}</span>;
  return <Link href={href} aria-label={label} className={ARROW}>{icon}</Link>;
}

/**
 * The seven days of a week, one link each (the selected one carries `aria-current="date"`), with the arrows to the
 * previous and next week (44 px). A day with activity has a dot, and the label of each day says it too ("samedi 28,
 * activité"), so colour is never the only signal. The next week is unavailable once it would start after today.
 */
export function WeekStrip({ days, selected, today, active, hrefFor, previousHref, nextHref }: {
  days: readonly string[];
  selected: string;
  today: string;
  active: ReadonlySet<string>;
  hrefFor: (day: string) => string;
  previousHref: string;
  nextHref: string | null;
}) {
  const t = useTranslations("history");
  const locale = useLocale();
  const first = days[0] ?? selected;
  const last = days[days.length - 1] ?? selected;
  return (
    <nav aria-label={t("weekLabel", { first: formatLongDate(first, locale), last: formatLongDate(last, locale) })} className="flex items-center gap-2">
      <Arrow href={previousHref} label={t("previousWeek")} direction="previous" />
      <ul className="grid min-w-0 flex-1 grid-cols-7 gap-1">
        {days.map((day) => {
          const isActive = active.has(day);
          const future = day > today;
          const date = new Intl.DateTimeFormat(locale, { timeZone: "UTC", weekday: "long", day: "numeric" }).format(new Date(`${day}T00:00:00Z`));
          const name = t(isActive ? "dayActive" : "dayEmpty", { date });
          const body = (
            <>
              <span className="text-xs uppercase text-muted" aria-hidden="true">{weekdayInitial(day, locale)}</span>
              <span className="text-base font-semibold" aria-hidden="true">{Number(day.slice(8))}</span>
              <span aria-hidden="true" className={`size-1.5 rounded-full ${isActive ? "bg-accent" : "bg-transparent"}`} />
            </>
          );
          const base = "flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border";
          return (
            <li key={day}>
              {future ? (
                <span aria-label={name} className={`${base} border-transparent opacity-40`}>{body}</span>
              ) : (
                <Link
                  href={hrefFor(day)}
                  aria-label={name}
                  aria-current={day === selected ? "date" : undefined}
                  className={`${base} ${day === selected ? "border-accent bg-accent-soft text-accent-strong" : "border-line bg-surface"}`}
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <Arrow href={nextHref} label={t("nextWeek")} direction="next" />
    </nav>
  );
}
