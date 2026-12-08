"use client";

import { useState, type ReactNode } from "react";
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
  onAttempt,
  onDone,
  onSubmitTest,
}: {
  items: UnitItem[];
  language: Language;
  context?(item: UnitItem): ReactNode;
  testMode?: boolean;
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

      {feedback ? (
        <div
          role="status"
          className={`space-y-3 rounded-3xl border p-5 ${feedback.verdict === "correct" ? "border-success bg-success-soft" : "border-danger bg-danger-soft"}`}
        >
          <p className="font-semibold">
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
              {feedback.comesBack && <p className="text-xs text-muted">Cette question reviendra à la fin de l’étape.</p>}
            </>
          )}
          {feedback.verdict === "correct" && <p className="text-sm">{item.explain.fr}</p>}
          {feedback.verdict === "retry" ? (
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => {
                setFeedback(null);
              }}
            >
              Réessayer
            </button>
          ) : (
            <button type="button" className={PRIMARY_BUTTON} onClick={advance}>
              Continuer
            </button>
          )}
        </div>
      ) : (
        <button type="submit" disabled={answer === null} className={PRIMARY_BUTTON}>
          {testMode ? (position + 1 >= queue.length ? "Terminer le test" : "Valider") : "Vérifier"}
        </button>
      )}
      {!feedback && wrongMark && <p className="sr-only">Les éléments faux sont marqués en pointillés.</p>}
    </form>
  );
}
