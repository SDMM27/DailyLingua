import { languageStyle } from "@/components/ui/language-style";
import { Eyebrow } from "@/components/ui/primitives";
import { formatMinutes, type WeekDay } from "@/lib/domain/progress";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";

const WEEKDAY_LETTERS = ["L", "M", "M", "J", "V", "S", "D"];
const WEEKDAY_NAMES = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

/** This week's practice for one language: the total and one bar per day, Monday first. */
export function WeekSummary({
  language,
  week,
  minutes,
  activeDays,
}: {
  language: Language;
  week: WeekDay[];
  minutes: number;
  activeDays: number;
}) {
  const style = languageStyle(language);
  const max = Math.max(...week.map((d) => d.minutes), 1);
  const label = week.map((d, i) => `${WEEKDAY_NAMES[i]} : ${d.minutes} min`).join(", ");
  return (
    <section aria-label="Cette semaine">
      <Eyebrow>Cette semaine · {languageInfo(language).nameFr}</Eyebrow>
      <p className={`mt-2 font-serif text-[3.5rem] leading-none ${style.text}`}>{formatMinutes(minutes)}</p>
      <p className="mt-2 text-sm text-ink-soft">
        {minutes > 0
          ? `de pratique estimée, sur ${activeDays} jour${activeDays > 1 ? "s" : ""}. Les jours de pause font partie du rythme.`
          : "Ta première session apparaîtra ici."}
      </p>
      <div role="img" aria-label={`Temps estimé par jour, cette semaine. ${label}`} className="mt-5 flex h-28 items-end gap-2.5">
        {week.map((d, i) => (
          <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5" aria-hidden="true">
            <span
              className={`block w-full rounded-lg ${d.minutes > 0 ? style.bg : "bg-line"}`}
              style={{ height: `${d.minutes > 0 ? Math.max(6, (d.minutes / max) * 80) : 6}%` }}
            />
            <span className="text-xs text-muted">{WEEKDAY_LETTERS[i]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
