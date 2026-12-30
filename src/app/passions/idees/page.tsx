import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { IdeaList } from "@/components/passions/idea-list";
import { DemoNotice, PageHeader } from "@/components/ui/primitives";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { languageInfo } from "@/lib/domain/languages";
import { CUSTOM_LESSON_LEVELS } from "@/lib/schemas/custom-lesson";

export const metadata: Metadata = { title: "Idées de leçons" };

const BUTTON = "flex min-h-13 w-full items-center justify-center rounded-full bg-ink px-6 font-semibold text-paper";

export default async function IdeasPage({ searchParams }: { searchParams: Promise<{ langue?: string | string[] }> }) {
  await connection();
  const preferences = await requirePreferences();
  const repository = await getRepository();
  if (!repository.canCreateLessons) notFound();
  const { langue } = await searchParams;
  const goals = preferences.goals.filter((goal) => CUSTOM_LESSON_LEVELS.includes(goal.level));
  const goal = goals.find(({ language }) => language === langue) ?? goals[0];

  if (!goal) {
    return (
      <>
        <PageHeader eyebrow="Mes passions" title="Tes histoires t’attendent">
          Elles s’ouvrent au niveau B1 : avant, un texte sur un sujet choisi serait trop difficile pour être agréable. Ton étagère est
          gardée d’ici là.
        </PageHeader>
        <Link href="/mission" className={BUTTON}>
          Aller à ma mission
        </Link>
      </>
    );
  }
  if (repository.isGuest) {
    return (
      <>
        <PageHeader eyebrow="Mes passions" title="Trois histoires vraies pour toi">
          Crée ton compte pour les recevoir. Ton étagère est conservée.
        </PageHeader>
        <Link href="/creer-mon-compte" className={BUTTON}>
          Créer mon compte
        </Link>
      </>
    );
  }

  const [passions, ideas, lessons] = await Promise.all([
    repository.listPassions(),
    repository.getLessonIdeas(goal.language),
    repository.listCustomLessons(),
  ]);
  if (passions.length === 0) redirect("/passions");
  return (
    <>
      <PageHeader eyebrow={`À lire en ${languageInfo(goal.language).nameFr.toLowerCase()} · ${goal.level}`} title="Trois histoires vraies pour toi" />
      {repository.isDemo && <DemoNotice>Mode démonstration : seule la première histoire s’ouvre.</DemoNotice>}
      {goals.length > 1 && (
        <nav aria-label="Langue des histoires" className="mb-6 flex flex-wrap gap-2">
          {goals.map(({ language }) => (
            <Link
              key={language}
              href={`/passions/idees?langue=${language}`}
              aria-current={language === goal.language ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-[15px] ${language === goal.language ? "border-ink bg-surface-sunk" : "border-line bg-surface"}`}
            >
              {languageInfo(language).nameFr}
            </Link>
          ))}
        </nav>
      )}
      <IdeaList
        key={goal.language}
        language={goal.language}
        initial={ideas}
        lessons={Object.fromEntries(lessons.filter((l) => l.language === goal.language).map((l) => [l.subject, l.id]))}
        canCreate={!repository.isDemo}
      />
    </>
  );
}
