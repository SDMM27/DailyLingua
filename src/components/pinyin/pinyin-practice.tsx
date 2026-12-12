"use client";

import Link from "next/link";
import { useState } from "react";
import { recordAlphabetPractice } from "@/app/actions/alphabet";
import { finishMessage, type Finish } from "@/components/alphabet/alphabet-practice";
import { ArrowRightIcon } from "@/components/icons";
import { languageStyle } from "@/components/ui/language-style";
import { Card, Eyebrow, ProgressBar, Spinner } from "@/components/ui/primitives";
import { StickyAction } from "@/components/ui/sticky-action";
import { GRAMMAR_PASS_RATIO } from "@/lib/domain/grammar";
import type { AlphabetCard } from "@/lib/schemas/alphabet";
import type { DateKey, Language } from "@/lib/schemas/common";
import type { PinyinExercise } from "@/lib/schemas/pinyin";
import { PinyinExerciseBody, rightAnswerLabel } from "./pinyin-exercise";

const BUTTON = "min-h-12 w-full rounded-2xl px-5 py-3.5 text-[15px] font-semibold transition-transform active:scale-[0.98]";

/**
 * The generated questions of one group of pinyin, one at a time, after a screen that starts them. A tapped
 * option is answered at once (« read-pinyin »: select, then « Valider »). At the end the score is sent to the
 * server (`persist`), which creates the review card, reviews it or records nothing; a fresh run is the same
 * questions again, as a score needs the same total (`PINYIN_PRACTICE_LENGTH`).
 */
export function PinyinPractice({
  groupId,
  exercises,
  language,
  card: initialCard,
  today,
  persist,
  next: afterPass,
}: {
  groupId: string;
  exercises: PinyinExercise[];
  language: Language;
  card?: AlphabetCard;
  today: DateKey;
  persist: boolean;
  /** Where the learner goes once the group is passed: the next group, the path, or home. */
  next?: { href: string; label: string };
}) {
  const [started, setStarted] = useState(false);
  const [card, setCard] = useState(initialCard);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [finish, setFinish] = useState<Finish | null>(null);
  const style = languageStyle(language);

  const exercise = exercises[index];
  const isLast = index === exercises.length - 1;
  const answered = choice !== null;

  function choose(option: number) {
    if (answered) return;
    setChoice(option);
    setResults((r) => [...r, option === exercise.answer]);
  }

  async function next() {
    if (!isLast) {
      setIndex((i) => i + 1);
      setChoice(null);
      return;
    }
    const correct = results.filter(Boolean).length;
    const total = exercises.length;
    setFinish({ correct, total, outcome: null, card: null, error: null });
    if (!persist) return;
    const result = await recordAlphabetPractice({
      groupId,
      correct,
      total,
      expectedReviewCount: card?.review.reviewCount ?? null,
    });
    if (result.ok) {
      if (result.data.card) setCard(result.data.card);
      setFinish({ correct, total, ...result.data, error: null });
    } else {
      setFinish({ correct, total, outcome: null, card: null, error: result.error });
    }
  }

  function restart() {
    setIndex(0);
    setChoice(null);
    setResults([]);
    setFinish(null);
  }

  if (!started) {
    return (
      <button type="button" onClick={() => setStarted(true)} className={`${BUTTON} bg-ink text-paper`}>
        S’entraîner
      </button>
    );
  }

  if (finish) {
    const message = finishMessage(finish, today, persist);
    const saving = persist && finish.outcome === null && finish.error === null;
    const passed = finish.total > 0 && finish.correct / finish.total >= GRAMMAR_PASS_RATIO;
    return (
      <Card className="text-center">
        <Eyebrow>Ton score</Eyebrow>
        <p className={`mt-2 font-serif text-5xl font-semibold ${style.text}`}>
          {finish.correct} / {finish.total}
        </p>
        <div aria-live="polite" className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          {saving && <Spinner className="mr-2" />}
          {saving ? "Enregistrement…" : message}
          {finish.error && (
            <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
              {finish.error}
            </p>
          )}
        </div>
        {passed && afterPass && !saving ? (
          <>
            <Link href={afterPass.href} className={`${BUTTON} mt-5 flex items-center justify-center gap-2 bg-ink text-paper`}>
              {afterPass.label}
              <ArrowRightIcon width={16} height={16} />
            </Link>
            <button type="button" onClick={restart} className="mt-2 flex min-h-11 w-full items-center justify-center text-sm font-medium text-muted hover:text-ink">
              Recommencer
            </button>
          </>
        ) : (
          <button type="button" onClick={restart} disabled={saving} className={`${BUTTON} mt-5 bg-ink text-paper disabled:opacity-60`}>
            Recommencer
          </button>
        )}
      </Card>
    );
  }

  return (
    <Card>
      <div className="flex items-center justify-between">
        <Eyebrow>Exercices</Eyebrow>
        <span className="text-xs font-medium text-muted">
          {index + 1} / {exercises.length}
        </span>
      </div>
      <ProgressBar value={index / exercises.length} label="Progression des exercices" className="mt-3" />

      <div className="pt-5">
        {/* Remounted per question: the clip plays once as it appears. */}
        <PinyinExerciseBody key={index} exercise={exercise} choice={choice} onAnswer={choose} />

        <div aria-live="polite">
          {answered && (
            <div className="mt-4 space-y-1">
              <p className={`font-semibold ${choice === exercise.answer ? "text-success" : "text-danger"}`}>
                {choice === exercise.answer ? "Juste !" : "Pas tout à fait."}
              </p>
              {choice !== exercise.answer && (
                <p className="text-[15px]">
                  Bonne réponse : <span className="font-serif font-semibold">{rightAnswerLabel(exercise)}</span>
                </p>
              )}
            </div>
          )}
        </div>

        {answered && (
          <StickyAction reveal={index}>
            <button type="button" onClick={next} className={`${BUTTON} bg-ink text-paper`}>
              {isLast ? "Voir mon score" : "Suivant"}
            </button>
          </StickyAction>
        )}
      </div>
    </Card>
  );
}
