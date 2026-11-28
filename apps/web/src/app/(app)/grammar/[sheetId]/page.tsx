import type { Metadata } from "next";
import { findVisibleGrammarPoint, grammarReviewStatus, visibleGrammarPoints } from "@dailylingua/content";
import { listEnrollments, listFinishedGrammarIds } from "@dailylingua/data";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LessonStepper } from "@/components/grammar/lesson-stepper";
import { grammarDraftPolicy } from "@/lib/content-drafts";
import { grammarHref, sheetHref } from "@/lib/grammar/sheets";
import { getRequestClient, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("grammar");
  return { title: t("title") };
}

export default async function SheetPage({ params }: PageProps<"/grammar/[sheetId]">) {
  await connection();
  if (!(await getSessionUser())) redirect("/sign-in");
  const client = await getRequestClient();
  const language = (await listEnrollments(client))[0]?.language;
  if (!language) redirect("/welcome");

  const { sheetId } = await params;
  const policy = grammarDraftPolicy();
  const point = findVisibleGrammarPoint(language, sheetId, policy);
  if (!point) notFound();

  const finished = new Set(await listFinishedGrammarIds(client, language));
  const following = visibleGrammarPoints(language, policy).find((candidate) => candidate.id !== point.id && !finished.has(candidate.id));

  return (
    <div style={languageStyle(language)}>
      <LessonStepper
        key={point.id}
        point={point}
        language={language}
        nextSheet={following ? { title: following.title, href: sheetHref(following.id) } : null}
        listHref={grammarHref(point.level)}
        aiReviewed={grammarReviewStatus(point) === "ai"}
      />
    </div>
  );
}
