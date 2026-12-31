import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GuestTrialBanner } from "@/components/auth/guest-trial-banner";
import { ArrowRightIcon, SlidersIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { COVER, NotebookTitle } from "@/components/voyage/notebook";
import { NotebookPicture } from "@/components/voyage/notebook-picture";
import { QuietRow } from "@/components/voyage/quiet-row";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { languageInfo } from "@/lib/domain/languages";
import { dueToday } from "@/lib/domain/spaced-repetition";
import { abilities, streetStops } from "@/lib/units/street";

export const metadata: Metadata = { title: "Moi" };

/** The learner's notebook in one language: its contents, and the settings below. */
export default async function MePage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  await connection();
  const { langue } = await searchParams;
  const repo = await getRepository();
  const [preferences, today, progress, vocabulary, lists, productions, guestTrial] = await Promise.all([
    requirePreferences(),
    getToday(),
    repo.listUnitProgress(),
    repo.listVocabulary(),
    repo.listVocabularyLists(),
    repo.listProductions(),
    repo.getGuestTrial(),
  ]);
  const goal = preferences.goals.find((g) => g.language === langue) ?? preferences.goals[0];
  const { language } = goal;
  const due = dueToday(vocabulary, today, lists).filter((w) => w.language === language).length;
  const texts = productions.filter((p) => p.language === language).length;
  const known = abilities(streetStops(goal, progress)).mastered.length;
  // Only a guest needs to know whether they studied today.
  const startedToday = guestTrial !== null && (await repo.getStudyDates()).includes(today);

  const entries = [
    { href: `/vocabulaire?langue=${language}`, title: "Mes mots", hint: due > 0 ? `${due} à revoir aujourd’hui` : "Rien à revoir aujourd’hui" },
    { href: `/productions?langue=${language}`, title: "Mes textes", hint: texts > 0 ? `${texts} texte${texts > 1 ? "s" : ""} gardé${texts > 1 ? "s" : ""}` : "Ton premier texte arrivera ici" },
    { href: `/grammaire?langue=${language}`, title: "Grammaire", hint: "La fiche utile maintenant" },
    { href: `/moi/capacites?langue=${language}`, title: "Ce que je sais faire", hint: known > 0 ? `${known} chose${known > 1 ? "s" : ""}, et la suite` : "Ton niveau et ce qui vient" },
  ] as const;

  return (
    <div className="voyage space-y-6" style={accentVars(language)}>
      <NotebookTitle>Moi</NotebookTitle>
      <LanguageSwitch page="/moi" languages={preferences.goals.map((g) => g.language)} active={language} />

      {guestTrial && <GuestTrialBanner trial={guestTrial} startedToday={startedToday} />}

      <div className={`overflow-hidden ${COVER}`}>
        <NotebookPicture />
        <div className="px-4 pt-3 pb-3.5">
          <p className="text-[13px] font-bold text-[var(--accent)]">Mon carnet : {languageInfo(language).nameFr.toLowerCase()}</p>
          <p className="font-serif text-[19px] font-semibold">
            {goal.level === goal.targetLevel ? `Niveau ${goal.level}` : `${goal.level}, en route vers ${goal.targetLevel}`}
          </p>
        </div>
      </div>

      <nav aria-label="Mon carnet">
        <ol className="rounded-[6px_18px_18px_6px] border border-l-4 border-line border-l-[var(--accent)] bg-surface pr-3.5 pl-2.5 [border-left-style:double]">
          {entries.map((entry, i) => (
            <li key={entry.title} className="border-t border-dashed border-line first:border-t-0">
              <Link href={entry.href} className="flex min-h-19 items-center gap-3.5 py-3">
                <span aria-hidden="true" className="w-7 shrink-0 text-center font-serif text-[22px] font-semibold text-[var(--accent)]">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-[19px] leading-snug font-semibold">{entry.title}</span>
                  <span className="block text-sm text-ink-soft">{entry.hint}</span>
                </span>
                <ArrowRightIcon width={16} height={16} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ol>
      </nav>

      <QuietRow href="/preferences" icon={SlidersIcon} title="Réglages" hint="Langues, temps, rappels, compte" />
    </div>
  );
}
