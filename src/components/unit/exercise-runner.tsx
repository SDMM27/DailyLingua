"use client";

import { useCallback, useState, type ReactNode } from "react";
import { expectedText, gradeUnitItem, type UnitAttempt } from "@/lib/domain/units";
import type { Language } from "@/lib/schemas/common";
import type { UnitItem } from "@/lib/schemas/unit";
import { ItemView, KIND_LABELS, PRIMARY_BUTTON } from "./item-view";

type Verdict = "correct" | "retry" | "wrong";

/**
 * Runs the items of a step one at a time (rule of the rewrite): a first wrong try offers « Réessayer » without the
 * answer; a second shows the answer and the explanation, and the item comes back once at the end of the step.
 * `testMode`: no feedback, one try each, the answers go to `onSubmitTest` (graded on the server).
 */
export function ExerciseRunner({
  items,
  language,
  context,
  testMode = false,
  single = false,
  onAttempt,
  onDone,
  onSubmitTest,
}: {
  items: UnitItem[];
  language: Language;
  context?(item: UnitItem): ReactNode;
  testMode?: boolean;
  /** One exercise on its own, outside a step (public page). */
  single?: boolean;
  onAttempt?(attempt: UnitAttempt): void;
  onDone?(): void;
  onSubmitTest?(answers: { itemId: string; answer: string }[]): void;
}) {
  const [queue, setQueue] = useState(() => items.map((item) => item.id));
  const [position, setPosition] = useState(0);
  const [tries, setTries] = useState<Record<string, number>>({});
  const [round, setRound] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ verdict: Verdict; nearMiss: boolean; comesBack: boolean } | null>(null);
  // The feedback sheet covers the bottom of the page: the same height is added below, to scroll clear of it.
  const [sheetHeight, setSheetHeight] = useState(0);
  const measureSheet = useCallback((sheet: HTMLDivElement | null) => {
    if (sheet) setSheetHeight(sheet.offsetHeight);
  }, []);
  const [wrongMark, setWrongMark] = useState(false);
  const [testAnswers, setTestAnswers] = useState<{ itemId: string; answer: string }[]>([]);

  const item = items.find((entry) => entry.id === queue[position]);
  if (!item) return null;
  const tryNumber = (tries[item.id] ?? 0) + 1;

  function advance() {
    setFeedback(null);
    setWrongMark(false);
    setAnswer(null);
    setRound((value) => value + 1);
    if (position + 1 >= queue.length) onDone?.();
    else setPosition(position + 1);
  }

  function submit() {
    if (!item || answer === null || feedback) return;
    if (testMode) {
      const all = [...testAnswers, { itemId: item.id, answer }];
      setTestAnswers(all);
      if (position + 1 >= queue.length) onSubmitTest?.(all);
      else advance();
      return;
    }
    const grade = gradeUnitItem(language, item, answer);
    onAttempt?.({ itemId: item.id, correct: grade.correct });
    setTries((previous) => ({ ...previous, [item.id]: tryNumber }));
    if (grade.correct) setFeedback({ verdict: "correct", nearMiss: grade.nearMiss, comesBack: false });
    else if (tryNumber === 1) {
      setWrongMark(true);
      setFeedback({ verdict: "retry", nearMiss: false, comesBack: false });
    } else {
      const again = tryNumber === 2;
      if (again) setQueue((previous) => [...previous, item.id]);
      setFeedback({ verdict: "wrong", nearMiss: false, comesBack: again });
    }
  }

  const expected = expectedText(item);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="space-y-6"
    >
      <div inert={feedback !== null} className="space-y-5">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
          {KIND_LABELS[item.kind]} · {position + 1}/{queue.length}
        </p>
        {context?.(item)}
        <ItemView key={`${item.id}:${round}`} item={item} language={language} locked={feedback !== null} wrong={wrongMark && feedback === null} onAnswer={setAnswer} />
      </div>

      {feedback && <div aria-hidden style={{ height: sheetHeight }} />}
      {feedback ? (
        <div
          ref={measureSheet}
          role="status"
          className={`voyage-sheet pb-safe fixed inset-x-0 bottom-0 z-40 mx-auto max-h-[80dvh] max-w-3xl overflow-y-auto rounded-t-[1.75rem] border-t-2 shadow-[0_-12px_32px_-16px_rgba(0,0,0,0.35)] ${feedback.verdict === "correct" ? "border-success bg-success-soft" : "border-danger bg-danger-soft"}`}
        >
          <div className="space-y-3 p-5">
          <p className="font-serif text-2xl font-semibold">
            {feedback.verdict === "correct" ? "Bravo !" : feedback.verdict === "retry" ? "Pas tout à fait. Essaie encore." : "Ce n’est pas ça."}
          </p>
          {feedback.nearMiss && expected && (
            <p className="text-sm">
              Attention aux accents : <span lang={language} className="font-semibold">{expected}</span>
            </p>
          )}
          {feedback.verdict === "wrong" && (
            <>
              {expected && (
                <p className="text-sm whitespace-pre-line">
                  Réponse : <span lang={language} className="font-semibold">{expected}</span>
                </p>
              )}
              <p className="text-sm">{item.explain.fr}</p>
              {feedback.comesBack && <p className="text-xs text-muted">{single ? "On la refait ensemble." : "Cette question reviendra à la fin de l’étape."}</p>}
            </>
          )}
          {feedback.verdict === "correct" && <p className="text-sm">{item.explain.fr}</p>}
          {feedback.verdict === "retry" ? (
            <button
              type="button"
              autoFocus
              className={PRIMARY_BUTTON}
              onClick={() => {
                setFeedback(null);
              }}
            >
              Réessayer
            </button>
          ) : (
            <button type="button" autoFocus className={PRIMARY_BUTTON} onClick={advance}>
              Continuer
            </button>
          )}
          </div>
        </div>
      ) : (
        <div className="sticky bottom-0 z-10 -mx-4 bg-paper/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button type="submit" disabled={answer === null} className={PRIMARY_BUTTON}>
          {testMode ? (position + 1 >= queue.length ? "Terminer le test" : "Valider") : "Vérifier"}
        </button>
        </div>
      )}
      {!feedback && wrongMark && <p className="sr-only">Les éléments faux sont marqués en pointillés.</p>}
    </form>
  );
}
