import type { Metadata } from "next";
import { learningDay, resolveGameSettings } from "@dailylingua/core";
import { DataError, getLearningProgress, getUnitXp, listEnrollments } from "@dailylingua/data";
import { gameSettingsSchema, isAssessmentUnit } from "@dailylingua/schemas";
import { getLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { UnitExtrasProvider } from "@/components/unit/unit-extras";
import { UnitPlayer } from "@/components/unit/unit-player";
import { dailyGoalXp } from "@/lib/goal";
import { vapidPublicKey } from "@/lib/push/env";
import { getRequestClient, getSessionProfile, getSessionUser } from "@/lib/session";
import { loadUnitProgress } from "@/lib/units/progress";
import { visibleUnit, visibleUnitsFor } from "@/lib/units/visibility";
import { loadDueWarmups } from "@/lib/units/warmup";

export async function generateMetadata({ params }: PageProps<"/parcours/[lang]/[unit]">): Promise<Metadata> {
  const unit = visibleUnit((await params).unit);
  const locale = (await getLocale()) === "fr" ? "fr" : "en";
  return { title: unit?.title[locale] };
}

export default async function UnitPage({ params, searchParams }: PageProps<"/parcours/[lang]/[unit]">) {
  // Progress and the guard depend on the visitor and on the environment, never on the build.
  await connection();
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const client = await getRequestClient();
  let profile, enrollments;
  try {
    [profile, enrollments] = await Promise.all([getSessionProfile(), listEnrollments(client)]);
  } catch (error) {
    if (error instanceof DataError && error.code === "unauthenticated") redirect("/sign-in");
    throw error;
  }
  const enrollment = enrollments[0];
  if (!profile || !enrollment) redirect("/welcome");

  const { lang, unit: unitId } = await params;
  const unit = visibleUnit(unitId);
  // The unit of the language the learner studies, published (or drafts allowed with UNIT_DRAFTS=show).
  if (!unit || unit.language !== lang || lang !== enrollment.language) notFound();

  const startAtTest = (await searchParams).start === "test";
  const [progress, locale, unitXp, warmups, today] = await Promise.all([
    loadUnitProgress(user.id, unit.id),
    getLocale(),
    getUnitXp(client, user.id, unit.id).catch(() => 0),
    loadDueWarmups(user.id, lang, profile.timeZone).catch(() => []),
    // Only the facts line of the result screen reads it: a failing read hides that line, never the unit.
    getLearningProgress(client, learningDay(new Date(), profile.timeZone)).catch(() => null),
  ]);
  const settings = resolveGameSettings(gameSettingsSchema.safeParse(profile.gameSettings).data, enrollment.dailyMinutes);
  const explanation = locale === "fr" ? "fr" : "en";
  const visible = visibleUnitsFor(lang);
  const next = visible.find((candidate) => candidate.order > unit.order);
  // The number the map shows for this station (its rank among the visible units), not the content order.
  const number = visible.findIndex((candidate) => candidate.id === unit.id) + 1;

  // A bilan names, for each of its questions, the unit it comes from: the fail screen lists those to review.
  const sources = isAssessmentUnit(unit)
    ? Object.fromEntries(
        [...new Set(Object.values(unit.drawnFrom))].flatMap((id) => {
          const source = visible.find((candidate) => candidate.id === id);
          return source ? [[id, { number: visible.indexOf(source) + 1, title: source.title[explanation] }]] : [];
        }),
      )
    : {};

  const streak = settings.streak.enabled ? today?.streak : null;
  const day = today && (settings.ring.enabled || streak)
    ? { xp: today.xp, target: settings.ring.enabled ? dailyGoalXp(settings.ring.tier) : null, streak: streak ? { current: streak.current, mode: streak.mode === "weekly" ? "weekly" : "daily" } : null }
    : null;
  const reminder = {
    userId: user.id, publicKey: vapidPublicKey(), time: profile.reminderTime ?? settings.notifications.time,
    weeklySummary: settings.notifications.weeklySummary, enabled: settings.notifications.enabled,
  };

  const extras = { pathHref: `/parcours/${lang}`, number, startAtTest, unitXp, warmupItemIds: warmups.find((warmup) => warmup.unit.id === unit.id)?.itemIds ?? [], sources, day, reminder };

  return (
    <UnitExtrasProvider value={extras}>
      <UnitPlayer
        unit={unit}
        progress={progress}
        tolerance={settings.answerTolerance.accents}
        xpVisible={settings.xpVisible}
        animate={settings.celebrations === "full"}
        nextUnit={next ? { id: next.id, title: next.title[explanation] } : null}
        backHref="/"
      />
    </UnitExtrasProvider>
  );
}
