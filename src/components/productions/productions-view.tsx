"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRightIcon, CardsIcon, ExternalIcon } from "@/components/icons";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { accentVars } from "@/components/ui/language-style";
import { useScreen } from "@/components/ui/use-screen";
import { TappableText, WordLookupProvider } from "@/components/vocabulary/word-lookup";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { ActionRow, BackButton, BackLink, Fold, NotebookTitle, QUIET_LINK } from "@/components/voyage/notebook";
import { correctedParts } from "@/lib/domain/corrected-text";
import { formatLongDate } from "@/lib/domain/dates";
import type { GrammarSuggestion } from "@/lib/domain/grammar-suggestions";
import { productionStats } from "@/lib/domain/production-stats";
import { dueItems } from "@/lib/domain/spaced-repetition";
import type { DateKey, Language } from "@/lib/schemas/common";
import type { CorrectionCard } from "@/lib/schemas/correction-card";
import type { ProductionEntry } from "@/lib/schemas/production";
import {
  CORRECTION_CATEGORY_LABELS,
  WRITING_CRITERIA,
  WRITING_CRITERION_LABELS,
  WRITING_FEEDBACK_LIMITS,
  type WritingFeedback,
} from "@/lib/schemas/writing-feedback";
import { AddCorrectionCardButton } from "./add-correction-card-button";
import { CorrectionReview } from "./correction-review";
import { ProductionStatsPanel } from "./production-stats-panel";

/** The screens of the page, as in the address (`?vue=`); "" is the list of texts. */
const ERRORS = "erreurs";
const TEXT = "texte:";
const WHY = "corrections:";

/** Texts shown before the fold. */
const SHOWN = 3;

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * "Mes textes": what was written in one language, then one text with its correction, then its
 * corrections one at a time. The errors kept for review are a screen of their own. `persist` is
 * false in the demo, where nothing can be saved.
 */
export function ProductionsView({
  entries,
  cards: savedCards,
  languages,
  language,
  initialScreen = "",
  today,
  persist,
  grammarSuggestions = {},
}: {
  entries: ProductionEntry[];
  cards: CorrectionCard[];
  languages: Language[];
  /** The language shown. */
  language: Language;
  initialScreen?: string;
  today: DateKey;
  persist: boolean;
  /** Grammar points suggested by the errors, per language (languages without a course are absent). */
  grammarSuggestions?: Partial<Record<Language, GrammarSuggestion[]>>;
}) {
  const { screen, open, back } = useScreen(initialScreen);
  const [cards, setCards] = useState(savedCards);
  // The server sends the list again when a correction is kept or removed.
  const [seen, setSeen] = useState(savedCards);
  if (seen !== savedCards) {
    setSeen(savedCards);
    setCards(savedCards);
  }
  /** Corrections kept during this visit, as « session:index ». */
  const [kept, setKept] = useState<readonly string[]>([]);

  const entry = entries.find((e) => screen === TEXT + e.sessionId || screen === WHY + e.sessionId);
  const feedback = entry?.feedback;
  const shown = entry?.language ?? language;

  return (
    <WordLookupProvider enabled={persist}>
      <div className="voyage space-y-6" style={accentVars(shown)}>
        {entry && feedback && feedback.corrections.length > 0 && screen.startsWith(WHY) ? (
          <Corrections
            key={entry.sessionId}
            entry={entry}
            feedback={feedback}
            persist={persist}
            isKept={(i) => entry.cardIndexes.includes(i) || kept.includes(`${entry.sessionId}:${i}`)}
            onKept={(i) => setKept((list) => [...list, `${entry.sessionId}:${i}`])}
            onBack={() => back(TEXT + entry.sessionId)}
          />
        ) : entry ? (
          <TextScreen
            key={entry.sessionId}
            entry={entry}
            entries={entries}
            today={today}
            suggestions={grammarSuggestions[entry.language] ?? []}
            onWhy={() => open(WHY + entry.sessionId)}
            onBack={() => back()}
          />
        ) : screen === ERRORS ? (
          <>
            <div>
              <BackButton label="Mes textes" onClick={() => back()} />
              <NotebookTitle>Mes erreurs</NotebookTitle>
            </div>
            <CorrectionReview
              cards={cards}
              setCards={setCards}
              // It can be kept again from its text.
              onRemoved={(card) => setKept((list) => list.filter((k) => k !== `${card.sessionId}:${card.correctionIndex}`))}
              language={language}
              today={today}
              persist={persist}
            />
          </>
        ) : (
          <TextList
            entries={entries.filter((e) => e.language === language)}
            errors={cards.filter((c) => c.language === language)}
            languages={languages}
            language={language}
            today={today}
            onOpen={(id) => open(TEXT + id)}
            onErrors={() => open(ERRORS)}
          />
        )}
      </div>
    </WordLookupProvider>
  );
}

function TextList({
  entries,
  errors,
  languages,
  language,
  today,
  onOpen,
  onErrors,
}: {
  entries: ProductionEntry[];
  errors: CorrectionCard[];
  languages: Language[];
  language: Language;
  today: DateKey;
  onOpen: (sessionId: string) => void;
  onErrors: () => void;
}) {
  const due = dueItems(errors, today).length;
  const list = (some: ProductionEntry[]) => (
    <ul className="space-y-3">
      {some.map((entry) => (
        <li key={entry.sessionId}>
          <TextCard entry={entry} onOpen={() => onOpen(entry.sessionId)} />
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div>
        <BackLink href={`/moi?langue=${language}`} label="Moi" />
        <NotebookTitle>Mes textes</NotebookTitle>
      </div>
      <LanguageSwitch page="/productions" languages={languages} active={language} />
      {entries.length === 0 ? (
        <>
          <p className="rounded-[20px] bg-surface-sunk p-4.5">
            Aucun texte pour l’instant. À la fin d’une quête, écris quelques phrases : tu les retrouveras ici, corrigées.
          </p>
          <Link href={`/?langue=${language}`} className={ACCENT_BUTTON}>
            Aller à ma quête
          </Link>
        </>
      ) : (
        <>
          {list(entries.slice(0, SHOWN))}
          <button type="button" onClick={() => onOpen(entries[0].sessionId)} className={ACCENT_BUTTON}>
            Ouvrir le dernier
          </button>
          {entries.length > SHOWN && <Fold summary={`Mes textes plus anciens (${entries.length - SHOWN})`}>{list(entries.slice(SHOWN))}</Fold>}
        </>
      )}
      {errors.length > 0 && (
        <ActionRow icon={CardsIcon} title="Revoir mes erreurs" hint={due > 0 ? `${due} à revoir aujourd’hui` : "Rien à revoir aujourd’hui"} onClick={onErrors} />
      )}
    </>
  );
}

function TextCard({ entry, onOpen }: { entry: ProductionEntry; onOpen: () => void }) {
  const fixes = entry.feedback?.corrections.length;
  const state = fixes === undefined ? "Sans correction" : fixes === 0 ? "Aucune erreur" : plural(fixes, "correction");
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 rounded-[20px] border border-line bg-surface p-4.5 text-left">
      <span className="min-w-0 flex-1 space-y-1.5">
        <span className="block text-[13px] font-bold text-[var(--accent)] first-letter:uppercase">{formatLongDate(entry.date)}</span>
        <span lang={entry.language} className="line-clamp-3 font-serif text-[17px] leading-relaxed wrap-anywhere">
          {entry.body}
        </span>
        <span className="block text-sm text-ink-soft">
          {state}, sur « <span lang={entry.language}>{entry.title}</span> »
        </span>
      </span>
      <ArrowRightIcon width={16} height={16} className="shrink-0 text-muted" />
    </button>
  );
}

type Version = "mine" | "corrected" | "native";

function TextScreen({
  entry,
  entries,
  today,
  suggestions,
  onWhy,
  onBack,
}: {
  entry: ProductionEntry;
  entries: ProductionEntry[];
  today: DateKey;
  suggestions: GrammarSuggestion[];
  onWhy: () => void;
  onBack: () => void;
}) {
  const { feedback, language } = entry;
  const [version, setVersion] = useState<Version>(feedback ? "corrected" : "mine");
  const [scores, setScores] = useState(false);
  const versions: { value: Version; label: string }[] = [
    { value: "mine", label: "Mon texte" },
    { value: "corrected", label: "Corrigé" },
    ...(feedback?.nativeVersion ? [{ value: "native" as const, label: "Naturel" }] : []),
  ];
  const fixes = feedback?.corrections.length ?? 0;

  return (
    <>
      <div>
        <BackButton label="Mes textes" onClick={onBack} />
        <p className="text-[13px] font-bold text-[var(--accent)] first-letter:uppercase">{formatLongDate(entry.date)}</p>
        <NotebookTitle lang={language}>{entry.title}</NotebookTitle>
        <a href={entry.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-soft underline underline-offset-4">
          Voir l’original : {entry.sourceName}
          <ExternalIcon width={14} height={14} />
        </a>
        {entry.task && (
          <p lang={language} className="text-ink-soft">
            {entry.task}
          </p>
        )}
      </div>

      {feedback && (
        <div role="group" aria-label="Version du texte" className="flex gap-1 rounded-2xl bg-surface-sunk p-1">
          {versions.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={version === value}
              onClick={() => setVersion(value)}
              className={`min-h-11 flex-1 rounded-xl px-2 text-[15px] font-semibold ${version === value ? "bg-surface shadow-sm" : "text-ink-soft"}`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      <p
        lang={language}
        aria-live="polite"
        className="rounded-[6px_18px_18px_6px] border border-l-4 border-line border-l-[var(--accent)] bg-surface px-4.5 py-4 font-serif text-lg leading-loose whitespace-pre-wrap wrap-anywhere [border-left-style:double]"
      >
        {version === "native" && feedback?.nativeVersion ? (
          <TappableText language={language} text={feedback.nativeVersion} />
        ) : version === "corrected" && feedback ? (
          correctedParts(entry.body, feedback.corrections).map((part, i) =>
            part.correction === undefined ? (
              <span key={i}>{part.text}</span>
            ) : (
              <mark key={i} className="rounded bg-success-soft px-0.5 font-semibold text-success">
                {part.text}
              </mark>
            ),
          )
        ) : (
          entry.body
        )}
      </p>

      {feedback ? (
        <>
          <p>{feedback.strength}</p>
          {fixes > 0 && (
            <button type="button" onClick={onWhy} className={ACCENT_BUTTON}>
              {fixes > 1 ? `Comprendre les ${fixes} corrections` : "Comprendre la correction"}
            </button>
          )}
          <button type="button" onClick={() => setScores(true)} className={QUIET_LINK}>
            Comment je m’en sors
          </button>
        </>
      ) : (
        <p className="rounded-[20px] bg-surface-sunk p-4.5">Ce texte n’a pas été corrigé.</p>
      )}

      {scores && feedback && (
        <BottomSheet title="Comment je m’en sors" onClose={() => setScores(false)}>
          <ul className="divide-y divide-line">
            {WRITING_CRITERIA.map((criterion) => (
              <li key={criterion} className="py-3">
                <span className="block font-semibold">
                  {WRITING_CRITERION_LABELS[criterion]} : {feedback.scores[criterion].score} sur {WRITING_FEEDBACK_LIMITS.score.max}
                </span>
                <span className="block text-sm text-ink-soft">{feedback.scores[criterion].comment}</span>
              </li>
            ))}
          </ul>
          <ProductionStatsPanel language={language} stats={productionStats(entries, today, language)[0]} suggestions={suggestions} />
          <p className="text-sm text-ink-soft">
            Les notes viennent de la correction automatique de ce texte, qui peut se tromper. Elles indiquent une tendance, pas un niveau officiel.
          </p>
        </BottomSheet>
      )}
    </>
  );
}

/** The corrections of one text, one per screen. */
function Corrections({
  entry,
  feedback,
  persist,
  isKept,
  onKept,
  onBack,
}: {
  entry: ProductionEntry;
  feedback: WritingFeedback;
  persist: boolean;
  isKept: (index: number) => boolean;
  onKept: (index: number) => void;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(0);
  const { corrections } = feedback;
  const correction = corrections[index];
  const kept = isKept(index);
  return (
    <>
      <div>
        <BackButton label="Mon texte" onClick={onBack} />
        <p role="status" className="text-[13px] font-bold text-[var(--accent)]">
          Correction {index + 1} sur {corrections.length}
        </p>
        <NotebookTitle>{correction.category ? CORRECTION_CATEGORY_LABELS[correction.category] : "Correction"}</NotebookTitle>
      </div>
      <div key={index} className="voyage-step space-y-3 rounded-[20px] border border-line bg-surface p-4.5">
        <p lang={entry.language} className="font-serif text-xl leading-relaxed text-ink-soft line-through decoration-danger wrap-anywhere">
          {correction.original}
        </p>
        <p lang={entry.language} className="font-serif text-xl leading-relaxed font-semibold text-success wrap-anywhere">
          <span className="sr-only">Corrigé en : </span>
          <TappableText language={entry.language} text={correction.corrected} />
        </p>
        <p>{correction.explanation}</p>
      </div>
      {(kept || persist) && (
        <AddCorrectionCardButton key={`keep-${index}`} sessionId={entry.sessionId} correctionIndex={index} added={kept} onAdded={() => onKept(index)} />
      )}
      <div>
        {index < corrections.length - 1 ? (
          <button type="button" onClick={() => setIndex(index + 1)} className={ACCENT_BUTTON}>
            Correction suivante
          </button>
        ) : (
          <button type="button" onClick={onBack} className={ACCENT_BUTTON}>
            J’ai compris
          </button>
        )}
        {index > 0 && (
          <button type="button" onClick={() => setIndex(index - 1)} className={`${QUIET_LINK} mt-2`}>
            Précédente
          </button>
        )}
      </div>
      <p className="text-sm text-ink-soft">Correction rédigée par une IA : elle peut contenir des erreurs.</p>
    </>
  );
}
