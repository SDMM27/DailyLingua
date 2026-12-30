"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";
import { Celebration } from "@/components/unit/celebration";
import { accentVars } from "@/components/ui/language-style";
import { TappableText } from "@/components/vocabulary/word-lookup";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { Cover } from "@/components/voyage/cover";
import { resumeStage, stageActivityIds, videoStages, WATCH_GOALS, type VideoStage } from "@/lib/domain/video-session";
import type { CefrLevel } from "@/lib/schemas/common";
import type { LanguageSession } from "@/lib/schemas/mission";
import { CatchPhrase, type CaughtPhrase } from "./catch-phrase";
import { WatchPlayer, type WatchPlayerHandle } from "./watch-player";

/** A second tap this soon was meant for what was on screen before: it must not skip a step. */
const DOUBLE_TAP_MS = 450;

const LABELS: Record<VideoStage, string> = {
  warmup: "Avant de regarder",
  watch: "Regarde",
  phrases: "À retenir",
  words: "Tes mots",
  react: "Réagis",
  done: "Terminé",
};

/**
 * A mission whose content is a video, one screen at a time: guess from the title, watch and catch phrases,
 * keep the useful ones, then react. Same activities, answers and correction as the long mission page: the
 * parts it does not own are given as `quiz`, `expressions`, `recall` and `production`.
 */
export function VideoSession({
  session,
  videoId,
  level,
  dueWords,
  done,
  persist,
  answered,
  aiWritten,
  quiz,
  expressions,
  recall,
  production,
  error,
  caught,
  onCaught,
  onComplete,
  onClose,
}: {
  session: LanguageSession;
  videoId: string;
  /** The learner's level: decides what is asked while watching. */
  level: CefrLevel;
  dueWords: number;
  done: ReadonlySet<string>;
  persist: boolean;
  /** Every question has an answer. */
  answered: boolean;
  aiWritten: boolean;
  quiz: ReactNode;
  expressions: ReactNode;
  recall: ReactNode;
  production: ReactNode;
  error: string | null;
  /** Phrases caught since the page opened, kept when the session is closed. */
  caught: readonly CaughtPhrase[];
  onCaught: (phrase: CaughtPhrase) => void;
  onComplete: (activityId: string) => void;
  onClose: () => void;
}) {
  const { content, language } = session;
  const [stages] = useState(() => videoStages(session, dueWords));
  const [stage, setStage] = useState<VideoStage>(() => resumeStage(session, stages, done));
  const player = useRef<WatchPlayerHandle>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  /** When the screen last changed under the finger. */
  const settledAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const goal = WATCH_GOALS[level];
  const inLanguage = !content.source.traits?.instructionLanguage;
  const position = stages.indexOf(stage);
  const reactDone = stageActivityIds(session, "react").every((id) => done.has(id));

  // Every step is its own screen: it starts at the top of the frame, which is what scrolls.
  useEffect(() => {
    if (frameRef.current) frameRef.current.scrollTop = 0;
    (heading.current ?? frameRef.current)?.focus({ preventScroll: true });
  }, [stage]);

  // The navigation is behind the session: out of reach for the keyboard and screen readers too.
  useEffect(() => {
    const main = frameRef.current?.closest("main");
    const behind = [...(main?.parentElement?.children ?? [])].filter(
      (element): element is HTMLElement => element instanceof HTMLElement && ["NAV", "HEADER"].includes(element.tagName) && !element.inert,
    );
    for (const element of behind) element.inert = true;
    return () => {
      for (const element of behind) element.inert = false;
    };
  }, []);

  function close() {
    if (Date.now() - settledAt.current >= DOUBLE_TAP_MS) onClose();
  }

  /** Escape leaves the session, except from a field, where it could lose what is being typed. */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
    if (event.key === "Escape" && !typing) onClose();
  }

  function next(complete: boolean) {
    if (Date.now() - settledAt.current < DOUBLE_TAP_MS) return;
    settledAt.current = Date.now();
    if (complete) stageActivityIds(session, stage).forEach(onComplete);
    setStage(stages[position + 1] ?? "done");
  }

  const frame = "voyage fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-paper focus:outline-none";
  if (stage === "done") {
    return (
      <div ref={frameRef} tabIndex={-1} onKeyDown={handleKeyDown} className={frame} style={accentVars(language)}>
        <div className="mx-auto max-w-xl px-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <Celebration eyebrow={content.source.name} title={!reactDone ? "À tout à l’heure !" : caught.length > 0 ? "Belle écoute !" : "Séance terminée !"} streak={null} picture={<div className="relative -mx-5 mb-6 aspect-[16/10]"><Cover topics={content.topics} /></div>} />
          {caught.length > 0 && (
            <section className="mt-6">
              <h2 className="font-serif text-xl font-semibold">Tes phrases du jour</h2>
              <ul className="mt-2 divide-y divide-line">
                {caught.map((phrase, i) => (
                  <li key={i} className="py-3">
                    <p lang={language} dir="auto" className="font-serif text-lg font-semibold">
                      {phrase.text}
                    </p>
                    <p className="text-sm text-ink-soft">{phrase.translation}</p>
                  </li>
                ))}
              </ul>
              {persist && <p className="mt-2 text-sm text-ink-soft">Elles sont dans tes mots et reviendront dans tes révisions.</p>}
            </section>
          )}
          <button type="button" onClick={close} className={`mt-8 ${ACCENT_BUTTON}`}>
            Terminer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={frameRef} tabIndex={-1} onKeyDown={handleKeyDown} className={frame} style={accentVars(language)}>
      <div className="mx-auto flex min-h-full max-w-xl flex-col px-4 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <header className="-ml-2 flex items-center gap-3">
          <button type="button" onClick={onClose} aria-label="Quitter la séance" className="grid size-11 shrink-0 place-items-center">
            <CloseIcon width={22} height={22} />
          </button>
          <div role="progressbar" aria-label="Avancement de la séance" aria-valuemin={0} aria-valuemax={stages.length - 1} aria-valuenow={position} className="flex flex-1 gap-1.5">
            {stages.slice(0, -1).map((name, i) => (
              <span key={name} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= position ? "bg-[var(--accent)]" : "bg-line"}`} />
            ))}
          </div>
        </header>
        <h1 ref={heading} tabIndex={-1} className="mt-3 mb-4 font-serif text-[1.75rem] leading-tight font-semibold tracking-tight focus:outline-none">
          {LABELS[stage]}
        </h1>
        {error && (
          <p role="alert" className="mb-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
            {error}
          </p>
        )}

        <div key={stage} className="voyage-step flex-1">
          {stage === "warmup" && (
            <>
              <p lang={content.language} className="font-serif text-xl leading-snug font-semibold text-balance">
                {inLanguage ? <TappableText language={language} text={content.title} /> : content.title}
              </p>
              <p className="mt-2 mb-6 text-[15px] leading-relaxed text-ink-soft">
                {inLanguage ? <TappableText language={language} text={content.summary} /> : content.summary}
              </p>
              {quiz}
              <p className="mt-5 text-[13px] text-muted">
                Ces questions portent sur le titre et la présentation, pas sur la vidéo.
                {aiWritten && " Elles sont écrites par une IA et peuvent contenir des erreurs."}
              </p>
            </>
          )}
          {stage === "watch" && (
            <div className="space-y-4">
              <p className="text-[15px] leading-relaxed">{goal.goal}</p>
              <WatchPlayer ref={player} videoId={videoId} title={content.title} language={language} subtitles={goal.subtitles} />
              <CatchPhrase
                player={player}
                language={language}
                sourceName={content.source.name}
                caught={caught}
                wanted={goal.phrases}
                persist={persist}
                onCaught={(phrase) => {
                  settledAt.current = Date.now();
                  onCaught(phrase);
                }}
              />
            </div>
          )}
          {stage === "phrases" && expressions}
          {stage === "words" && recall}
          {stage === "react" && production}
        </div>

        <div className="pt-6">
          {stage === "warmup" && (
            <button type="button" onClick={() => next(answered)} className={ACCENT_BUTTON}>
              {answered ? "Regarder la vidéo" : "Passer et regarder"}
            </button>
          )}
          {stage === "watch" && (
            <button type="button" onClick={() => next(true)} className={ACCENT_BUTTON}>
              J’ai regardé
            </button>
          )}
          {stage === "phrases" && (
            <button type="button" onClick={() => next(true)} className={ACCENT_BUTTON}>
              Continuer
            </button>
          )}
          {/* The word quiz ticks its own step once finished. */}
          {stage === "words" && (
            <button type="button" onClick={() => next(false)} className={ACCENT_BUTTON}>
              Continuer
            </button>
          )}
          {stage === "react" && (
            <>
              <button type="button" onClick={() => next(true)} className={ACCENT_BUTTON}>
                J’ai terminé
              </button>
              {!reactDone && (
                <button type="button" onClick={() => next(false)} className="min-h-12 w-full text-sm font-semibold text-ink-soft underline underline-offset-4">
                  Plus tard
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
