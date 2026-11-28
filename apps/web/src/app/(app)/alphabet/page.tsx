import type { Metadata } from "next";
import { visibleAlphabet } from "@dailylingua/content";
import { listEnrollments, listScriptRefs } from "@dailylingua/data";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { LetterGrid, type GridLetter } from "@/components/alphabet/letter-grid";
import { buttonClass } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { letterShown, seenLetters } from "@/lib/alphabet/letters";
import { alphabetDraftPolicy } from "@/lib/content-drafts";
import { getRequestClient, getSessionUser } from "@/lib/session";
import { languageStyle } from "@/lib/units/language-style";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("alphabet");
  return { title: t("title") };
}

export default async function AlphabetPage() {
  // The letters seen depend on the visitor, never on the build.
  await connection();
  if (!(await getSessionUser())) redirect("/sign-in");
  const client = await getRequestClient();
  const language = (await listEnrollments(client))[0]?.language;
  if (!language) redirect("/welcome");

  // A language without a script to learn (or one not approved yet, under the production policy) has no such page.
  const alphabet = visibleAlphabet(language, alphabetDraftPolicy());
  if (!alphabet) notFound();

  const [t, refs] = await Promise.all([getTranslations("alphabet"), listScriptRefs(client, language)]);
  const seen = seenLetters(alphabet, refs);
  const letters: GridLetter[] = alphabet.letters.map((letter) => ({
    key: letter.lower,
    upper: letter.upper,
    lower: letter.lower,
    shown: letterShown(letter),
    name: letter.name,
    latin: letter.latin,
    soundFr: letter.soundFr,
    example: { word: letter.example.word, translation: letter.example.translation },
    seen: seen.has(letter.lower),
  }));

  return (
    <div style={languageStyle(language)} className="space-y-6">
      <header className="space-y-3">
        <h1 className="sd-display text-3xl">{t("title")}</h1>
        <ProgressBar label={t("progressLabel")} value={seen.size} max={letters.length} valueText={t("seenCount", { seen: seen.size, total: letters.length })} />
        <p className="text-sm text-muted">{t("seenCount", { seen: seen.size, total: letters.length })}</p>
        {alphabet.reviewedOn === null && <p className="text-sm text-muted">{t(alphabet.aiReview ? "aiNotice" : "draftNotice")}</p>}
      </header>
      <Link href="/alphabet/practice" className={buttonClass("primary")}>{t("practice")}</Link>
      <LetterGrid letters={letters} language={language} />
    </div>
  );
}
