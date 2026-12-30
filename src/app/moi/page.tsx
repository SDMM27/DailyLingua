import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { GuestTrialBanner } from "@/components/auth/guest-trial-banner";
import { WeekCard } from "@/components/dashboard/week-card";
import { CardsIcon, CheckIcon, FlameIcon, HistoryIcon, PenIcon, SlidersIcon } from "@/components/icons";
import { ProgressBar } from "@/components/ui/primitives";
import { accentVars } from "@/components/ui/language-style";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { QuietRow } from "@/components/voyage/quiet-row";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { addDays, diffInDays } from "@/lib/domain/dates";
import { languageInfo } from "@/lib/domain/languages";
import { computeStreak, recentDays } from "@/lib/domain/stats";
import { abilities, streetStops } from "@/lib/units/street";

export const metadata: Metadata = { title: "Moi" };

/** Abilities shown before « Voir tout ». */
const SHOWN = 4;

function Ability({ text, done }: { text: string; done: boolean }) {
  return (
    <li className={`flex items-center gap-3 border-b border-line py-3 last:border-0 ${done ? "" : "text-ink-soft"}`}>
      <span
        className={`grid size-7 shrink-0 place-items-center rounded-full ${done ? "bg-[var(--accent)] text-paper" : "border-2 border-dashed border-muted"}`}
        aria-hidden="true"
      >
        {done && <CheckIcon width={16} height={16} strokeWidth={2.6} />}
      </span>
      <span>
        {text}
        {!done && <span className="block text-sm">Bientôt</span>}
      </span>
    </li>
  );
}

/** What the learner can do now, the week, and the way to everything personal. */
export default async function MePage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  await connection();
  const { langue } = await searchParams;
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const [today, progress, studyDates, vocabulary, history, guestTrial] = await Promise.all([
    getToday(),
    repo.listUnitProgress(),
    repo.getStudyDates(),
    repo.listVocabulary(),
    repo.getHistory(),
    repo.getGuestTrial(),
  ]);
  const goal = preferences.goals.find((g) => g.language === langue) ?? preferences.goals[0];
  const info = languageInfo(goal.language);
  const stops = streetStops(goal, progress);
  const done = stops.filter((s) => s.state === "done").length;
  const { mastered, upcoming } = abilities(stops);
  const weekStart = addDays(today, -6);
  const stats = {
    streak: computeStreak(studyDates, today, new Set(preferences.goals.flatMap((g) => g.days))),
    daysStudied: new Set(studyDates).size,
    wordsKnown: vocabulary.filter((v) => v.status === "known").length,
    weekMinutes: history.filter((h) => diffInDays(weekStart, h.date) >= 0).reduce((sum, h) => sum + h.completedMinutes, 0),
  };

  return (
    <div className="voyage space-y-9" style={accentVars(goal.language)}>
      <header className="space-y-4">
        <div className="flex items-center justify-between">
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">Moi</h1>
          <Link href="/preferences" aria-label="Réglages" className="grid size-11 place-items-center rounded-full bg-tint">
            <SlidersIcon width={22} height={22} />
          </Link>
        </div>
        <LanguageSwitch page="/moi" languages={preferences.goals.map((g) => g.language)} active={goal.language} />
      </header>

      {guestTrial && <GuestTrialBanner trial={guestTrial} startedToday={studyDates.includes(today)} />}

      <section aria-labelledby="capacites">
        <h2 id="capacites" className="font-serif text-2xl leading-tight font-semibold">
          Ce que je sais faire en {info.nameFr.toLowerCase()}
        </h2>
        {mastered.length > 0 || upcoming.length > 0 ? (
          <ul className="mt-2">
            {mastered.slice(0, SHOWN).map((text) => (
              <Ability key={text} text={text} done />
            ))}
            {upcoming.slice(0, 1).map((text) => (
              <Ability key={text} text={text} done={false} />
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[15px] text-ink-soft">Tu travailles sur de vrais contenus, au niveau {goal.level}.</p>
        )}
        {mastered.length > SHOWN && (
          <details className="mt-1">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">
              Voir les {mastered.length - SHOWN} autres
            </summary>
            <ul>
              {mastered.slice(SHOWN).map((text) => (
                <Ability key={text} text={text} done />
              ))}
            </ul>
          </details>
        )}
        {goal.level === "A1" && stops.length > 0 && (
          <div className="mt-5">
            <p className="mb-2 flex justify-between text-sm font-semibold">
              <span>Niveau A1</span>
              <span className="text-ink-soft">
                {done} unité{done > 1 ? "s" : ""} sur {stops.length}
              </span>
            </p>
            <ProgressBar value={done / stops.length} label="Unités du niveau A1" className="h-2" barClassName="bg-[var(--accent)]" />
          </div>
        )}
      </section>

      {stats.daysStudied > 0 && <WeekCard days={recentDays(studyDates, today)} stats={stats} showStreak={preferences.showStreak} />}

      <nav aria-label="Mon espace">
        <QuietRow href="/vocabulaire" icon={CardsIcon} title="Mes mots" hint={`${vocabulary.length} mot${vocabulary.length > 1 ? "s" : ""} gardé${vocabulary.length > 1 ? "s" : ""}`} />
        <QuietRow href={`/progres?langue=${goal.language}`} icon={FlameIcon} title="Progrès" hint="Semaine, activité, badges" />
        <QuietRow href="/productions" icon={PenIcon} title="Mes textes corrigés" />
        <QuietRow href="/historique" icon={HistoryIcon} title="Historique des missions" />
        <QuietRow href="/preferences" icon={SlidersIcon} title="Réglages" hint="Langues, temps, sujets, compte" />
      </nav>
    </div>
  );
}
