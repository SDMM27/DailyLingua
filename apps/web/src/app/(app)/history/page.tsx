import type { Metadata } from "next";
import { addDays, formatLongDate, languageDisplayName, learningDay } from "@dailylingua/core";
import { listArchivedMissions, listEnrollments, listProductions, readHistoryWindow } from "@dailylingua/data";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArchiveCard } from "@/components/history/archive-card";
import { EventCard } from "@/components/history/event-card";
import { WeekStrip } from "@/components/history/week-strip";
import { SectionSwitch } from "@/components/ui/section-switch";
import { groupByDay, historyHref, historyViews, parseDay, parseView, weekOf, windowBounds } from "@/lib/history";
import { getProgressLanguages } from "@/lib/progress-languages";
import { getRequestClient, getSessionProfile, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";
import { visibleUnit } from "@/lib/units/visibility";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("history");
  return { title: t("title") };
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  // "Today" and the week shown depend on the day of the visitor, not on the date of the build.
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const profile = await getSessionProfile();
  if (!profile) redirect("/welcome");

  const client = await getRequestClient();
  const params = await searchParams;
  const [locale, t, enrollments, { pilots }, archived] = await Promise.all([
    getLocale(), getTranslations("history"), listEnrollments(client), getProgressLanguages(),
    listArchivedMissions(client).catch((error: unknown) => {
      console.error("Reading the archived missions failed", error);
      return [];
    }),
  ]);
  const hasArchives = archived.length > 0;
  const requested = parseView(first(params.view));
  const view = requested === "archives" && !hasArchives ? "activity" : requested;
  const views = historyViews.filter((candidate) => candidate !== "archives" || hasArchives);
  const contentLocale = locale === "fr" ? "fr" : "en";
  const languageName = (language: string) => languageDisplayName(language, locale);

  const today = learningDay(new Date(), profile.timeZone);
  const day = parseDay(first(params.day), today);

  let body;
  if (view === "activity") {
    const week = weekOf(day);
    const firstDay = week[0] ?? day;
    const lastDay = week[6] ?? day;
    const events = groupByDay(await readHistoryWindow(client, user.id, { firstDay, lastDay, ...windowBounds(firstDay, lastDay) }), profile.timeZone);
    const active = new Set(week.filter((candidate) => (events.get(candidate)?.length ?? 0) > 0));
    const nextMonday = addDays(lastDay, 1);
    const selected = events.get(day) ?? [];
    body = (
      <>
        <WeekStrip
          days={week}
          selected={day}
          today={today}
          active={active}
          hrefFor={(target) => historyHref({ day: target })}
          previousHref={historyHref({ day: addDays(firstDay, -1) })}
          nextHref={nextMonday <= today ? historyHref({ day: nextMonday }) : null}
        />
        <section aria-label={t("eventsLabel", { date: formatLongDate(day, locale) })} className="mt-6 space-y-3">
          <h2 className="sd-display text-2xl">{formatLongDate(day, locale)}</h2>
          {selected.length === 0 ? <p className="text-muted">{t("empty")}</p> : (
            <ul className="space-y-3">
              {selected.map((event, index) => (
                <li key={`${event.kind}-${index}`}>
                  <EventCard
                    event={event}
                    unitTitle={event.kind === "unit" ? visibleUnit(event.unitId)?.title[contentLocale] : undefined}
                    meta={event.kind === "review" ? undefined : languageName(event.language)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </>
    );
  } else if (view === "productions") {
    const productions = await listProductions(client, user.id);
    const date = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: profile.timeZone });
    body = productions.length === 0 ? <p className="text-muted">{t("productionsEmpty")}</p> : (
      <ul className="space-y-3">
        {productions.map((production) => (
          <li key={production.id}>
            <EventCard
              event={{ kind: "production", id: production.id, language: production.language, text: production.text }}
              meta={`${date.format(new Date(production.createdAt))} · ${t(`modes.${production.mode as "writing" | "spoken" | "speaking"}`)} · ${languageName(production.language)}`}
            />
          </li>
        ))}
      </ul>
    );
  } else {
    const archives = archived;
    body = (
      <>
        <p className="mb-4 text-muted">{t("archivesIntro")}</p>
        <ul className="space-y-3">
          {archives.map((mission) => <li key={mission.id}><ArchiveCard mission={mission} /></li>)}
        </ul>
      </>
    );
  }

  return (
    <div style={languageStyle(enrollments[0]?.language ?? "")}>
      {pilots.length > 0 && (
        <div className="mb-5">
          <SectionSwitch
            label={t("switchLabel")}
            current="/history"
            items={[{ href: "/progress", label: t("summary") }, { href: "/history", label: t("history") }]}
          />
        </div>
      )}
      <h1 className="sd-display mb-5 text-4xl">{t("title")}</h1>
      {views.length > 1 && (
        <div className="mb-5">
          <SectionSwitch
            label={t("viewsLabel")}
            current={historyHref({ view })}
            items={views.map((candidate) => ({ href: historyHref({ view: candidate }), label: t(`views.${candidate}`) }))}
          />
        </div>
      )}
      {body}
    </div>
  );
}
