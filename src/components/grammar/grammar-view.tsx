import Link from "next/link";
import { ArrowRightIcon, BookIcon } from "@/components/icons";
import { DraftBadge } from "@/components/ui/draft-badge";
import { accentVars } from "@/components/ui/language-style";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { BackLink, COVER, Fold, NotebookTitle } from "@/components/voyage/notebook";
import { QuietRow } from "@/components/voyage/quiet-row";
import { GRAMMAR_LEVELS, grammarPointState } from "@/lib/domain/grammar";
import type { GrammarSuggestion } from "@/lib/domain/grammar-suggestions";
import { STATS_WINDOW_DAYS } from "@/lib/domain/production-stats";
import { dueItems, relativeDueLabel } from "@/lib/domain/spaced-repetition";
import { grammarReviewStatus } from "@/lib/grammar/policy";
import type { CefrLevel, DateKey, Language } from "@/lib/schemas/common";
import type { GrammarCard, GrammarPoint, GrammarPointState } from "@/lib/schemas/grammar";
import { CORRECTION_CATEGORY_LABELS } from "@/lib/schemas/writing-feedback";

const STATE_LABELS: Record<GrammarPointState, string> = {
  new: "À voir",
  practised: "Exercée",
  mastered: "Maîtrisée",
};

/** « Accords : 5 erreurs en 30 jours », several reasons joined with « · ». */
function suggestionReason({ reasons }: GrammarSuggestion): string {
  return reasons
    .map((r) => `${CORRECTION_CATEGORY_LABELS[r.category]} : ${r.count} erreur${r.count > 1 ? "s" : ""} en ${STATS_WINDOW_DAYS} jours`)
    .join(" · ");
}

/** A point worth opening today, and why. */
interface Useful {
  point: GrammarPoint;
  reason: string;
}

/**
 * "Grammaire": the one point useful now (due for review first, then suggested by repeated errors),
 * the other ones in a fold, then every point by level, closed. `points` are the ones visible to the
 * learner (the page applies the draft policy) and `cards` the cards of the selected language.
 */
export function GrammarView({
  userLanguages,
  language,
  points,
  cards,
  level,
  today,
  hasAlphabet = false,
  suggestions = [],
}: {
  userLanguages: Language[];
  language: Language;
  points: GrammarPoint[];
  cards: GrammarCard[];
  /** The learner's declared level in this language. */
  level: CefrLevel;
  today: DateKey;
  /** The language has a visible alphabet: link to it. */
  hasAlphabet?: boolean;
  /** Points suggested by the errors of the last 30 days. */
  suggestions?: GrammarSuggestion[];
}) {
  const cardOf = (point: GrammarPoint) => cards.find((c) => c.pointId === point.id);
  const due = dueItems(cards, today).flatMap((c) => points.filter((p) => p.id === c.pointId));
  const [now, ...others]: Useful[] = [
    ...due.map((point) => ({ point, reason: "À revoir aujourd’hui" })),
    ...suggestions.filter((s) => !due.some((p) => p.id === s.point.id)).map((s) => ({ point: s.point, reason: suggestionReason(s) })),
  ];
  const covered = GRAMMAR_LEVELS.includes(level);
  // The learner's level first; above the covered levels every one is there as a reference.
  const levels = covered ? [level, ...GRAMMAR_LEVELS.filter((l) => l !== level)] : [...GRAMMAR_LEVELS];

  return (
    <div className="voyage space-y-6" style={accentVars(language)}>
      <div>
        <BackLink href={`/moi?langue=${language}`} label="Moi" />
        <NotebookTitle>Grammaire</NotebookTitle>
      </div>
      <LanguageSwitch page="/grammaire" languages={userLanguages} active={language} />

      {points.length === 0 ? (
        <p className="rounded-[20px] bg-surface-sunk p-4.5">Il n’y a pas encore de fiche de grammaire dans cette langue.</p>
      ) : (
        <>
          {!covered && (
            <p className="rounded-[20px] bg-surface-sunk p-4.5">Tu es en {level}, et les fiches s’arrêtent au B1 pour l’instant : sers-t’en comme référence.</p>
          )}
          {now ? (
            <section aria-label="Utile maintenant" className="space-y-4">
              <div className={`px-4.5 py-5 ${COVER}`}>
                <p className="text-[13px] font-bold text-[var(--accent)]">Utile maintenant</p>
                <h2 className="mt-1 font-serif text-2xl leading-tight font-semibold">{now.point.title}</h2>
                <p className="mt-2 text-ink-soft">{now.reason}</p>
              </div>
              <Link href={`/grammaire/${language}/${now.point.id}`} className={ACCENT_BUTTON}>
                Ouvrir la fiche
              </Link>
              {others.length > 0 && (
                <Fold summary={`Utiles aussi (${others.length})`}>
                  <PointList>
                    {others.map(({ point, reason }) => (
                      <PointRow key={point.id} point={point} language={language} card={cardOf(point)} today={today} note={reason} />
                    ))}
                  </PointList>
                </Fold>
              )}
            </section>
          ) : (
            <p className="rounded-[20px] bg-surface-sunk p-4.5">Rien à revoir, et aucune erreur récente ne désigne une fiche. Choisis celle qui t’intrigue.</p>
          )}

          <section aria-label="Toutes les fiches" className="divide-y divide-line border-y border-line">
            {levels.map((l) => {
              const inLevel = points.filter((p) => p.level === l);
              if (inLevel.length === 0) return null;
              return (
                <Fold
                  key={l}
                  summary={
                    <>
                      Niveau {l}
                      <span className="ml-2 text-sm font-normal text-ink-soft">
                        {inLevel.length} fiche{inLevel.length > 1 ? "s" : ""}
                        {l === level && ", ton niveau"}
                      </span>
                    </>
                  }
                >
                  <PointList>
                    {inLevel.map((point) => (
                      <PointRow key={point.id} point={point} language={language} card={cardOf(point)} today={today} />
                    ))}
                  </PointList>
                </Fold>
              );
            })}
          </section>
        </>
      )}
      {hasAlphabet && <QuietRow href={`/alphabet?langue=${language}`} icon={BookIcon} title="Revoir l’alphabet" />}
    </div>
  );
}

function PointList({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-line">{children}</ul>;
}

function PointRow({
  point,
  language,
  card,
  today,
  note,
}: {
  point: GrammarPoint;
  language: Language;
  card?: GrammarCard;
  today: DateKey;
  /** Shown in place of the summary (why it is useful). */
  note?: string;
}) {
  const state = grammarPointState(card);
  return (
    <li>
      <Link href={`/grammaire/${language}/${point.id}`} className="flex min-h-16 items-center gap-3 py-3">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{point.title}</span>
          <span className="block text-sm text-ink-soft">{note ?? point.summary}</span>
          {(card || grammarReviewStatus(point) === "draft") && (
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              {card && (
                <span className={state === "mastered" ? "text-success" : "text-[var(--accent)]"}>
                  {STATE_LABELS[state]}, révision {relativeDueLabel(card.review.dueOn, today)}
                </span>
              )}
              {grammarReviewStatus(point) === "draft" && <DraftBadge />}
            </span>
          )}
        </span>
        <ArrowRightIcon width={16} height={16} className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}
