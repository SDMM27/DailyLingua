"use client";

import { useRouter } from "next/navigation";
import { Activity, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Celebration } from "@/components/unit/celebration";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { Cover } from "@/components/voyage/cover";
import { youtubeVideoId } from "@/lib/content/youtube";
import { questSteps, resumeStep, stageActivityIds, WATCH_GOALS, type QuestStage } from "@/lib/domain/quest";
import type { CefrLevel, ContentType } from "@/lib/schemas/common";
import type { LanguageSession } from "@/lib/schemas/mission";
import { CatchPhrase, type CaughtPhrase } from "./catch-phrase";
import { ContentIntro, ContentStep } from "./content-step";
import type { NextQuest } from "./next-quest";
import { NoAccessButton } from "./no-access-button";
import { pathHref, QuestFrame } from "./quest-frame";
import { QuestionFeedback, QuestionStep } from "./question-step";
import { WatchPlayer, type WatchPlayerHandle } from "./watch-player";

/** A second tap this soon was meant for what was on screen before: it must not skip a step. */
const DOUBLE_TAP_MS = 450;

const QUIET_BUTTON = "min-h-12 w-full text-sm font-semibold text-ink-soft underline underline-offset-4";

/** What is done with each type of content: the name of the screen, its button and what the questions are not about. */
const VERBS: Record<ContentType, { before: string; now: string; did: string; notAbout: string; cheer: string }> = {
  article: { before: "Avant de lire", now: "Lis", did: "J’ai lu", notAbout: "le texte", cheer: "Quête faite !" },
  podcast: { before: "Avant d’écouter", now: "Écoute", did: "J’ai écouté", notAbout: "l’audio", cheer: "Belle écoute !" },
  interview: { before: "Avant d’écouter", now: "Écoute", did: "J’ai écouté", notAbout: "l’audio", cheer: "Belle écoute !" },
  video: { before: "Avant de regarder", now: "Regarde", did: "J’ai regardé", notAbout: "la vidéo", cheer: "Belle écoute !" },
};

/**
 * The quest of one language, one screen at a time: guess from the title, read, listen or watch, keep the useful
 * phrases, then react. The parts it does not own are given as `expressions`, `recall` and `production`.
 */
export function QuestSession({
  session,
  level,
  dueWords,
  done,
  answers,
  persist,
  aiWritten,
  notes,
  expressions,
  recall,
  production,
  further,
  nextQuest,
  error,
  onAnswer,
  onComplete,
}: {
  session: LanguageSession;
  /** The learner's level: decides what is asked while watching. */
  level: CefrLevel;
  dueWords: number;
  done: ReadonlySet<string>;
  answers: Readonly<Record<string, number>>;
  persist: boolean;
  aiWritten: boolean;
  /** Shown on the first screen. */
  notes: readonly string[];
  expressions: ReactNode;
  recall: ReactNode;
  production: ReactNode;
  /** More to do in this language, on the last screen. */
  further?: ReactNode;
  nextQuest?: NextQuest;
  error: string | null;
  onAnswer: (questionId: string, optionIndex: number) => void;
  onComplete: (activityId: string) => void;
}) {
  const { content, language } = session;
  const router = useRouter();
  const [steps] = useState(() => questSteps(session, dueWords));
  const [position, setPosition] = useState(() => resumeStep(session, steps, done, answers));
  /** The furthest step shown so far. */
  const [furthest, setFurthest] = useState(position);
  const [caught, setCaught] = useState<readonly CaughtPhrase[]>([]);
  const player = useRef<WatchPlayerHandle>(null);
  const body = useRef<HTMLDivElement>(null);
  /** When the screen last changed under the finger. */
  const settledAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const { stage, question: questionIndex } = steps[position];
  const question = questionIndex === undefined ? undefined : session.questions[questionIndex];
  const verbs = VERBS[content.type];
  const videoId = content.type === "video" ? youtubeVideoId(content.url) : null;
  const goal = WATCH_GOALS[level];
  const isDone = (name: QuestStage) => stageActivityIds(session, name).every((id) => done.has(id));

  // Every step is its own screen: it starts at its top.
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
    // A hidden step keeps its players: they must not go on talking, nor start once loaded.
    body.current?.querySelectorAll("audio").forEach((audio) => audio.pause());
    (heading.current ?? body.current)?.focus({ preventScroll: true });
  }, [position]);

  // Escape leaves the quest, except from a field, where it could lose what is being typed.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
      if (event.key === "Escape" && !typing && !event.defaultPrevented) router.push(pathHref(language));
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [router, language]);

  function next(complete: boolean) {
    if (Date.now() - settledAt.current < DOUBLE_TAP_MS) return;
    settledAt.current = Date.now();
    if (complete) stageActivityIds(session, stage).forEach(onComplete);
    const to = Math.min(position + 1, steps.length - 1);
    setPosition(to);
    setFurthest((at) => Math.max(at, to));
  }

  /** Nothing is undone: the answers and the texts are found as they were left. */
  function back() {
    if (Date.now() - settledAt.current < DOUBLE_TAP_MS) return;
    settledAt.current = Date.now();
    setPosition((at) => Math.max(at - 1, 0));
  }

  const titles: Record<Exclude<QuestStage, "done" | "question">, string> = {
    intro: verbs.before,
    content: verbs.now,
    phrases: "À retenir",
    words: "Tes mots",
    react: "Réagis",
  };

  const alert = error && (
    <p role="alert" className="mb-3 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
      {error}
    </p>
  );

  const contentPosition = steps.findIndex((step) => step.stage === "content");
  /** Steps with something under way: left, they are only hidden, and found again as they were. */
  const keptSteps: Partial<Record<QuestStage, ReactNode>> = {
    content: (
      <>
        {videoId ? (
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
                setCaught((all) => [...all, phrase]);
              }}
            />
          </div>
        ) : (
          <ContentStep content={content} introduced={contentPosition > 0} />
        )}
        {persist && <NoAccessButton sessionId={session.id} />}
      </>
    ),
    words: recall,
    react: production,
  };
  const kept = steps.map(
    (step, i) =>
      step.stage in keptSteps &&
      i <= furthest && (
        <Activity key={step.stage} mode={i === position ? "visible" : "hidden"}>
          <div className="voyage-step flex-1">{keptSteps[step.stage]}</div>
        </Activity>
      ),
  );

  if (stage === "done") {
    // Finished with nothing left aside: Leo moves on to the next place.
    const finished = session.activities.every((a) => done.has(a.id));
    return (
      <QuestFrame
        language={language}
        onBack={back}
        bodyRef={body}
        footer={
          // The links take the place of the last button: a double tap on it must not leave this screen.
          <div onClickCapture={(event) => {
            if (Date.now() - settledAt.current >= DOUBLE_TAP_MS) return;
            event.preventDefault();
            event.stopPropagation();
          }}>
            {alert}
            <Link href={pathHref(language, finished)} className={ACCENT_BUTTON}>
              Voir mon chemin
            </Link>
            {nextQuest && (
              <Link href={nextQuest.href} className={`flex items-center justify-center ${QUIET_BUTTON}`}>
                {nextQuest.label}
              </Link>
            )}
          </div>
        }
      >
        {/* One block, as on the other steps: the hidden steps stay in the same place, and so stay alive. */}
        <div key={position}>
          <div className="-mx-1 pt-1 sm:mx-0">
            <Celebration
              eyebrow={content.source.name}
              title={!finished ? "À tout à l’heure !" : caught.length > 0 ? "Belle écoute !" : verbs.cheer}
              streak={null}
              picture={
                <div className="relative -mx-5 mb-6 h-[30dvh]">
                  <Cover topics={content.topics} />
                </div>
              }
            />
          </div>
          <p className="mt-5 text-center text-[15px] text-ink-soft">
            {finished ? "Tu as avancé d’une étape sur ton chemin." : "Il te reste une étape : ta quête t’attend là où tu l’as laissée."}
          </p>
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
          {further && <div className="mt-6">{further}</div>}
        </div>
        {kept}
      </QuestFrame>
    );
  }

  const answered = question !== undefined && question.id in answers;

  return (
    <QuestFrame
      language={language}
      progress={{ value: position, total: steps.length - 1 }}
      onBack={position > 0 ? back : undefined}
      bodyRef={body}
      footer={
        <>
          {alert}
          {question && <QuestionFeedback key={question.id} question={question} chosen={answers[question.id]} />}
          {stage === "intro" && <MainButton onClick={() => next(true)}>Continuer</MainButton>}
          {question && (
            <MainButton onClick={() => next(questionIndex === session.questions.length - 1)} disabled={!answered}>
              Continuer
            </MainButton>
          )}
          {stage === "content" && <MainButton onClick={() => next(true)}>{verbs.did}</MainButton>}
          {stage === "phrases" && <MainButton onClick={() => next(true)}>Continuer</MainButton>}
          {/* The word quiz has its own buttons, and ticks its own step once finished. */}
          {stage === "words" && (isDone("words") ? <MainButton onClick={() => next(false)}>Continuer</MainButton> : <LaterButton onClick={() => next(false)} />)}
          {stage === "react" && (
            <>
              <MainButton onClick={() => next(true)}>J’ai terminé</MainButton>
              {!isDone("react") && <LaterButton onClick={() => next(false)} />}
            </>
          )}
        </>
      }
    >
      <div key={position} className={`voyage-step flex flex-col ${stage in keptSteps ? "" : "flex-1"}`}>
        {question ? (
          <>
            <p lang={content.language} dir="auto" className={`line-clamp-2 text-[15px] leading-snug text-ink-soft ${answered ? "[@media(max-height:620px)]:hidden" : ""}`}>
              {content.title}
            </p>
            <h1 ref={heading} tabIndex={-1} lang={language} dir="auto" className="mt-3 mb-5 [@media(max-height:620px)]:mt-0 [@media(max-height:620px)]:mb-3 font-serif text-[1.4rem] leading-snug font-semibold text-balance focus:outline-none">
              {question.prompt}
            </h1>
            {!answered && (
              <details className="mb-5">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-ink-soft underline underline-offset-4">Relire la présentation</summary>
                <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{content.summary}</p>
              </details>
            )}
            <QuestionStep language={language} question={question} chosen={answers[question.id]} onAnswer={(index) => {
                onAnswer(question.id, index);
                // The answer pressed is no longer a button: the keyboard goes on from the question.
                heading.current?.focus({ preventScroll: true });
              }} />
            {!answered && (!content.transcriptAvailable || aiWritten) && (
              <p className="mt-4 text-[13px] leading-snug text-muted">
                {!content.transcriptAvailable && `Question sur le titre et la présentation, pas sur ${verbs.notAbout}. `}
                {aiWritten && "Écrite par une IA, elle peut contenir une erreur."}
              </p>
            )}
          </>
        ) : (
          <h1 ref={heading} tabIndex={-1} className="mb-4 font-serif text-[1.75rem] leading-tight font-semibold tracking-tight focus:outline-none">
            {titles[stage as keyof typeof titles]}
          </h1>
        )}
        {position === 0 && notes.map((note) => (
          <p key={note} className="mb-4 text-sm leading-snug text-ink-soft">
            {note}
          </p>
        ))}
        {stage === "intro" && (
          <>
            <ContentIntro content={content} />
            {persist && <p className="mt-4 text-[13px] text-muted">Un mot t’échappe ? Touche-le pour voir ce qu’il veut dire et le garder.</p>}
          </>
        )}
        {stage === "phrases" && (
          <>
            {expressions}
            {aiWritten && <p className="mt-4 text-[13px] text-muted">Rédigé par une IA : une erreur est possible.</p>}
          </>
        )}
      </div>
      {kept}
    </QuestFrame>
  );
}

function MainButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={ACCENT_BUTTON}>
      {children}
    </button>
  );
}

function LaterButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={QUIET_BUTTON}>
      Plus tard
    </button>
  );
}
