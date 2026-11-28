import type { Metadata } from "next";
import { visibleAlphabet } from "@dailylingua/content";
import { listEnrollments, listScriptRefs } from "@dailylingua/data";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LetterPractice } from "@/components/alphabet/letter-practice";
import { buildPractice, pickPracticeLetters, seenLetters } from "@/lib/alphabet/letters";
import { alphabetDraftPolicy } from "@/lib/content-drafts";
import { getRequestClient, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("alphabet");
  return { title: t("practiceTitle") };
}

export default async function AlphabetPracticePage() {
  // The letters picked depend on the letters the visitor has seen, and change at every visit.
  await connection();
  if (!(await getSessionUser())) redirect("/sign-in");
  const client = await getRequestClient();
  const language = (await listEnrollments(client))[0]?.language;
  if (!language) redirect("/welcome");

  const alphabet = visibleAlphabet(language, alphabetDraftPolicy());
  if (!alphabet) notFound();

  const seen = seenLetters(alphabet, await listScriptRefs(client, language));
  const questions = buildPractice(alphabet, pickPracticeLetters(alphabet, seen));

  return (
    <div style={languageStyle(language)}>
      <LetterPractice questions={questions} language={language} />
    </div>
  );
}
