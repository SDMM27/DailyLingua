import Link from "next/link";
import { InfoIcon } from "@/components/icons";
import { languageStyle } from "@/components/ui/language-style";
import { Eyebrow } from "@/components/ui/primitives";
import { formatMinutes, type LanguageProgress } from "@/lib/domain/progress";
import { CEFR_LEVELS, type CefrLevel, type Language } from "@/lib/schemas/common";

const StarIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />
  </svg>
);

function PanelTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <>
      <h2 className="font-serif text-[1.375rem] leading-snug font-medium">{title}</h2>
      {children && <p className="mt-1 mb-4 text-ink-soft">{children}</p>}
    </>
  );
}

export function EarlyHint() {
  return (
    <div className="my-4 flex items-start gap-3 rounded-2xl bg-ochre-soft px-4 py-3.5 text-sm">
      <InfoIcon width={18} height={18} className="mt-0.5 shrink-0 text-ochre" />
      <p>Tu viens de commencer : les sections se rempliront d’elles-mêmes, sans rien à faire de plus.</p>
    </div>
  );
}

function CefrLadder({ level, language }: { level: CefrLevel; language: Language }) {
  const style = languageStyle(language);
  const current = CEFR_LEVELS.indexOf(level);
  return (
    <ol className="my-3.5 flex gap-1.5" aria-label={`Niveau actuel : ${level}`}>
      {CEFR_LEVELS.map((l, i) => (
        <li
          key={l}
          aria-current={i === current ? "step" : undefined}
          className={`flex-1 rounded-xl py-3 text-center text-sm font-semibold ${
            i === current
              ? `${style.bg} text-paper`
              : i < current
                ? `${style.softBg} ${style.text}`
                : "bg-surface-sunk text-muted"
          }`}
        >
          {l}
        </li>
      ))}
    </ol>
  );
}

function UnitBar({ done, total, language }: { done: number; total: number; language: Language }) {
  const style = languageStyle(language);
  return (
    <div role="img" aria-label={`${done} unité${done > 1 ? "s" : ""} sur ${total}`} className="flex gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 flex-1 rounded-full ${
            i < done ? style.bg : i === done ? `${style.softBg} ring-2 ring-inset ${style.ring}` : "bg-line"
          }`}
        />
      ))}
    </div>
  );
}

export function PathPanel({
  language,
  level,
  evaluated,
  confirmed,
  unitsDone,
  unitsTotal,
  next,
}: {
  language: Language;
  level: CefrLevel;
  /** A placement test or a graded assessment backs the level. */
  evaluated: boolean;
  /** The bilan of the beginner path is passed: it confirms A1. */
  confirmed: boolean;
  unitsDone: number;
  unitsTotal: number;
  next: { href: string; title: string } | null;
}) {
  const finished = unitsTotal > 0 && unitsDone >= unitsTotal;
  return (
    <div>
      <PanelTitle title={`Niveau ${level}`}>
        {confirmed
          ? "Confirmé par ton bilan de fin de parcours."
          : evaluated
            ? "Estimé par ton test de placement et tes évaluations."
            : "Le niveau que tu as indiqué, pas encore vérifié."}
      </PanelTitle>
      <CefrLadder level={level} language={language} />
      {!evaluated && !confirmed && (
        <Link
          href={`/niveau/${language}`}
          className="mt-3 inline-flex min-h-13 w-full items-center justify-center rounded-full bg-ink px-7 text-base font-semibold text-paper sm:w-auto"
        >
          Passer le test de placement
        </Link>
      )}
      {unitsTotal > 0 && (
        <div className="mt-8">
          <PanelTitle title="Parcours débutant">
            {finished
              ? `Terminé : ${unitsTotal} unités sur ${unitsTotal}.`
              : `${unitsDone} unité${unitsDone > 1 ? "s" : ""} sur ${unitsTotal}.${next ? ` Prochaine : ${next.title}.` : ""}`}
          </PanelTitle>
          <UnitBar done={unitsDone} total={unitsTotal} language={language} />
          {finished ? (
            <Link href="/mission" className="mt-4 inline-flex min-h-11 items-center font-medium underline underline-offset-4">
              Voir la quête du jour
            </Link>
          ) : (
            next && (
              <Link
                href={next.href as `/parcours/${string}`}
                className="mt-5 inline-flex min-h-13 w-full items-center justify-center rounded-full bg-ink px-7 text-base font-semibold text-paper sm:w-auto"
              >
                Continuer
              </Link>
            )
          )}
        </div>
      )}
      {unitsTotal === 0 && (
        <Link href="/mission" className="mt-6 inline-flex min-h-11 items-center font-medium underline underline-offset-4">
          Voir la quête du jour
        </Link>
      )}
    </div>
  );
}

function StatRow({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
      <span>{label}</span>
      <span className="shrink-0 font-serif text-[1.375rem] whitespace-nowrap">{value}</span>
    </div>
  );
}

export function ActivityPanel({ progress }: { progress: LanguageProgress }) {
  const c = progress.counts;
  return (
    <div>
      <PanelTitle title="Ce que tu as fait">Chiffres réels, depuis le début. Les temps sont des estimations.</PanelTitle>
      <StatRow label="quêtes pratiquées" value={c.missions} />
      <StatRow label="mots sauvés" value={c.words} />
      <StatRow label="révisions" value={c.reviews} />
      <StatRow label="productions écrites" value={c.productions} />
      <StatRow label="de pratique au total (temps estimé)" value={formatMinutes(progress.practiceMinutes)} />
      <StatRow label="d’immersion : lecture, écoute, vidéo (temps estimé)" value={formatMinutes(progress.immersionMinutes)} />
    </div>
  );
}

export function RewardsPanel({ progress, language }: { progress: LanguageProgress; language: Language }) {
  const style = languageStyle(language);
  return (
    <div>
      <PanelTitle title={`${progress.xp} XP`}>
        {progress.xp > 0 ? `+ ${progress.xpWeek} cette semaine.` : "Chaque quête terminée t’en rapporte."}
      </PanelTitle>
      <Eyebrow className="mt-5">Défis de la semaine</Eyebrow>
      <ul className="mt-2">
        {progress.quests.map((q) => (
          <li key={q.id} className="mt-2.5 mb-3.5">
            <div className="mb-1.5 flex justify-between text-sm text-ink-soft">
              <span>{q.label}</span>
              <span>
                {Math.min(q.count, q.target)}/{q.target}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={q.label}
              aria-valuemin={0}
              aria-valuemax={q.target}
              aria-valuenow={Math.min(q.count, q.target)}
              className="h-2 overflow-hidden rounded bg-line"
            >
              <div className={`h-full ${style.bg}`} style={{ width: `${Math.min(1, q.count / q.target) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-soft">Sans pression : ils se renouvellent lundi.</p>
      <Eyebrow className="mt-6">Badges</Eyebrow>
      <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
        {progress.badges.map((b) => (
          <li
            key={b.id}
            className={`flex min-h-[110px] flex-col items-center justify-center gap-3 rounded-[18px] border border-line px-2 py-4 text-center text-sm ${
              b.earned ? "" : "opacity-60"
            }`}
          >
            <span
              className={`grid size-10 place-items-center rounded-full ${b.earned ? "bg-ochre-soft text-ochre" : "bg-surface-sunk text-muted"}`}
            >
              <StarIcon />
            </span>
            <span>
              {b.label}
              {!b.earned && <span className="sr-only"> (à débloquer : {b.hint})</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
