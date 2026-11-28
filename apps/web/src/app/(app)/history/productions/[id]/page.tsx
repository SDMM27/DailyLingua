import type { Metadata } from "next";
import { formatLongDate, learningDay } from "@dailylingua/core";
import { readProduction } from "@dailylingua/data";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ProductionView } from "@/components/history/production-view";
import { historyHref } from "@/lib/history";
import { getRequestClient, getSessionProfile, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("history");
  return { title: t("title") };
}

export default async function ProductionPage({ params }: PageProps<"/history/productions/[id]">) {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const profile = await getSessionProfile();
  if (!profile) redirect("/welcome");
  const [production, locale, t] = await Promise.all([
    readProduction(await getRequestClient(), user.id, id.data), getLocale(), getTranslations("production"),
  ]);
  if (!production) notFound();
  const day = learningDay(new Date(production.createdAt), profile.timeZone);

  return (
    <div style={languageStyle(production.language)}>
      <Link href={historyHref({ view: "productions" })} className="mb-5 inline-flex min-h-11 items-center text-accent-strong">{t("back")}</Link>
      <h1 className="sd-display mb-6 text-3xl">{t("title", { date: formatLongDate(day, locale) })}</h1>
      <ProductionView
        text={production.text}
        language={production.language}
        explanationLanguage={production.correction?.explanationLanguage}
        stored={production.correction?.stored ?? null}
        legacy={production.legacy}
      />
    </div>
  );
}
