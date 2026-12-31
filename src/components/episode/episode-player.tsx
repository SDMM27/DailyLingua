"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftIcon, CloseIcon } from "@/components/icons";
import type { Mood } from "@/components/voyage/figure";
import { PRIMARY_BUTTON } from "@/components/unit/item-view";
import { accentVars } from "@/components/ui/language-style";
import { clipOf, unbroken, type Arrow, type Beat, type BuildBeat, type ChoiceBeat, type Clip, type Episode, type PairsBeat } from "@/lib/episodes";
import type { SituationUnit } from "@/lib/schemas/unit";
import { useMuted, useSound } from "./sound";
import { Stage } from "./stage";

/** How many answers were right on the first try, out of those that can be right or wrong. */
export type EpisodeScore = { first: number; total: number };

const CARD = "min-h-13 w-full rounded-2xl border-[1.5px] border-line bg-surface px-4 py-2.5 text-[17px] font-semibold aria-disabled:opacity-45";
const ARROWS: Record<Arrow, string> = { left: "M19 12H5M11 6l-6 6 6 6", ahead: "M12 19V5M6 11l6-6 6 6", right: "M5 12h14M13 6l6 6-6 6" };

/** What is heard when a beat opens. */
const opening = (beat: Beat) => (beat.kind === "choice" ? beat.hear : beat.kind === "say" ? beat.clip : null);

/** What is heard, and then shown, once a beat is solved. */
const closing = (beat: Beat) => (beat.kind === "choice" ? (beat.reply ?? null) : beat.kind === "build" ? beat.clip : null);

/** A played episode, one question at a time under the scene. A wrong answer has its own little story; one tries until it is right. */
export function EpisodePlayer({ unit, episode, onLeave, onDone }: { unit: SituationUnit; episode: Episode; onLeave(): void; onDone(score: EpisodeScore): void }) {
  const [index, setIndex] = useState(0);
  const [solved, setSolved] = useState(false);
  const [mishap, setMishap] = useState<{ text: string; count: number } | null>(null);
  // Beats answered wrongly at least once: going back does not wash them.
  const [missed, setMissed] = useState<ReadonlySet<number>>(new Set());
  const [muted, toggleMuted] = useMuted();
  const { play, stop, chime, failed } = useSound();
  const heading = useRef<HTMLHeadingElement>(null);

  const beats = episode.beats;
  const beat = beats[index]!;
  const clip = (id: string) => clipOf(unit, id);
  const heard = opening(beat);
  const mood: Mood = solved ? "happy" : mishap ? "lost" : "calm";

  // The first line plays when the episode opens; later ones play from the tap that brings them.
  const firstClip = opening(beats[0]!);
  const firstAudio = firstClip && !muted ? clip(firstClip).audio : null;
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    play(firstAudio);
  }, [play, firstAudio]);

  // Each question is read from its instruction, by screen readers too.
  useEffect(() => heading.current?.focus(), [index]);

  function show(next: number) {
    setIndex(next);
    setSolved(false);
    setMishap(null);
    stop();
    const line = opening(beats[next]!);
    if (line && !muted) play(clip(line).audio);
  }

  function right() {
    setSolved(true);
    setMishap(null);
    if (muted) return;
    chime(true);
    const line = closing(beat);
    if (line) play(clip(line).audio);
  }

  function wrong(text: string) {
    setMishap((previous) => ({ text, count: (previous?.count ?? 0) + 1 }));
    setMissed((previous) => new Set(previous).add(index));
    if (!muted) chime(false);
  }

  function next() {
    if (index + 1 < beats.length) return show(index + 1);
    stop();
    const graded = beats.flatMap((entry, i) => (entry.kind === "say" ? [] : [i]));
    onDone({ first: graded.filter((i) => !missed.has(i)).length, total: graded.length });
  }

  const progress = (index + (solved ? 1 : 0)) / beats.length;
  const shownClip = solved ? (closing(beat) ?? heard) : null;
  const bubble = solved ? beat.good : mishap?.text;
  return (
    <div className="voyage fixed inset-0 z-40 flex h-dvh flex-col bg-paper pt-[env(safe-area-inset-top)]" style={accentVars(unit.language)}>
      <header className="mx-auto flex w-full max-w-xl shrink-0 items-center gap-1 px-2 py-2">
        <button type="button" aria-label="Étape précédente" onClick={() => (index > 0 ? show(index - 1) : onLeave())} className="grid size-11 shrink-0 place-items-center">
          <ArrowLeftIcon width={22} height={22} />
        </button>
        <div role="progressbar" aria-label="Avancement de l’épisode" aria-valuemin={0} aria-valuemax={beats.length} aria-valuenow={index + (solved ? 1 : 0)} className="h-2 flex-1 overflow-hidden rounded-full bg-line">
          <span className="block h-full rounded-full bg-[var(--accent)] transition-[width] duration-700" style={{ width: `${progress * 100}%` }} />
        </div>
        <button type="button" aria-label="Sons automatiques" aria-pressed={!muted} onClick={() => {
            if (!muted) stop();
            toggleMuted();
          }} className="grid size-11 shrink-0 place-items-center">
          <SpeakerIcon off={muted} />
        </button>
        <button type="button" aria-label="Quitter l’épisode" onClick={onLeave} className="grid size-11 shrink-0 place-items-center">
          <CloseIcon width={22} height={22} />
        </button>
      </header>

      <div className="relative min-h-32 flex-1 overflow-hidden">
        {/* A new key at each mistake shakes the scene again; the words below stay in place for screen readers. */}
        <div key={mishap?.count ?? 0} className={`absolute inset-0 ${mishap && !solved ? "episode-jolt" : ""}`}>
          <Stage episode={episode} position={progress} mood={mood} cast={beat.cast} />
        </div>
        <div role="status" className="absolute inset-x-3 top-2 mx-auto max-w-lg">
          {bubble && (
            <p key={bubble} className={`voyage-pop rounded-2xl border-2 bg-paper px-4 py-2 text-[15px] leading-snug font-semibold shadow-lg ${solved ? "border-success" : "border-danger border-dashed"}`}>
              <span className="sr-only">{solved ? "Bravo ! " : "Pas tout à fait. "}</span>
              {unbroken(bubble)}
            </p>
          )}
        </div>
      </div>

      <section className="mx-auto max-h-[62dvh] w-full max-w-xl shrink-0 overflow-y-auto px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div key={index} className="voyage-step space-y-4">
          <h1 ref={heading} tabIndex={-1} className="font-serif text-[1.45rem] leading-tight font-semibold text-balance outline-none">
            {unbroken(beat.ask)}
          </h1>
          {failed && <p className="text-sm text-muted">Le son ne passe pas. Tu peux lire la phrase.</p>}
          <Settling key={`${index}:${solved}`}>
            {solved ? (
              <>
                {shownClip && <Line clip={clip(shownClip)} language={unit.language} onPlay={play} />}
                <button type="button" autoFocus className={PRIMARY_BUTTON} onClick={next}>
                  {index + 1 < beats.length ? "Continuer" : "Voir la fin"}
                </button>
              </>
            ) : (
              <>
                {beat.kind === "choice" && beat.hear && <Listen key={index} clip={clip(beat.hear)} language={unit.language} onPlay={play} />}
                {beat.kind === "choice" && <Choice beat={beat} language={unit.language} onRight={right} onWrong={wrong} />}
                {beat.kind === "build" && <Build beat={beat} meaning={clip(beat.clip).translation} language={unit.language} onRight={right} onWrong={wrong} />}
                {beat.kind === "pairs" && <Pairs beat={beat} clips={beat.clips.map(clip)} language={unit.language} onPlay={muted ? () => {} : play} onRight={right} onWrong={wrong} />}
                {beat.kind === "say" && (
                  <>
                    <Line clip={clip(beat.clip)} language={unit.language} onPlay={play} />
                    <button type="button" className={PRIMARY_BUTTON} onClick={right}>
                      Je l’ai dit
                    </button>
                  </>
                )}
              </>
            )}
          </Settling>
        </div>
      </section>
    </div>
  );
}

/** What has just appeared does not take a tap at once: the second tap of a quick double one would answer it. */
function Settling({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 400);
    return () => clearTimeout(timer);
  }, []);
  return <div className={`space-y-4 ${ready ? "" : "pointer-events-none"}`}>{children}</div>;
}

function SpeakerIcon({ off = false, size = 22 }: { off?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" />
      <path d={off ? "M16 9l6 6M22 9l-6 6" : "M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"} />
    </svg>
  );
}

/** A sentence with its sound and its meaning. */
function Line({ clip, language, onPlay }: { clip: Clip; language: string; onPlay(path: string | null): void }) {
  return (
    <div className="flex items-center gap-4">
      <button type="button" aria-label={`Écouter : ${clip.text}`} onClick={() => onPlay(clip.audio)} className="grid size-13 shrink-0 place-items-center rounded-full bg-tint">
        <SpeakerIcon />
      </button>
      <p className="min-w-0">
        <span lang={language} className="block font-serif text-xl leading-snug font-semibold">
          {clip.text}
        </span>
        <span className="block text-[15px] text-ink-soft">{clip.translation}</span>
      </p>
    </div>
  );
}

/** The big ear of a listening question; the sentence can be read by whoever cannot listen. */
function Listen({ clip, language, onPlay }: { clip: Clip; language: string; onPlay(path: string | null): void }) {
  const [read, setRead] = useState(false);
  return (
    <div className="flex min-h-14 items-center gap-4">
      <button type="button" aria-label="Réécouter" onClick={() => onPlay(clip.audio)} className="grid size-14 shrink-0 place-items-center rounded-full bg-ink text-paper">
        <SpeakerIcon size={26} />
      </button>
      {read ? (
        <p lang={language} className="font-serif text-lg leading-snug font-semibold">
          {clip.text}
        </p>
      ) : (
        <button type="button" onClick={() => setRead(true)} className="min-h-11 text-[15px] text-ink-soft underline underline-offset-4">
          Lire la phrase
        </button>
      )}
    </div>
  );
}

interface AnswerProps {
  language: string;
  onRight(): void;
  onWrong(text: string): void;
}

function Choice({ beat, language, onRight, onWrong }: AnswerProps & { beat: ChoiceBeat }) {
  const [tried, setTried] = useState<ReadonlySet<number>>(new Set());
  const arrows = beat.options.every((option) => option.arrow);
  return (
    <div className={arrows ? "grid grid-cols-3 gap-2.5" : "space-y-2.5"}>
      {beat.options.map((option, i) => (
        <button
          key={option.text}
          type="button"
          lang={beat.in === "unit" ? language : undefined}
          aria-disabled={tried.has(i)}
          onClick={() => {
            if (tried.has(i)) return;
            if (option.bad === undefined) return onRight();
            setTried((previous) => new Set(previous).add(i));
            onWrong(option.bad);
          }}
          className={`${CARD} ${arrows ? "flex flex-col items-center gap-1 px-1 text-center text-[15px]" : "text-start"}`}
        >
          {option.arrow && (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={ARROWS[option.arrow]} />
            </svg>
          )}
          {beat.in === "fr" ? unbroken(option.text) : option.text}
        </button>
      ))}
    </div>
  );
}

/** Same order for everyone and at every visit, never the right one: the words of the sentence are taken every other one, from the end. */
function shuffled<T>(items: readonly T[]): T[] {
  const reversed = [...items].reverse();
  return [...reversed.filter((_, i) => i % 2 === 1), ...reversed.filter((_, i) => i % 2 === 0)];
}

const WORD = "min-h-12 min-w-12 rounded-2xl border-[1.5px] border-line bg-surface px-4 text-lg font-semibold";

function Build({ beat, meaning, language, onRight, onWrong }: AnswerProps & { beat: BuildBeat; meaning: string }) {
  const [bank] = useState(() => shuffled([...beat.tokens, ...beat.distractors]));
  const [placed, setPlaced] = useState<number[]>([]);

  // Used words stay focusable (`aria-disabled`): a keyboard does not lose its place.
  function place(i: number) {
    if (placed.includes(i)) return;
    const now = [...placed, i];
    if (now.length < beat.tokens.length) return setPlaced(now);
    if (now.every((word, at) => bank[word] === beat.tokens[at])) return onRight();
    // The words right from the start stay in place.
    const kept = now.findIndex((word, at) => bank[word] !== beat.tokens[at]);
    setPlaced(now.slice(0, kept));
    onWrong(kept > 0 ? "Bon début ! La suite est à remettre dans l’ordre." : "Leo s’emmêle. Par quel mot commencer ?");
  }

  return (
    <div className="space-y-4">
      <p className="text-[15px] text-ink-soft">{meaning}</p>
      <div role="group" aria-label="Ta phrase" lang={language} className="flex min-h-14 flex-wrap gap-2 border-b-2 border-line pb-2">
        {placed.map((word, at) => (
          <button key={word} type="button" aria-label={`Retirer ${bank[word]}`} onClick={() => setPlaced(placed.filter((_, i) => i !== at))} className={WORD}>
            {bank[word]}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Mots à placer" lang={language} className="flex flex-wrap gap-2">
        {bank.map((word, i) => (
          <button key={i} type="button" aria-disabled={placed.includes(i)} onClick={() => place(i)} className={`${WORD} aria-disabled:opacity-25`}>
            {word}
          </button>
        ))}
      </div>
    </div>
  );
}

function Pairs({ beat, clips, language, onPlay, onRight, onWrong }: AnswerProps & { beat: PairsBeat; clips: Clip[]; onPlay(path: string | null): void }) {
  const [meanings] = useState(() => shuffled(clips.map((_, i) => i)));
  const [found, setFound] = useState<ReadonlySet<number>>(new Set());
  const [picked, setPicked] = useState<{ side: "text" | "meaning"; clip: number } | null>(null);

  function pick(side: "text" | "meaning", clip: number) {
    if (found.has(clip)) return;
    if (side === "text") onPlay(clips[clip]!.audio);
    if (!picked || picked.side === side) return setPicked({ side, clip });
    setPicked(null);
    if (picked.clip !== clip) {
      const text = clips[side === "text" ? clip : picked.clip]!;
      return onWrong(`« ${text.text} » : ce n’est pas cette traduction.`);
    }
    const now = new Set(found).add(clip);
    setFound(now);
    if (now.size === beat.clips.length) onRight();
  }

  const cell = (side: "text" | "meaning", clip: number): ReactNode => {
    const chosen = picked?.side === side && picked.clip === clip;
    return (
      <button
        key={`${side}${clip}`}
        type="button"
        lang={side === "text" ? language : undefined}
        aria-disabled={found.has(clip)}
        aria-pressed={chosen}
        onClick={() => pick(side, clip)}
        className={`min-h-14 rounded-2xl border-[1.5px] px-3 py-2 text-[15px] leading-tight font-semibold aria-disabled:opacity-35 ${chosen ? "border-ink bg-tint" : "border-line bg-surface"}`}
      >
        {side === "text" ? clips[clip]!.text : clips[clip]!.translation}
      </button>
    );
  };
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {clips.map((_, i) => [cell("text", i), cell("meaning", meanings[i]!)])}
    </div>
  );
}
