"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ListenButton, useCanHear } from "@/components/ui/listen-button";
import { CheckIcon } from "@/components/icons";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { FullScreen, GradeButtons } from "@/components/ui/full-screen";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { Figure } from "@/components/voyage/figure";
import { FIELD, QUIET_LINK } from "@/components/voyage/notebook";
import { REVIEW_MODE_LABELS } from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import {
  checkTypedAnswer,
  chooseReviewMode,
  clozeSentence,
  gradeForCheck,
  REVIEW_MODES,
  type TypedCheck,
} from "@/lib/domain/review-modes";
import { applyReview, relativeDueLabel } from "@/lib/domain/spaced-repetition";
import { stripStress } from "@/lib/domain/stress";
import type { DateKey } from "@/lib/schemas/common";
import type { ReviewGrade, ReviewMode, VocabularyItem, VocabularyList } from "@/lib/schemas/vocabulary";

const GRADES: { grade: ReviewGrade; label: string }[] = [
  { grade: "again", label: "À revoir" },
  { grade: "hard", label: "Difficile" },
  { grade: "good", label: "Bien" },
  { grade: "easy", label: "Facile" },
];

type ModeChoice = ReviewMode | "mixed";

const MODE_CHOICES: { value: ModeChoice; label: string }[] = [
  { value: "mixed", label: "Mélangé" },
  ...REVIEW_MODES.map((mode) => ({ value: mode, label: REVIEW_MODE_LABELS[mode] })),
];

const FEEDBACK: Record<TypedCheck, { text: string; tone: string }> = {
  right: { text: "Juste.", tone: "text-success" },
  close: { text: "Presque : à un accent ou une lettre près.", tone: "text-ink" },
  wrong: { text: "Ce n’est pas ça.", tone: "text-danger" },
};

/**
 * Full-screen review of the words due today, one at a time, in the mode chosen for the session or,
 * by default, a mix that depends on each word's box. `queue` is fixed when the session starts and
 * is never empty.
 */
export function ReviewSession({
  queue,
  lists,
  today,
  error,
  onReviewed,
  onClose,
}: {
  queue: VocabularyItem[];
  lists: VocabularyList[];
  today: DateKey;
  /** A grade the server refused: said here, the page behind is hidden. */
  error: string | null;
  onReviewed: (item: VocabularyItem, grade: ReviewGrade, mode: ReviewMode) => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<ModeChoice>("mixed");
  const [choosing, setChoosing] = useState(false);
  const [muted, setMuted] = useState(false);
  const item = queue[index];

  return (
    <FullScreen
      label="Révision"
      language={(item ?? queue[0]).language}
      position={index}
      total={queue.length}
      onClose={onClose}
      action={
        item && (
          <button type="button" onClick={() => setChoosing(true)} className="min-h-11 shrink-0 px-2.5 text-sm font-semibold text-ink-soft">
            Mode
          </button>
        )
      }
    >
      {error && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {item ? (
        <>
          <p className="text-center text-[13px] font-bold text-[var(--accent)]">
            {languageInfo(item.language).nameFr} · {index + 1} sur {queue.length}
          </p>
          <ReviewCard
            key={`${index}:${item.id}`}
            item={item}
            listName={lists.find((list) => list.id === item.listId)?.name}
            today={today}
            fixed={choice === "mixed" ? undefined : choice}
            muted={muted}
            onMuted={() => {
              setMuted(true);
              if (choice === "listen") setChoice("mixed");
            }}
            onGrade={(grade, mode) => {
              onReviewed(item, grade, mode);
              setIndex((i) => i + 1);
            }}
          />
        </>
      ) : (
        <ReviewDone title={`Terminé : ${queue.length} mot${queue.length > 1 ? "s" : ""} revu${queue.length > 1 ? "s" : ""}`} action="Revenir à mes mots" onClose={onClose} />
      )}
      {choosing && (
        <BottomSheet title="Façon de réviser" onClose={() => setChoosing(false)}>
          <div role="radiogroup" aria-label="Façon de réviser" className="divide-y divide-line">
            {MODE_CHOICES.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={choice === value}
                onClick={() => {
                  setChoice(value);
                  // Changing the mode gives listening another try.
                  setMuted(false);
                  setChoosing(false);
                }}
                className="flex min-h-14 w-full items-center justify-between text-left font-semibold"
              >
                {label}
                {choice === value && <CheckIcon width={22} height={22} />}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
    </FullScreen>
  );
}

/** The end of a review: Leo is happy, one way out. */
export function ReviewDone({ title, action, onClose }: { title: string; action: string; onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-6 text-center">
        <svg viewBox="-80 -170 160 175" aria-hidden="true" className="voyage-pop w-38">
          <Figure who="leo" mood="happy" />
        </svg>
        <h1 ref={heading} tabIndex={-1} className="font-serif text-[1.75rem] leading-tight font-semibold text-balance focus:outline-none">
          {title}
        </h1>
        <p className="text-sm text-ink-soft">Ils reviendront au bon moment.</p>
      </div>
      <button type="button" onClick={onClose} className={ACCENT_BUTTON}>
        {action}
      </button>
    </>
  );
}

/**
 * One word to recall. `typedOnly` (the mission's quiz) asks for the word itself, typed: never a
 * card to flip, never a translation into French. `muted`: the learner said they hear nothing, so
 * no word is asked by ear for the rest of the session.
 */
export function ReviewCard({
  item,
  listName,
  today,
  fixed,
  typedOnly = false,
  muted,
  onMuted,
  onGrade,
}: {
  item: VocabularyItem;
  listName?: string;
  today: DateKey;
  fixed?: ReviewMode;
  typedOnly?: boolean;
  muted: boolean;
  onMuted: () => void;
  onGrade: (grade: ReviewGrade, mode: ReviewMode) => void;
}) {
  const hasVoice = useCanHear(item.language);
  const canListen = hasVoice && !muted;
  // Voices load asynchronously: once the learner starts answering, the mode no longer changes.
  const [frozen, setFrozen] = useState<ReviewMode | null>(null);
  const mode = frozen ?? chooseReviewMode(item, today, { canListen, fixed, typedOnly });
  const [revealed, setRevealed] = useState(false);
  const [answer, setAnswer] = useState("");
  const [switched, setSwitched] = useState(false);
  const [result, setResult] = useState<TypedCheck | null>(null);
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (result) continueRef.current?.focus();
  }, [result]);

  const freeze = () => setFrozen(mode);
  // NFC first: accents that belong to the letter (é, ò) are kept, only a Cyrillic stress mark goes.
  const spokenTerm = stripStress(item.term.normalize("NFC"));
  const cloze = mode === "cloze" ? clozeSentence(item) : null;

  const skipListening = () => {
    setFrozen(null);
    setAnswer("");
    setSwitched(true);
    onMuted();
  };

  const check = (event: FormEvent) => {
    event.preventDefault();
    if (result) return;
    freeze();
    setResult(checkTypedAnswer(mode, item, answer));
  };

  return (
    <>
      <div className="flex min-h-44 flex-1 flex-col items-center justify-center py-6 text-center">
        {listName && <p className=" text-xs text-muted">Liste : {listName}</p>}

        {mode === "flip" || mode === "translate" ? (
          <p lang={item.language} className="mt-3 font-serif text-4xl leading-tight font-semibold text-balance wrap-anywhere">
            {item.term}
          </p>
        ) : mode === "produce" ? (
          <p className="mt-3 font-serif text-4xl leading-tight font-semibold text-balance wrap-anywhere">{item.translation}</p>
        ) : mode === "listen" ? (
          <div className="mt-4">
            <ListenButton text={spokenTerm} language={item.language} />
            {!result && (
              <button
                type="button"
                onClick={skipListening}
                className="mx-auto mt-2 block min-h-11 px-3 text-sm text-ink-soft underline underline-offset-4"
              >
                Je n’entends rien
              </button>
            )}
          </div>
        ) : (
          cloze && (
            <>
              <p lang={item.language} className="mt-4 font-serif text-2xl font-semibold text-balance">
                {cloze.before}＿＿＿{cloze.after}
              </p>
              <p className="mt-2 text-sm text-ink-soft">Indice : {item.translation}</p>
            </>
          )
        )}

        {switched && muted && !result && !revealed && (
          <p role="status" className="mt-4 text-sm text-ink-soft">
            Plus d’écoute pour cette session. Vérifie le volume et le mode silencieux de ton téléphone.
          </p>
        )}

        {mode === "flip" && revealed && (
          <>
            <div className="mt-4">
              <ListenButton text={spokenTerm} language={item.language} />
            </div>
            <div className="mt-4 space-y-1.5" aria-live="polite">
              <Details item={item} showTranslation />
            </div>
          </>
        )}
        {mode !== "flip" && result && (
          <div className="mt-4 space-y-1.5" aria-live="polite">
            <p className={`font-semibold ${FEEDBACK[result].tone}`}>{FEEDBACK[result].text}</p>
            <p lang={mode === "translate" ? "fr" : item.language} className="text-lg">
              {mode === "translate" ? item.translation : item.term}
            </p>
            {/* By ear, the button is already above. */}
            {mode !== "listen" && (
              <div className="py-1.5">
                <ListenButton text={spokenTerm} language={item.language} />
              </div>
            )}
            <Details item={item} showTranslation={mode !== "translate" && mode !== "produce"} />
          </div>
        )}
      </div>

      {mode === "flip" ? (
        revealed ? (
          <GradeButtons
            grades={GRADES.map(({ grade, label }) => ({ grade, label, due: relativeDueLabel(applyReview(item.review, grade, today).dueOn, today) }))}
            onGrade={(grade) => onGrade(grade, mode)}
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              freeze();
              setRevealed(true);
            }}
            className={ACCENT_BUTTON}
          >
            Afficher la réponse
          </button>
        )
      ) : result ? (
        <div className="space-y-2">
          <button
            ref={continueRef}
            type="button"
            onClick={() => onGrade(gradeForCheck(result), mode)}
            className={ACCENT_BUTTON}
          >
            Continuer
          </button>
          <button
            type="button"
            onClick={() => onGrade(result === "right" ? "easy" : "good", mode)}
            className={QUIET_LINK}
          >
            {result === "right" ? "Trop facile" : "J’avais bon"}
          </button>
        </div>
      ) : (
        <form onSubmit={check} className="space-y-2">
          <input
            type="text"
            value={answer}
            onChange={(event) => {
              freeze();
              setAnswer(event.target.value);
            }}
            lang={mode === "translate" ? "fr" : item.language}
            aria-label={mode === "translate" ? "Traduction en français" : "Ta réponse"}
            placeholder={mode === "translate" ? "La traduction en français" : "Écris le mot"}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className={FIELD}
          />
          <button type="submit" className={ACCENT_BUTTON}>
            Vérifier
          </button>
        </form>
      )}
    </>
  );
}

/** What is shown under the answer: the meaning, the definition and the example. */
function Details({ item, showTranslation }: { item: VocabularyItem; showTranslation: boolean }) {
  return (
    <>
      {showTranslation && <p className="text-lg">{item.translation}</p>}
      {item.definition && (
        <p lang={item.language} className="text-sm text-ink-soft">
          {item.definition}
        </p>
      )}
      {item.example && (
        <p lang={item.language} className="font-serif-italic text-[15px] text-ink-soft italic">
          {item.example}
        </p>
      )}
    </>
  );
}
