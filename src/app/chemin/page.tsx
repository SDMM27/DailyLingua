import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { BookIcon, CheckIcon, PenIcon, PlayIcon, SlidersIcon } from "@/components/icons";
import { loadPathRows, rowHref, type PathRow } from "@/components/mission/path-mission";
import { accentVars } from "@/components/ui/language-style";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { QuietRow } from "@/components/voyage/quiet-row";
import { Facade, MarketScene } from "@/components/voyage/scenes";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { languageInfo } from "@/lib/domain/languages";
import { grammarLanguages } from "@/lib/grammar/courses";
import { readGrammarDraftPolicy, visibleGrammarPoints } from "@/lib/grammar/policy";
import { streetStops, type StreetStop } from "@/lib/units/street";

export const metadata: Metadata = { title: "Ton chemin" };

const STATE_LABELS: Record<StreetStop["state"], string> = { done: "Terminé", now: "Tu es ici", later: "À découvrir" };

/** The beginner path of a language as a street: one building per unit, lit once it is done. */
export default async function PathPage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  await connection(); // the progress belongs to the visitor
  const { langue } = await searchParams;
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const goal = preferences.goals.find((g) => g.language === langue) ?? preferences.goals[0];
  const info = languageInfo(goal.language);
  const name = info.nameFr.toLowerCase();
  const [progress, rows] = await Promise.all([repo.listUnitProgress(), loadPathRows(repo, [goal])]);
  const stops = streetStops(goal, progress);
  const done = stops.filter((s) => s.state === "done").length;
  // A script to learn comes before the first unit, which is written in it.
  const reading = rows.find((row): row is Extract<PathRow, { label: string }> => row.kind !== "unit");
  const hasGrammar =
    grammarLanguages().includes(goal.language) && visibleGrammarPoints(goal.language, readGrammarDraftPolicy()).length > 0;

  return (
    <div className="voyage" style={accentVars(goal.language)}>
      <header className="mb-5 space-y-4">
        <div>
          <h1 className="font-serif text-[2rem] leading-[1.1] font-semibold tracking-tight">
            {info.street ? <span lang={info.code}>{info.street}</span> : `Ton chemin en ${name}`}
          </h1>
          <p className="mt-2 text-[15px] text-ink-soft">
            {stops.length === 0 || goal.level !== "A1"
              ? `${info.nameFr} · niveau ${goal.level}`
              : `Ton chemin en ${name} · ${done} unité${done > 1 ? "s" : ""} sur ${stops.length}`}
          </p>
        </div>
        <LanguageSwitch page="/chemin" languages={preferences.goals.map((g) => g.language)} active={goal.language} />
      </header>

      {(goal.level !== "A1" || stops.length === 0) && (
        <section className="mb-8 overflow-hidden rounded-3xl bg-flood text-on-flood">
          <MarketScene />
          <div className="p-5">
            <h2 className="font-serif text-xl font-semibold">Ton chemin passe par de vrais contenus</h2>
            <p className="mt-1 text-[15px]">Chaque jour, une mission à ton niveau, à lire ou à écouter.</p>
            <Link
              href="/mission"
              className="mt-4 flex min-h-13 items-center justify-center rounded-2xl bg-on-flood px-5 font-semibold text-[#4c2718]"
            >
              Voir ma mission
            </Link>
          </div>
        </section>
      )}

      {reading && (
        <Link
          href={rowHref(reading)}
          className="mb-5 flex min-h-16 items-center gap-4 rounded-3xl bg-[var(--accent)] px-5 py-4 text-paper"
        >
          <BookIcon width={24} height={24} />
          <span className="flex-1">
            <span className="block font-serif text-lg font-semibold">{reading.label}</span>
            <span className="block text-sm">La première étape, avant d’entrer dans la rue</span>
          </span>
        </Link>
      )}

      {stops.length > 0 && (
        <>
          {goal.level !== "A1" && <h2 className="mb-3 font-serif text-xl font-semibold">Revoir les bases</h2>}
          <ol className="-mx-4 overflow-hidden bg-[var(--sky)] pt-6 sm:mx-0 sm:rounded-3xl">
            {stops.map(({ unit, number, state }) => {
              // The alphabet comes first: no unit is « here » yet.
              const shown = state === "now" && reading ? "later" : state;
              const Icon = shown === "done" ? CheckIcon : shown === "now" ? PlayIcon : BookIcon;
              return (
                <li key={unit.id}>
                  <Link
                    href={`/parcours/${goal.language}/${unit.id}`}
                    aria-current={shown === "now" ? "step" : undefined}
                    className="block focus-visible:outline-offset-[-4px]"
                  >
                    {/* Above A1 nothing is « ahead »: the whole street is open. */}
                    <Facade number={number} state={shown === "later" && goal.level !== "A1" ? "open" : shown} />
                    <span
                      className={`relative -mt-3 mr-20 mb-4 ml-5 flex min-h-14 items-center gap-3 rounded-2xl px-4 py-2 shadow-md ${
                        shown === "now" ? "bg-ink text-paper" : "bg-surface text-ink"
                      }`}
                    >
                      <Icon width={20} height={20} className="shrink-0" />
                      <span>
                        <span className="block font-serif text-[17px] leading-tight font-semibold">
                          {number}. {unit.title.fr}
                        </span>
                        <span className={`text-sm ${shown === "now" ? "" : "text-ink-soft"}`}>{STATE_LABELS[shown]}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}

      <section aria-label="Autour du chemin" className="mt-6">
        {hasGrammar && (
          <QuietRow href={`/grammaire?langue=${goal.language}`} icon={PenIcon} title="Fiches de grammaire" hint="Une règle, quelques exercices" />
        )}
        <QuietRow href="/niveau" icon={SlidersIcon} title="Évaluer mon niveau" hint="Un test court par langue" />
      </section>
    </div>
  );
}
