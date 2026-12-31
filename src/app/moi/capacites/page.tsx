import type { Metadata } from "next";
import { connection } from "next/server";
import { CheckIcon, ClockIcon, FlameIcon, HistoryIcon, PathIcon } from "@/components/icons";
import { accentVars } from "@/components/ui/language-style";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { BackLink, Fold, NotebookTitle } from "@/components/voyage/notebook";
import { QuietRow } from "@/components/voyage/quiet-row";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { abilities, streetStops } from "@/lib/units/street";

export const metadata: Metadata = { title: "Ce que je sais faire" };

/** Abilities shown before the fold. */
const SHOWN = 4;

function Stamp({ text, done }: { text: string; done: boolean }) {
  const Icon = done ? CheckIcon : ClockIcon;
  return (
    <li className={`flex items-center gap-3.5 rounded-[14px] border-2 p-4 font-semibold ${done ? "border-[var(--accent)]" : "border-dashed border-line text-ink-soft"}`}>
      <Icon width={24} height={24} className={`shrink-0 ${done ? "text-[var(--accent)]" : ""}`} />
      <span>
        {text}
        {!done && <span className="block text-sm font-normal">Bientôt</span>}
      </span>
    </li>
  );
}

/** What the learner can do now in one language, what comes next, and the way to the figures. */
export default async function AbilitiesPage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  await connection();
  const { langue } = await searchParams;
  const repo = await getRepository();
  const [preferences, progress] = await Promise.all([requirePreferences(), repo.listUnitProgress()]);
  const goal = preferences.goals.find((g) => g.language === langue) ?? preferences.goals[0];
  const { mastered, upcoming } = abilities(streetStops(goal, progress));

  return (
    <div className="voyage space-y-6" style={accentVars(goal.language)}>
      <div>
        <BackLink href={`/moi?langue=${goal.language}`} label="Moi" />
        <NotebookTitle>Ce que je sais faire</NotebookTitle>
      </div>
      <LanguageSwitch page="/moi/capacites" languages={preferences.goals.map((g) => g.language)} active={goal.language} />
      {mastered.length > 0 || upcoming.length > 0 ? (
        <div>
          <ul className="grid gap-3">
            {mastered.slice(0, SHOWN).map((text) => (
              <Stamp key={text} text={text} done />
            ))}
            {upcoming.slice(0, 1).map((text) => (
              <Stamp key={text} text={text} done={false} />
            ))}
          </ul>
          {mastered.length > SHOWN && (
            <Fold summary={`Voir les ${mastered.length - SHOWN} autres`}>
              <ul className="grid gap-3">
                {mastered.slice(SHOWN).map((text) => (
                  <Stamp key={text} text={text} done />
                ))}
              </ul>
            </Fold>
          )}
        </div>
      ) : (
        <p className="rounded-[20px] bg-surface-sunk p-4.5">Tu travailles sur de vrais contenus, au niveau {goal.level}.</p>
      )}
      <nav aria-label="Mes progrès">
        <QuietRow href={`/progres?langue=${goal.language}`} icon={FlameIcon} title="Progrès" hint="Semaine, activité, badges" />
        <QuietRow href="/historique" icon={HistoryIcon} title="Historique des quêtes" />
        <QuietRow href="/niveau" icon={PathIcon} title="Test de niveau" hint="Un test court par langue" />
      </nav>
    </div>
  );
}
