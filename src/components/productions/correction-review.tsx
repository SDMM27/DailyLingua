"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { deleteCorrectionCard, reviewCorrection } from "@/app/actions/correction-cards";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { COVER, Fold } from "@/components/voyage/notebook";
import { applyReview, dueItems, relativeDueLabel } from "@/lib/domain/spaced-repetition";
import type { DateKey, Language } from "@/lib/schemas/common";
import type { CorrectionCard } from "@/lib/schemas/correction-card";
import type { ReviewGrade } from "@/lib/schemas/vocabulary";
import { CORRECTION_CATEGORY_LABELS } from "@/lib/schemas/writing-feedback";
import { CorrectionReviewSession } from "./correction-review-session";

/**
 * "Mes erreurs" in one language: how many wait today, one button to review them, and all of them in
 * a fold. Grades are applied on screen at once and saved by a server action; a change the server
 * refuses is rolled back and reported. `persist` is false in the demo, where changes only live in memory.
 */
export function CorrectionReview({
  cards: allCards,
  setCards,
  onRemoved,
  language,
  today,
  persist,
}: {
  cards: CorrectionCard[];
  setCards: Dispatch<SetStateAction<CorrectionCard[]>>;
  onRemoved: (card: CorrectionCard) => void;
  language: Language;
  today: DateKey;
  persist: boolean;
}) {
  // Fixed when the session starts, so grading a card doesn't reshuffle it.
  const [queue, setQueue] = useState<CorrectionCard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cards = allCards.filter((c) => c.language === language);
  const due = dueItems(cards, today);

  const update = (id: string, change: (card: CorrectionCard) => CorrectionCard) =>
    setCards((list) => list.map((card) => (card.id === id ? change(card) : card)));

  const handleReviewed = async (reviewed: CorrectionCard, grade: ReviewGrade) => {
    const before = reviewed.review;
    update(reviewed.id, (card) => ({ ...card, review: applyReview(card.review, grade, today) }));
    if (!persist) return;
    const result = await reviewCorrection({ id: reviewed.id, grade, expectedReviewCount: before.reviewCount });
    if (result.ok) {
      update(reviewed.id, (card) => ({ ...card, review: result.data.review }));
      setError(null);
    } else {
      update(reviewed.id, (card) => ({ ...card, review: before }));
      setError(`« ${reviewed.original} » n’a pas été enregistré : ${result.error}`);
    }
  };

  const handleDelete = async (card: CorrectionCard) => {
    if (persist) {
      const result = await deleteCorrectionCard({ id: card.id });
      if (!result.ok) return setError(result.error);
    }
    setCards((list) => list.filter((c) => c.id !== card.id));
    onRemoved(card);
    setError(null);
  };

  if (cards.length === 0) {
    return (
      <p className="rounded-[20px] bg-surface-sunk p-4.5">
        Aucune erreur gardée pour l’instant. Ouvre un texte corrigé et touche « Garder pour réviser ».
      </p>
    );
  }

  return (
    <>
      {error && !queue && (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
      <div className={`px-3 py-7 text-center ${COVER}`}>
        <p className="font-serif text-7xl leading-none font-semibold text-[var(--accent)]">{due.length}</p>
        <p className="mt-2">
          {due.length === 0 ? "Aucune erreur à revoir aujourd’hui." : due.length === 1 ? "erreur à revoir aujourd’hui" : "erreurs à revoir aujourd’hui"}
        </p>
      </div>
      {due.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setQueue(due);
          }}
          className={ACCENT_BUTTON}
        >
          Revoir {due.length} erreur{due.length > 1 ? "s" : ""}
        </button>
      )}
      <Fold summary={`Toutes mes erreurs (${cards.length})`}>
        <ul className="divide-y divide-line">
          {[...cards]
            .sort((a, b) => a.review.dueOn.localeCompare(b.review.dueOn))
            .map((card) => (
              <li key={card.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p lang={card.language} className="font-serif text-lg leading-snug wrap-anywhere">
                    {card.corrected}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    {card.category && `${CORRECTION_CATEGORY_LABELS[card.category]} · `}
                    Révision {relativeDueLabel(card.review.dueOn, today)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(card)}
                  aria-label={`Retirer « ${card.corrected} » des erreurs à revoir`}
                  className="min-h-11 shrink-0 px-2 text-sm text-ink-soft underline underline-offset-4"
                >
                  Retirer
                </button>
              </li>
            ))}
        </ul>
      </Fold>
      {queue && <CorrectionReviewSession queue={queue} today={today} error={error} onReviewed={handleReviewed} onClose={() => setQueue(null)} />}
    </>
  );
}
