"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { markLettersSeenAction } from "@/app/actions/grammar";
import { Button, buttonClass } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { PracticeQuestion } from "@/lib/alphabet/letters";

type Saving = "idle" | "saving" | "done" | "error";

/**
 * A practice of a few letters: a big letter, a choice of readings, a progress bar over the letters. Reaching the end marks
 * the letters as seen, then offers the way back to the grid. The result is announced in a polite live region.
 */
export function LetterPractice({ questions, language }: { questions: readonly PracticeQuestion[]; language: string }) {
  const t = useTranslations("alphabet");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const [recognised, setRecognised] = useState<string[]>([]);
  const [saving, setSaving] = useState<Saving>("idle");
  const heading = useRef<HTMLHeadingElement>(null);
  const total = questions.length;
  const done = index >= total;
  const question = done ? null : questions[index]!;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [index]);

  // Only the letters recognised count as seen: a wrong answer does not put a letter into review.
  async function save(letters: string[]) {
    if (letters.length === 0) return;
    setSaving("saving");
    const result = await markLettersSeenAction({ letters });
    setSaving(result.ok ? "done" : "error");
  }

  function pick(option: number, current: PracticeQuestion) {
    if (picked !== null) return;
    setPicked(option);
    if (option === current.answer) {
      setCorrect((count) => count + 1);
      setRecognised((keys) => [...keys, current.key]);
    }
  }

  function next() {
    setPicked(null);
    setIndex(index + 1);
    if (index + 1 >= total) void save(recognised);
  }

  if (done) {
    return (
      <section aria-labelledby="practice-done" className="space-y-4">
        <h1 id="practice-done" ref={heading} tabIndex={-1} className="sd-display text-3xl outline-none">{t("doneTitle")}</h1>
        <p className="text-muted">{t("doneBody", { correct, total })}</p>
        <div aria-live="polite">
          {saving === "saving" && <p>{t("saving")}</p>}
          {saving === "error" && <p role="alert" className="text-error">{t("saveError")}</p>}
        </div>
        {saving === "error" && <Button variant="secondary" onClick={() => void save(recognised)}>{t("retry")}</Button>}
        <Link href="/alphabet" className={buttonClass("primary")}>{t("back")}</Link>
      </section>
    );
  }

  const q = question!;
  const answered = picked !== null;
  const right = picked === q.answer;
  return (
    <section aria-labelledby="practice-title" className="space-y-5">
      <ProgressBar label={t("progressAria")} value={index + (answered ? 1 : 0)} max={total} valueText={t("step", { current: index + 1, total })} />
      <h1 id="practice-title" ref={heading} tabIndex={-1} className="sr-only">{t("question")}</h1>
      <p aria-hidden="true" className="text-muted">{t("step", { current: index + 1, total })}</p>
      <p lang={language} className="sd-display py-4 text-center text-8xl">{q.shown}</p>
      <p className="text-center text-muted">{t("question")}</p>
      <ul aria-label={t("options")} className="space-y-2">
        {q.options.map((option, optionIndex) => (
          <li key={option}>
            <button
              type="button"
              disabled={answered}
              onClick={() => pick(optionIndex, q)}
              className={`flex min-h-11 w-full items-center justify-center rounded-xl border px-4 py-3 text-lg font-semibold ${answered && optionIndex === q.answer ? "border-success bg-success-soft" : answered && optionIndex === picked ? "border-error" : "border-line bg-surface"}`}
            >
              {option}
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite">
        {answered && (
          <p className={`font-semibold ${right ? "text-success" : "text-error"}`}>
            <span aria-hidden="true">{right ? "✓ " : "✗ "}</span>
            {right ? t("right") : t("wrong", { answer: q.options[q.answer]! })}
          </p>
        )}
      </div>
      {answered && <Button onClick={next}>{index + 1 >= total ? t("finish") : t("next")}</Button>}
    </section>
  );
}
