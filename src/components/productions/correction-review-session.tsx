"use client";

import { useState } from "react";
import { FullScreen, GradeButtons } from "@/components/ui/full-screen";
import { ReviewDone } from "@/components/vocabulary/review-session";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { FIELD } from "@/components/voyage/notebook";
import { applyReview, relativeDueLabel } from "@/lib/domain/spaced-repetition";
import type { DateKey } from "@/lib/schemas/common";
import type { CorrectionCard } from "@/lib/schemas/correction-card";
import type { ReviewGrade } from "@/lib/schemas/vocabulary";
import { CORRECTION_CATEGORY_LABELS } from "@/lib/schemas/writing-feedback";

const GRADES: { grade: ReviewGrade; label: string }[] = [
  { grade: "again", label: "À revoir" },
  { grade: "hard", label: "Difficile" },
  { grade: "good", label: "Bien" },
  { grade: "easy", label: "Facile" },
];

/**
 * Full-screen review of the correction cards due today: the faulty passage is shown, the learner may
 * write their own version (not graded, not saved), then sees the correction and grades themselves.
 * `queue` is fixed when the session starts and is never empty.
 */
export function CorrectionReviewSession({
  queue,
  today,
  error,
  onReviewed,
  onClose,
}: {
  queue: CorrectionCard[];
  today: DateKey;
  /** A grade the server refused: said here, the page behind is hidden. */
  error: string | null;
  onReviewed: (card: CorrectionCard, grade: ReviewGrade) => void;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [attempt, setAttempt] = useState("");
  const card = queue[index];

  const grade = (g: ReviewGrade) => {
    onReviewed(card, g);
    setRevealed(false);
    setAttempt("");
    setIndex((i) => i + 1);
  };

  return (
    <FullScreen label="Révision de mes erreurs" language={(card ?? queue[0]).language} position={index} total={queue.length} onClose={onClose}>
      {error && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      {!card ? (
        <ReviewDone
          title={`Terminé : ${queue.length} erreur${queue.length > 1 ? "s" : ""} revue${queue.length > 1 ? "s" : ""}`}
          action="Revenir à mes erreurs"
          onClose={onClose}
        />
      ) : (
        <>
          <p className="text-center text-[13px] font-bold text-[var(--accent)]">
            {card.category ? `${CORRECTION_CATEGORY_LABELS[card.category]} · ` : ""}
            {index + 1} sur {queue.length}
          </p>
          <div className="flex flex-1 flex-col justify-center gap-5 py-6">
            <div className="text-center">
              <p className="text-sm text-ink-soft">Passage à corriger</p>
              <p lang={card.language} className="mt-1 font-serif text-[1.75rem] leading-tight font-semibold text-balance wrap-anywhere">
                {card.original}
              </p>
            </div>
            {revealed ? (
              <div className="space-y-4 text-center" aria-live="polite">
                <div>
                  <p className="text-sm text-ink-soft">Correction</p>
                  <p lang={card.language} className="mt-1 font-serif text-[1.75rem] leading-tight font-semibold text-balance text-success wrap-anywhere">
                    {card.corrected}
                  </p>
                </div>
                <p>{card.explanation}</p>
                {attempt.trim() && (
                  <div>
                    <p className="text-sm text-ink-soft">Ta version</p>
                    <p lang={card.language} className="mt-1 font-serif text-lg whitespace-pre-wrap wrap-anywhere">
                      {attempt}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Ta version (facultatif)</span>
                <textarea
                  lang={card.language}
                  value={attempt}
                  onChange={(e) => setAttempt(e.target.value)}
                  rows={2}
                  maxLength={400}
                  className={`${FIELD} resize-none font-serif text-lg`}
                />
              </label>
            )}
          </div>
          {revealed ? (
            <GradeButtons
              grades={GRADES.map(({ grade: g, label }) => ({ grade: g, label, due: relativeDueLabel(applyReview(card.review, g, today).dueOn, today) }))}
              onGrade={grade}
            />
          ) : (
            <button type="button" onClick={() => setRevealed(true)} className={ACCENT_BUTTON}>
              Voir la correction
            </button>
          )}
        </>
      )}
    </FullScreen>
  );
}
