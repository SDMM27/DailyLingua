"use client";

import { useState } from "react";
import { saveLessonFeedback } from "@/app/actions/lesson";
import { callAction } from "@/components/app-update/call-action";
import type { LessonFeedback } from "@/lib/schemas/custom-lesson";

const CHOICES: { value: LessonFeedback; label: string; answer: string }[] = [
  { value: "more", label: "Encore comme ça", answer: "Noté, tu en verras d’autres de cette veine." },
  { value: "not_for_me", label: "Pas pour moi", answer: "Noté, on s’en éloigne. Ton étagère ne change pas." },
];

/** One tap at the end of a lesson, that guides the next ideas. */
export function LessonFeedbackBar({ id, initial, canSave }: { id: string; initial: LessonFeedback | null; canSave: boolean }) {
  const [chosen, setChosen] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function choose(value: LessonFeedback) {
    const before = chosen;
    setChosen(value);
    setError(null);
    if (!canSave) return;
    const result = await callAction(() => saveLessonFeedback({ id, feedback: value }), { timeoutMs: 15_000 });
    if (result.ok) return;
    setChosen(before);
    setError(result.error);
  }

  return (
    <div className="mt-12">
      <h3 id="lesson-feedback" className="mb-4 font-serif text-xl font-semibold">
        Une autre dans ce goût-là ?
      </h3>
      <div role="group" aria-labelledby="lesson-feedback" className="flex gap-1 rounded-full border border-line bg-surface p-1">
        {CHOICES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={chosen === value}
            onClick={() => choose(value)}
            className={`min-h-12 flex-1 rounded-full px-2 text-[15px] font-semibold ${chosen === value ? "bg-ink text-paper" : ""}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 min-h-6 text-center text-sm text-muted">
        {!error && CHOICES.find(({ value }) => value === chosen)?.answer}
      </p>
      <p role="alert" className="text-center text-sm text-danger empty:hidden">
        {error}
      </p>
    </div>
  );
}
