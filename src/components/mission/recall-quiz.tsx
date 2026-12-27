"use client";

import { useEffect, useRef, useState } from "react";
import { ReviewCard } from "@/components/vocabulary/review-session";
import { Eyebrow, ProgressBar } from "@/components/ui/primitives";
import type { DateKey } from "@/lib/schemas/common";
import type { ReviewGrade, ReviewMode, VocabularyItem } from "@/lib/schemas/vocabulary";

type Phase = "first" | "practice" | "finished";

/**
 * The mission's vocabulary quiz: each word is recalled and typed in full, with no option to pick.
 * The queue is fixed when the block opens (the first `target` due words). Each first answer is a real
 * review; a word graded « À revoir » comes back once at the end, as practice only (no second review).
 * The block is complete once every word of the first pass has an answer, or at once when none is due.
 */
export function RecallQuiz({
  words,
  target,
  today,
  done,
  onReviewed,
  onComplete,
}: {
  /** Due words of the session's language, most overdue first. */
  words: readonly VocabularyItem[];
  target: number;
  today: DateKey;
  /** Already completed (ticked earlier): the quiz is not asked again. */
  done: boolean;
  onReviewed: (item: VocabularyItem, grade: ReviewGrade, mode: ReviewMode) => Promise<void>;
  onComplete: () => void;
}) {
  const [queue] = useState(() => words.slice(0, target));
  // Done before this visit: the quiz is not asked again. Done during it: its result stays on screen.
  const [doneAtOpen] = useState(done);
  const [phase, setPhase] = useState<Phase>("first");
  const [index, setIndex] = useState(0);
  const [missed, setMissed] = useState<VocabularyItem[]>([]);
  const [muted, setMuted] = useState(false);
  const completed = useRef(false);

  const complete = () => {
    if (completed.current) return;
    completed.current = true;
    onComplete();
  };

  const nothingDue = !doneAtOpen && queue.length === 0;
  useEffect(() => {
    if (nothingDue) complete();
    // Once, when the block opens with nothing due.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nothingDue]);

  if (doneAtOpen) {
    return (
      <div>
        <Eyebrow>Quiz de vocabulaire</Eyebrow>
        <p className="mt-2 font-serif text-lg">Quiz terminé</p>
      </div>
    );
  }
  if (queue.length === 0) {
    return (
      <div>
        <Eyebrow>Quiz de vocabulaire</Eyebrow>
        <p className="mt-2 font-serif text-lg">Aucun mot à revoir pour l’instant.</p>
      </div>
    );
  }
  if (phase === "finished") {
    return (
      <div className="text-center">
        <Eyebrow>Quiz de vocabulaire</Eyebrow>
        <p className="mt-2 font-serif text-xl font-semibold">Quiz terminé : {queue.length} mots revus</p>
      </div>
    );
  }

  const list = phase === "first" ? queue : missed;
  const item = list[index];

  const next = (grade: ReviewGrade, mode: ReviewMode) => {
    let stillMissed = missed;
    if (phase === "first") {
      void onReviewed(item, grade, mode);
      if (grade === "again") {
        stillMissed = [...missed, item];
        setMissed(stillMissed);
      }
    }
    if (index + 1 < list.length) return setIndex(index + 1);
    if (phase === "first") {
      complete();
      if (stillMissed.length > 0) {
        setPhase("practice");
        return setIndex(0);
      }
    }
    setPhase("finished");
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <Eyebrow>{phase === "first" ? "Quiz de vocabulaire" : "Encore une fois"}</Eyebrow>
        <span className="text-xs font-medium text-muted">
          {index + 1} / {list.length}
        </span>
      </div>
      <ProgressBar value={index / list.length} label="Progression du quiz" className="mt-3" />
      <ReviewCard
        key={`${phase}-${item.id}`}
        item={item}
        today={today}
        typedOnly
        muted={muted}
        onMuted={() => setMuted(true)}
        onGrade={next}
      />
    </div>
  );
}
