"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PinyinExercise } from "@/lib/schemas/pinyin";

/** Plays recorded clips (never the device's voice: the tones must be the recorded ones). */
export function useAudio() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [failed, setFailed] = useState(false);
  /** `manual`: a tap; a blocked autoplay stays silent (the replay button is right there). */
  const play = useCallback((path: string, manual = true) => {
    audio.current?.pause();
    const clip = new Audio(path);
    audio.current = clip;
    clip.play()?.then(
      () => setFailed(false),
      () => {
        if (manual) setFailed(true);
      },
    );
  }, []);
  useEffect(() => () => audio.current?.pause(), []);
  return { play, failed };
}

const SPEAKER = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M11 5 6 9H2v6h4l5 4V5Z" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
  </svg>
);

/** A small ▶ button next to a sound on the sheet. */
export function SyllableButton({ path, label }: { path: string; label: string }) {
  const { play, failed } = useAudio();
  return (
    <span className="inline-flex flex-col items-start">
      <button
        type="button"
        onClick={() => play(path)}
        aria-label={`Écouter : ${label}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-[17px] font-semibold hover:bg-surface-sunk"
      >
        <span aria-hidden="true" className="text-ink-soft">
          ▶
        </span>
        {label}
      </button>
      {failed && (
        <span role="status" className="mt-1 text-xs text-muted">
          Audio indisponible.
        </span>
      )}
    </span>
  );
}

const OPTION_BASE = "min-h-14 rounded-2xl border px-3 py-3 text-center font-serif text-xl";

/** Letter of the n-th heard option: « Écouter A ». */
export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** The text of the right answer, for the « Bonne réponse » line. */
export function rightAnswerLabel(exercise: PinyinExercise): string {
  return exercise.type === "read-pinyin" ? `le son ${optionLetter(exercise.answer)}` : exercise.options[exercise.answer]!;
}

/**
 * One question: its prompt, the clip (played once when the question appears, and replayable) and its options.
 * `choice` is the option already answered (the verdict is then shown and the options locked); in
 * « read-pinyin » the options are clips, so a tap only selects and « Valider » answers.
 */
export function PinyinExerciseBody({
  exercise,
  choice,
  onAnswer,
}: {
  exercise: PinyinExercise;
  choice: number | null;
  onAnswer: (option: number) => void;
}) {
  const { play, failed } = useAudio();
  const [picked, setPicked] = useState<number | null>(null);
  const answered = choice !== null;
  const audio = exercise.type === "read-pinyin" ? null : exercise.audio;

  // Played once when the question appears (the parent remounts this per question).
  useEffect(() => {
    if (audio) play(audio, false);
  }, [audio, play]);

  const tone = (i: number, selected: boolean) =>
    answered
      ? i === exercise.answer
        ? "border-success bg-success-soft"
        : selected
          ? "border-danger bg-danger-soft"
          : "border-line"
      : selected
        ? "border-ink bg-surface-sunk"
        : "border-line hover:bg-surface-sunk";

  return (
    <>
      <Prompt exercise={exercise} />

      {audio && (
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={() => play(audio)}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line bg-surface px-5 text-[15px] font-semibold hover:bg-surface-sunk"
          >
            {SPEAKER}
            Écouter
          </button>
          {failed && (
            <span role="status" className="text-xs text-muted">
              Audio indisponible.
            </span>
          )}
        </div>
      )}

      {exercise.type === "read-pinyin" ? (
        <>
          <div role="radiogroup" aria-label="Écoute puis choisis le bon son" className="mt-4 grid grid-cols-3 gap-2">
            {exercise.options.map((path, i) => (
              <button
                key={path}
                type="button"
                role="radio"
                aria-checked={(answered ? choice : picked) === i}
                onClick={() => {
                  play(path);
                  if (!answered) setPicked(i);
                }}
                className={`min-h-14 rounded-2xl border px-2 py-3 text-center text-[15px] font-semibold ${tone(i, (answered ? choice : picked) === i)}`}
              >
                <span aria-hidden="true">▶ </span>Écouter {optionLetter(i)}
              </button>
            ))}
          </div>
          {!answered && (
            <button
              type="button"
              disabled={picked === null}
              onClick={() => picked !== null && onAnswer(picked)}
              className="mt-3 min-h-12 w-full rounded-2xl bg-ink px-5 py-3.5 text-[15px] font-semibold text-paper transition-transform active:scale-[0.98] disabled:opacity-40"
            >
              Valider
            </button>
          )}
        </>
      ) : (
        <div role="group" aria-label="Choisis la bonne réponse" className="mt-4 grid grid-cols-2 gap-2">
          {exercise.options.map((option, i) => (
            <button
              key={option}
              type="button"
              disabled={answered}
              onClick={() => onAnswer(i)}
              className={`${OPTION_BASE} ${tone(i, choice === i)}`}
            >
              {option}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Prompt({ exercise }: { exercise: PinyinExercise }) {
  switch (exercise.type) {
    case "hear-tone":
      return (
        <>
          <p className="text-[15px] text-ink-soft">Écoute : quel ton entends-tu ?</p>
          <p className="mt-2 font-serif text-5xl font-semibold">{exercise.shown}</p>
        </>
      );
    case "hear-syllable":
      return <p className="text-[15px] text-ink-soft">Écoute : quelle syllabe entends-tu ?</p>;
    case "hear-sandhi":
      return (
        <>
          <p lang="zh" className="font-serif text-5xl font-semibold">
            {exercise.hanzi}
          </p>
          <p className="mt-2 font-serif text-2xl text-ink-soft">{exercise.written}</p>
          <p className="mt-3 text-[15px] text-ink-soft">Quel ton entends-tu sur {exercise.syllable} ?</p>
        </>
      );
    case "read-pinyin":
      return (
        <>
          <p className="text-[15px] text-ink-soft">Lis ce mot, puis écoute les sons : lequel lui correspond ?</p>
          <p className="mt-2 font-serif text-4xl font-semibold">{exercise.pinyin}</p>
          <p className="mt-1 text-sm text-muted">{exercise.translation}</p>
        </>
      );
  }
}
