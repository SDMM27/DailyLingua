import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { DraftBadge } from "@/components/ui/draft-badge";
import { languageStyle } from "@/components/ui/language-style";
import { PageHeader, SectionTitle } from "@/components/ui/primitives";
import { grammarPointState } from "@/lib/domain/grammar";
import { languageInfo } from "@/lib/domain/languages";
import { relativeDueLabel } from "@/lib/domain/spaced-repetition";
import type { AlphabetCard } from "@/lib/schemas/alphabet";
import type { DateKey, Language } from "@/lib/schemas/common";
import type { GrammarPointState } from "@/lib/schemas/grammar";

const STATE_LABELS: Record<GrammarPointState, string> = {
  new: "À voir",
  practised: "Exercé",
  mastered: "Maîtrisé",
};

export interface PinyinGroupSummary {
  id: string;
  title: string;
  summary: string;
}

/**
 * "Pinyin et tons": every group in teaching order with its card state, the next new one as the one main
 * action. `cards` are the cards of the language (the review itself happens with the alphabet's).
 */
export function PinyinView({
  userLanguages,
  language,
  groups,
  draft,
  cards,
  today,
}: {
  /** Languages of the learner that have a visible pinyin course. */
  userLanguages: Language[];
  language: Language;
  groups: PinyinGroupSummary[];
  draft: boolean;
  cards: AlphabetCard[];
  today: DateKey;
}) {
  const cardOf = (group: PinyinGroupSummary) => cards.find((c) => c.groupId === group.id);
  const next = groups.find((g) => !cardOf(g));

  return (
    <>
      <PageHeader eyebrow="Pinyin" title="Pinyin et tons">
        Les sons et les tons du chinois, par petits groupes, à l’oreille. Un groupe réussi rejoint tes révisions.
      </PageHeader>

      {userLanguages.length > 1 && (
        <nav aria-label="Choisir une langue" className="-mx-4 mb-6 overflow-x-auto px-4">
          <ul className="flex gap-2">
            {userLanguages.map((l) => (
              <li key={l} className="shrink-0">
                <Link
                  href={`/pinyin?langue=${l}`}
                  aria-current={l === language ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${
                    l === language ? "border-ink bg-ink text-paper" : "border-line bg-surface text-ink-soft"
                  }`}
                >
                  <span className={`size-2 rounded-full ${languageStyle(l).bg}`} aria-hidden="true" />
                  {languageInfo(l).nameFr}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="space-y-10">
        {next && (
          // The one main action: the next group to learn (the first one for a newcomer).
          <div className="space-y-2">
            <Link
              href={`/pinyin/${language}/${next.id}`}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98]"
            >
              {cards.length === 0 ? "Commencer" : "Continuer"} : {next.title.toLowerCase()}
              <ArrowRightIcon width={16} height={16} />
            </Link>
            <Link
              href={`/pinyin/${language}/test`}
              className="flex min-h-11 items-center justify-center text-sm font-medium text-muted underline underline-offset-2 hover:text-ink"
            >
              Tu lis déjà le pinyin ? Fais le test
            </Link>
          </div>
        )}

        <section aria-label="Les groupes de pinyin">
          <SectionTitle action={draft ? <DraftBadge /> : undefined}>{languageInfo(language).nameFr}</SectionTitle>
          <ol className="space-y-2">
            {groups.map((group) => (
              <li key={group.id}>
                <GroupRow group={group} language={language} card={cardOf(group)} today={today} suggested={group === next} />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}

function GroupRow({
  group,
  language,
  card,
  today,
  suggested,
}: {
  group: PinyinGroupSummary;
  language: Language;
  card?: AlphabetCard;
  today: DateKey;
  suggested: boolean;
}) {
  const state = grammarPointState(card);
  const style = languageStyle(language);
  return (
    <Link
      href={`/pinyin/${language}/${group.id}`}
      className={`group flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors hover:bg-surface-sunk ${
        suggested ? `${style.softBg} border-transparent` : "border-line bg-surface"
      }`}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{group.title}</span>
        <span className="mt-1 block text-xs text-muted">{group.summary}</span>
        <span className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              state === "mastered" ? "bg-success-soft text-success" : state === "practised" ? `${style.softBg} ${style.text}` : "bg-surface-sunk text-ink-soft"
            }`}
          >
            {STATE_LABELS[state]}
          </span>
          {suggested && <span className={`text-[11px] font-semibold ${style.text}`}>À découvrir ensuite</span>}
          {card && <span className="text-[11px] text-muted">Révision {relativeDueLabel(card.review.dueOn, today)}</span>}
        </span>
      </span>
      <ArrowRightIcon width={16} height={16} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
