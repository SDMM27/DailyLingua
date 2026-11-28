"use client";

import { gradeTyped } from "@dailylingua/core";
import { grammarSheetPassed } from "@dailylingua/content";
import type { GrammarExercise, GrammarPoint } from "@dailylingua/schemas";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { finishSheetAction } from "@/app/actions/grammar";
import { Button, buttonClass } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";

type Feedback = { correct: boolean; almost: string | null; expected: string; explanation: string; picked: number | null };
type Saving = "idle" | "saving" | "done" | "error";

const CHOICE = "flex min-h-11 w-full items-center rounded-xl border px-4 py-3 text-start text-base font-semibold";

/** What the learner is shown as the right answer. */
function expectedOf(exercise: GrammarExercise): string {
  return exercise.type === "choose" ? exercise.options[exercise.answer]! : exercise.answers[0]!;
}

/**
 * A sheet, one step at a time (client state): step 0 is the rule (a real table when the point has one) and the examples,
 * then one exercise per step with a progress bar, a right or wrong mark and « Continuer », then the end screen. Reaching
 * the end records the sheet (it becomes a review card); nothing is shown but that fact.
 */
export function LessonStepper({ point, language, nextSheet, listHref, aiReviewed }: {
  point: GrammarPoint;
  language: string;
  nextSheet: { title: string; href: string } | null;
  listHref: string;
  aiReviewed: boolean;
}) {
  const t = useTranslations("grammar.sheet");
  const ta = useTranslations("grammar");
  const exercises = point.exercises;
  const total = exercises.length;
  const [step, setStep] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [typed, setTyped] = useState("");
  const [correct, setCorrect] = useState(0);
  const [saving, setSaving] = useState<Saving>("idle");
  const [created, setCreated] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Each step starts at its title, so that a screen reader and the keyboard follow the learner.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const done = step > total;
  const passed = grammarSheetPassed(correct, total);

  function restart() {
    setCorrect(0);
    setSaving("idle");
    setStep(1);
  }
  const exercise = step >= 1 && step <= total ? exercises[step - 1]! : null;

  async function save() {
    setSaving("saving");
    const result = await finishSheetAction({ pointId: point.id });
    if (result.ok) setCreated(result.created);
    setSaving(result.ok ? "done" : "error");
  }

  function answer(given: string | number, current: GrammarExercise) {
    if (feedback) return;
    let right: boolean;
    let almost: string | null = null;
    if (current.type === "choose") {
      right = given === current.answer;
    } else {
      const graded = gradeTyped({ language, kind: current.type === "fill" ? "cloze" : "transform", answer: String(given), accept: current.answers });
      right = graded.correct;
      almost = graded.verdict === "almost" ? graded.shown : null;
    }
    if (right) setCorrect((count) => count + 1);
    setFeedback({ correct: right, almost, expected: expectedOf(current), explanation: current.explanation, picked: typeof given === "number" ? given : null });
  }

  function next() {
    setFeedback(null);
    setTyped("");
    setStep(step + 1);
    if (step === total && grammarSheetPassed(correct, total)) void save();
  }

  function submit(event: FormEvent<HTMLFormElement>, current: GrammarExercise) {
    event.preventDefault();
    if (typed.trim() !== "") answer(typed, current);
  }

  return (
    <article className="space-y-6">
      {step >= 1 && !done && (
        <ProgressBar label={t("progressLabel")} value={step - 1 + (feedback ? 1 : 0)} max={total} valueText={t("step", { current: step, total })} />
      )}

      {step === 0 && (
        <>
          <header className="space-y-1">
            <p className="meta">{t("level", { level: point.level })}</p>
            <h1 ref={heading} tabIndex={-1} className="sd-display text-3xl outline-none">{point.title}</h1>
            {aiReviewed && <p className="text-sm text-muted">{ta("aiNotice")}</p>}
          </header>
          <section aria-labelledby="sheet-rule" className="space-y-3 rounded-card border border-line bg-surface p-4">
            <h2 id="sheet-rule" className="meta">{t("ruleTitle")}</h2>
            {point.rule.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {point.table && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-start text-base">
                  {point.table.caption && <caption className="pb-2 text-start text-sm text-muted">{point.table.caption}</caption>}
                  <thead>
                    <tr>
                      {point.table.headers.map((header) => (
                        <th key={header} scope="col" className="border-b border-line px-2 py-2 text-start font-semibold">{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {point.table.rows.map((row) => (
                      <tr key={row.join("|")}>
                        {row.map((cell, index) => (
                          <td key={`${index}-${cell}`} className="border-b border-line px-2 py-2">{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section aria-labelledby="sheet-examples" className="space-y-3">
            <h2 id="sheet-examples" className="meta">{t("examplesTitle")}</h2>
            <ul className="space-y-3">
              {point.examples.map((example) => (
                <li key={example.text} className="rounded-card border border-line p-4">
                  <p lang={language} className="text-lg font-semibold">{example.text}</p>
                  <p className="text-muted">{example.translation}</p>
                  {example.note && <p className="mt-1 text-sm">{example.note}</p>}
                </li>
              ))}
            </ul>
          </section>
          <Button onClick={() => setStep(1)}>{t("startExercises")}</Button>
        </>
      )}

      {exercise && (
        <section aria-labelledby="sheet-step" className="space-y-4">
          <h1 id="sheet-step" ref={heading} tabIndex={-1} className="sd-display text-2xl outline-none">
            {exercise.type === "transform" ? exercise.instruction : t("step", { current: step, total })}
          </h1>
          {exercise.type === "transform" ? (
            <p>
              <span className="meta">{t("transformSource")}</span>
              <span lang={language} className="mt-1 block text-lg font-semibold">{exercise.source}</span>
            </p>
          ) : (
            <p lang={language} className="text-lg font-semibold">{exercise.prompt}</p>
          )}

          {exercise.type === "choose" ? (
            <ul className="space-y-2">
              {exercise.options.map((option, index) => {
                const isAnswer = feedback !== null && index === exercise.answer;
                const isWrongPick = feedback !== null && !feedback.correct && index === feedback.picked;
                return (
                  <li key={option}>
                    <button
                      type="button"
                      lang={language}
                      disabled={feedback !== null}
                      onClick={() => answer(index, exercise)}
                      className={`${CHOICE} ${isAnswer ? "border-success bg-success-soft" : isWrongPick ? "border-error" : "border-line bg-surface"}`}
                    >
                      {option}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <form onSubmit={(event) => submit(event, exercise)} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-sm text-muted">{t("answerLabel")}{exercise.type === "fill" && exercise.hint ? ` (${exercise.hint})` : ""}</span>
                <input
                  type="text"
                  lang={language}
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  disabled={feedback !== null}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  autoComplete="off"
                  className="min-h-11 w-full rounded-xl border border-line bg-bg px-4 text-base"
                />
              </label>
              {!feedback && <Button type="submit" disabled={typed.trim() === ""}>{t("check")}</Button>}
            </form>
          )}

          <div aria-live="polite" className="space-y-3">
            {feedback && (
              <div className={`space-y-1 rounded-card border p-4 ${feedback.correct ? "border-success bg-success-soft" : "border-error"}`}>
                <p className="font-semibold">
                  <span aria-hidden="true">{feedback.correct ? "✓ " : "✗ "}</span>
                  {feedback.correct ? (feedback.almost ? t("almost", { answer: feedback.almost }) : t("correct")) : t("wrong")}
                </p>
                {!feedback.correct && <p lang={language} className="font-semibold">{t("expected", { answer: feedback.expected })}</p>}
                <p className="text-sm">{feedback.explanation}</p>
              </div>
            )}
          </div>
          {feedback && <Button onClick={next}>{t("next")}</Button>}
        </section>
      )}

      {done && (
        <section aria-labelledby="sheet-done" className="space-y-4">
          <h1 id="sheet-done" ref={heading} tabIndex={-1} className="sd-display text-3xl outline-none">{t(passed ? "doneTitle" : "notPassedTitle")}</h1>
          <p className="text-muted">{t("score", { correct, total })}</p>
          <div aria-live="polite">
            {!passed && <p className="font-semibold">{t("notPassed", { correct, total })}</p>}
            {passed && saving === "saving" && <p>{t("saving")}</p>}
            {passed && saving === "done" && <p className="font-semibold">{created ? t("doneCreated") : t("doneAlready")}</p>}
            {passed && saving === "error" && <p role="alert" className="text-error">{t("saveError")}</p>}
          </div>
          {!passed && <Button onClick={restart}>{t("restart")}</Button>}
          {passed && saving === "error" && <Button variant="secondary" onClick={() => void save()}>{t("retry")}</Button>}
          {passed && nextSheet && <Link href={nextSheet.href} className={buttonClass("primary")}>{t("nextSheet", { title: nextSheet.title })}</Link>}
          <Link href={listHref} className={buttonClass(passed && nextSheet ? "ghost" : !passed ? "secondary" : "primary")}>{t("toList")}</Link>
        </section>
      )}
    </article>
  );
}
