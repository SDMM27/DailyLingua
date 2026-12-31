import Link from "next/link";
import { Fold } from "@/components/voyage/notebook";
import type { GrammarSuggestion } from "@/lib/domain/grammar-suggestions";
import { STATS_WINDOW_DAYS, type CategoryCount, type LanguageProductionStats } from "@/lib/domain/production-stats";
import type { Language } from "@/lib/schemas/common";
import {
  CORRECTION_CATEGORY_LABELS,
  WRITING_CRITERIA,
  WRITING_CRITERION_LABELS,
  WRITING_FEEDBACK_LIMITS,
} from "@/lib/schemas/writing-feedback";

const formatScore = (value: number | null) => (value === null ? "aucune note" : value.toFixed(1).replace(".", ","));

function trend({ recent, previous }: Pick<CategoryCount, "recent" | "previous">): string {
  return recent > previous ? "en hausse" : recent < previous ? "en baisse" : "stable";
}

const errors = (n: number) => `${n} erreur${n > 1 ? "s" : ""}`;

/**
 * Evolution over the last 30 days against the 30 days before, in one language: the most frequent
 * error in a sentence, the figures in a fold, then the grammar points these errors suggest.
 */
export function ProductionStatsPanel({
  language,
  stats,
  suggestions,
}: {
  language: Language;
  /** Absent when no review falls in the last 60 days. */
  stats: LanguageProductionStats | undefined;
  suggestions: GrammarSuggestion[];
}) {
  if (!stats || stats.reviewedCount.recent === 0 || stats.reviewedCount.previous === 0) {
    return (
      <>
        <p className="rounded-[20px] bg-surface-sunk p-4.5">Pas encore assez de textes pour comparer deux mois.</p>
        <Suggestions language={language} suggestions={suggestions} />
      </>
    );
  }
  const [top] = stats.categories;
  return (
    <section aria-label="Évolution" className="space-y-3">
      {top && (
        <p className="rounded-[20px] bg-surface-sunk p-4.5">
          {CORRECTION_CATEGORY_LABELS[top.category]} : {errors(top.recent)} ces {STATS_WINDOW_DAYS} derniers jours, contre {top.previous} les{" "}
          {STATS_WINDOW_DAYS} jours d’avant. C’est {trend(top)}.
        </p>
      )}
      <Fold summary={`Le détail sur ${STATS_WINDOW_DAYS} jours`}>
        <p className="text-sm text-ink-soft">
          Textes corrigés : {stats.reviewedCount.recent} (avant : {stats.reviewedCount.previous})
        </p>
        <ul className="mt-2 space-y-2">
          {stats.categories.map((c) => (
            <li key={c.category} className="flex justify-between gap-3">
              <span>{CORRECTION_CATEGORY_LABELS[c.category]}</span>
              <span className="text-right">
                <strong>{errors(c.recent)}</strong> <span className="text-sm text-ink-soft">(avant : {c.previous})</span>
              </span>
            </li>
          ))}
        </ul>
        <ul className="mt-3 space-y-2 border-t border-line pt-3">
          {WRITING_CRITERIA.map((criterion) => (
            <li key={criterion} className="flex justify-between gap-3">
              <span>{WRITING_CRITERION_LABELS[criterion]}, en moyenne</span>
              <span className="text-right">
                <strong>{formatScore(stats.averages.recent[criterion])}</strong> sur {WRITING_FEEDBACK_LIMITS.score.max}{" "}
                <span className="text-sm text-ink-soft">(avant : {formatScore(stats.averages.previous[criterion])})</span>
              </span>
            </li>
          ))}
        </ul>
      </Fold>
      <Suggestions language={language} suggestions={suggestions} />
    </section>
  );
}

function Suggestions({ language, suggestions }: { language: Language; suggestions: GrammarSuggestion[] }) {
  if (suggestions.length === 0) return null;
  return (
    <div>
      <p className="text-sm font-semibold">À travailler en grammaire</p>
      <ul>
        {suggestions.map(({ point }) => (
          <li key={point.id}>
            <Link href={`/grammaire/${language}/${point.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
              {point.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
