"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  answerQuestion,
  requestWritingFeedback,
  saveExpression,
  saveProduction,
  setActivityDone,
} from "@/app/actions/mission";
import { setSpeechConsent } from "@/app/actions/speech";
import { reviewWord } from "@/app/actions/vocabulary";
import { callAction } from "@/components/app-update/call-action";
import { CheckIcon } from "@/components/icons";
import { WordLookupProvider } from "@/components/vocabulary/word-lookup";
import { accentVars, languageStyle } from "@/components/ui/language-style";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { Cover } from "@/components/voyage/cover";
import { youtubeVideoId } from "@/lib/content/youtube";
import { Card, Eyebrow, LanguageTag, ProgressBar } from "@/components/ui/primitives";
import { ACTIVITY_LABELS, topicLabel } from "@/lib/domain/labels";
import { recallTarget } from "@/lib/generation/plan-activities";
import type { CefrLevel, DateKey, Language } from "@/lib/schemas/common";
import type { ActionResult } from "@/app/actions/result";
import type { ReviewGrade, ReviewMode, VocabularyItem } from "@/lib/schemas/vocabulary";
import type { Topic } from "@/lib/schemas/preferences";
import type { MusicStyle } from "@/lib/schemas/music";
import { completedMinutes, missionMinutes, sessionMinutes } from "@/lib/domain/time-budget";
import type { LanguageSession, Mission, MissionProgress } from "@/lib/schemas/mission";
import type { WritingFeedbackResult, WritingReviewState } from "@/lib/schemas/writing-feedback";
import type { CaughtPhrase } from "./catch-phrase";
import { ContentCard } from "./content-card";
import { ExpressionList } from "./expression-list";
import { FurtherBlock } from "./further-block";
import { MissionProgressRail } from "./mission-progress-rail";
import { ProductionTask, type SpeechOptions } from "./production-task";
import { Quiz } from "./quiz";
import { NoAccessButton } from "./no-access-button";
import { RecallQuiz } from "./recall-quiz";
import { VideoSession } from "./video-session";

function toggle(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** Beyond this, a text save is reported as failed instead of showing « Enregistrement… » for ever. */
const SAVE_TIMEOUT_MS = 15_000;

/** The YouTube video a session is about, or null: such a session is played one screen at a time. */
function sessionVideo({ content }: LanguageSession): string | null {
  return content.type === "video" ? youtubeVideoId(content.url) : null;
}

type Answers = Readonly<Record<string, Readonly<Record<string, number>>>>;

/**
 * Interactive mission. Ticks, quiz answers and saved expressions are shown at once and saved by
 * server actions; a change the server refuses is rolled back and reported. `persist` is false in
 * the demo, where progress only lives in memory.
 */
export function MissionView({
  mission,
  progress,
  persist,
  canReviewWriting = false,
  requestedTopics = {},
  dueWords = {},
  today,
  header,
  furtherContents,
  reviewsLeft = {},
  musicStyles = [],
  speech,
  levels = {},
}: {
  mission: Mission;
  progress: MissionProgress;
  persist: boolean;
  canReviewWriting?: boolean;
  /** Domain asked for today, per language (« Demain, plutôt » of the day before). */
  requestedTopics?: Partial<Record<Language, Topic>>;
  /** Words due today per language (most overdue first), for the quiz block. */
  dueWords?: Partial<Record<Language, VocabularyItem[]>>;
  /** Today in the learner's time zone; required when a session has a quiz. */
  today?: DateKey;
  /** Title and banners, shown above the mission in the main column. */
  header?: ReactNode;
  /** « Pour aller plus loin »: more contents per language, rendered by the page. Absent = no block. */
  furtherContents?: Partial<Record<Language, ReactNode>>;
  /** Words still due per language once the quiz is done. */
  reviewsLeft?: Partial<Record<Language, number>>;
  /** Music styles chosen by the learner. */
  musicStyles?: MusicStyle[];
  /** Recorded speaking: the learner's consent and the longest recording per language. */
  speech?: { consent: boolean; maxSeconds: Partial<Record<Language, number>> };
  /** The learner's level per language; the content's level stands in for a missing one. */
  levels?: Partial<Record<Language, CefrLevel>>;
}) {
  // A video session has no screen for a word quiz with no word due: its step is done from the start.
  const [emptyRecalls] = useState(() =>
    mission.sessions
      .filter((session) => sessionVideo(session) && today !== undefined && !dueWords[session.language]?.length)
      .flatMap((session) => session.activities)
      .filter((a) => a.kind === "recall" && !progress.completedActivityIds.includes(a.id))
      .map((a) => a.id),
  );
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set([...progress.completedActivityIds, ...emptyRecalls]));
  const [answers, setAnswers] = useState<Answers>(progress.answers);
  const [savedExpressions, setSavedExpressions] = useState<ReadonlySet<string>>(
    () => new Set(progress.savedExpressionIds),
  );
  const [error, setError] = useState<string | null>(null);
  // The day starts on its video: the session opens by itself until it is finished.
  const [openSession, setOpenSession] = useState<string | null>(() => {
    const [first] = mission.sessions;
    return sessionVideo(first) && first.activities.some((a) => !done.has(a.id)) ? first.id : null;
  });

  // A closed video session is unmounted: what was written, corrected and reviewed since the page loaded
  // is kept here, so that opening it again never shows (nor saves) an older state.
  const [drafts, setDrafts] = useState(progress.drafts);
  const [reviews, setReviews] = useState(progress.writingReviews);
  const [reviewedWords, setReviewedWords] = useState<ReadonlySet<string>>(new Set());
  const [hiddenWords, setHiddenWords] = useState<ReadonlySet<string>>(new Set());

  const [caught, setCaught] = useState<Readonly<Record<string, readonly CaughtPhrase[]>>>({});
  /** The session just closed: the focus goes back to its card. */
  const [closedSession, setClosedSession] = useState<string | null>(null);

  function showSession(id: string | null) {
    setClosedSession(openSession);
    setHiddenWords(reviewedWords);
    setOpenSession(id);
  }

  /** Saves a change, rolling it back on screen if the server refuses it. */
  async function save(request: () => Promise<ActionResult>, rollback: () => void) {
    if (!persist) return;
    const result = await callAction(request);
    if (result.ok) return setError(null);
    rollback();
    setError(`Ce changement n’a pas été enregistré : ${result.error}`);
  }

  function handleToggleActivity(activityId: string) {
    const checked = !done.has(activityId);
    setDone((d) => toggle(d, activityId));
    void save(
      () => setActivityDone({ activityId, done: checked }),
      () => setDone((d) => toggle(d, activityId)),
    );
  }

  /** Ticks a step, never unticks it (the quiz once every word has an answer, the screens of a video session). */
  function handleComplete(activityId: string) {
    if (done.has(activityId)) return;
    setDone((d) => new Set(d).add(activityId));
    void save(
      () => setActivityDone({ activityId, done: true }),
      () => setDone((d) => toggle(d, activityId)),
    );
  }

  useEffect(() => {
    if (!persist) return;
    // Best effort: a step that is not saved is found again on the next visit.
    for (const activityId of emptyRecalls) void callAction(() => setActivityDone({ activityId, done: true }));
  }, [persist, emptyRecalls]);

  async function handleRecallReviewed(item: VocabularyItem, grade: ReviewGrade, mode: ReviewMode) {
    if (!persist) return;
    const result = await callAction(() =>
      reviewWord({ id: item.id, grade, mode, expectedReviewCount: item.review.reviewCount }),
    );
    if (result.ok) {
      setError(null);
      setReviewedWords((ids) => new Set(ids).add(item.id));
    } else setError(`« ${item.term} » n’a pas été enregistré : ${result.error}`);
  }

  function handleAnswer(sessionId: string, questionId: string, selectedIndex: number) {
    setAnswers((a) => ({ ...a, [sessionId]: { ...a[sessionId], [questionId]: selectedIndex } }));
    void save(
      () => answerQuestion({ sessionId, questionId, selectedIndex }),
      () =>
        setAnswers((a) => {
          const rest = Object.fromEntries(Object.entries(a[sessionId] ?? {}).filter(([id]) => id !== questionId));
          return { ...a, [sessionId]: rest };
        }),
    );
  }

  async function handleSaveProduction(sessionId: string, body: string): Promise<boolean> {
    const result = await callAction(() => saveProduction({ sessionId, body }), { timeoutMs: SAVE_TIMEOUT_MS });
    if (result.ok) {
      setError(null);
      setDrafts((all) => ({ ...all, [sessionId]: body }));
    } else setError(`Ton texte n’a pas été enregistré : ${result.error}`);
    return result.ok;
  }

  /** Asks for the review; the server ticks the writing step whatever the outcome, so do the same here. */
  async function handleRequestFeedback(
    session: LanguageSession,
    body: string,
    options?: { fromSpeech: true },
  ): Promise<WritingFeedbackResult | null> {
    const result = await callAction(() => requestWritingFeedback({ sessionId: session.id, body, ...options }));
    if (!result.ok) {
      setError(`La correction n’a pas pu être demandée : ${result.error}`);
      return null;
    }
    setError(null);
    const writingIds = session.activities.filter((a) => a.kind === "writing").map((a) => a.id);
    setDone((d) => new Set([...d, ...writingIds]));
    setDrafts((all) => ({ ...all, [session.id]: body }));
    const { data } = result;
    setReviews((all) => {
      const before = all[session.id];
      return {
        ...all,
        [session.id]:
          data.status === "ready"
            ? { feedback: data.feedback, reviewedText: data.reviewedText, attemptsLeft: data.attemptsLeft }
            : { feedback: before?.feedback ?? null, reviewedText: before?.reviewedText ?? null, attemptsLeft: data.status === "limit" ? 0 : data.attemptsLeft },
      };
    });
    return data;
  }

  function handleSaveExpression(sessionId: string, expressionId: string) {
    setSavedExpressions((s) => new Set(s).add(expressionId));
    void save(
      () => saveExpression({ sessionId, expressionId }),
      () =>
        setSavedExpressions((s) => {
          const next = new Set(s);
          next.delete(expressionId);
          return next;
        }),
    );
  }

  function sectionProps(session: LanguageSession): SessionProps {
    return {
      session,
      done,
      onToggleActivity: handleToggleActivity,
      answers: answers[session.id] ?? {},
      onAnswer: (questionId, optionIndex) => handleAnswer(session.id, questionId, optionIndex),
      savedExpressions,
      onSaveExpression: (expressionId) => handleSaveExpression(session.id, expressionId),
      draft: drafts[session.id] ?? "",
      onSaveProduction: persist ? (body) => handleSaveProduction(session.id, body) : undefined,
      onRequestFeedback:
        persist && canReviewWriting ? (body, options) => handleRequestFeedback(session, body, options) : undefined,
      review: reviews[session.id],
      canReportNoAccess: persist,
      requestedTopic: requestedTopics[session.language],
      speech:
        persist && speech?.maxSeconds[session.language]
          ? {
              sessionId: session.id,
              consent: speech.consent,
              maxSeconds: speech.maxSeconds[session.language]!,
              onConsent: async () => (await callAction(() => setSpeechConsent(true))).ok,
            }
          : undefined,
      recall:
        today
          ? {
              words: (dueWords[session.language] ?? []).filter((w) => !hiddenWords.has(w.id)),
              today,
              onReviewed: handleRecallReviewed,
              onComplete: handleComplete,
            }
          : undefined,
    };
  }

  const total = missionMinutes(mission);
  const doneMinutes = completedMinutes(mission, done);
  const finished = doneMinutes === total;

  const opened = mission.sessions.find((s) => s.id === openSession);
  const openedVideo = opened && sessionVideo(opened);
  if (opened && openedVideo) {
    return (
      <WordLookupProvider enabled={persist}>
        <SessionVideo
          {...sectionProps(opened)}
          videoId={openedVideo}
          level={levels[opened.language] ?? opened.content.difficulty}
          persist={persist}
          aiWritten={mission.exerciseSource === "ai"}
          error={error}
          caught={caught[opened.id] ?? []}
          onCaught={(phrase) => setCaught((all) => ({ ...all, [opened.id]: [...(all[opened.id] ?? []), phrase] }))}
          onComplete={handleComplete}
          onClose={() => showSession(null)}
        />
      </WordLookupProvider>
    );
  }

  return (
    // Desktop: the mission, and the day's progress in a sticky side column. Phone: one column, with
    // the progress as a sticky strip at the top instead.
    <WordLookupProvider enabled={persist}>
    <div data-wide className="lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-x-14">
      <div className="min-w-0 lg:max-w-[760px]">
      {header}
      {/* Sticky progress, always visible while scrolling through long content. */}
      <div className="sticky top-0 z-20 -mx-4 mb-6 border-b border-line bg-paper/90 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-[57px] lg:hidden">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-ink-soft">Progression</span>
          <span>
            {doneMinutes} / {total} min
          </span>
        </div>
        <ProgressBar value={doneMinutes / total} label="Progression de la mission" className="mt-2" />
      </div>

      {error && (
        <p role="alert" className="mb-6 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {persist && <p className="mb-6 text-sm text-muted">Un mot t’échappe ? Touche-le pour voir ce qu’il veut dire et le garder.</p>}

      <div className="space-y-12">
        {mission.sessions.map((session) => (
          <SessionSection key={session.id} {...sectionProps(session)} onOpen={() => showSession(session.id)} justClosed={closedSession === session.id} />
        ))}

        {finished && (
          <Card className="text-center" aria-live="polite">
            <p className="font-serif text-2xl font-semibold">Mission accomplie</p>
            <p className="mt-1 text-sm text-ink-soft">
              {total} minutes aujourd’hui · {savedExpressions.size} expressions mises de côté
            </p>
          </Card>
        )}

        {furtherContents && today && (
          <FurtherBlock
            finished={finished}
            languages={mission.sessions.map((s) => s.language)}
            contents={furtherContents}
            reviewsLeft={reviewsLeft}
            musicStyles={musicStyles}
            today={today}
            persist={persist}
          />
        )}
      </div>
      </div>

      <aside aria-label="Avancement de la mission" className="hidden lg:sticky lg:top-24 lg:block">
        <MissionProgressRail mission={mission} done={done} />
      </aside>
    </div>
    </WordLookupProvider>
  );
}

interface SessionProps {
  session: LanguageSession;
  done: ReadonlySet<string>;
  onToggleActivity: (id: string) => void;
  answers: Readonly<Record<string, number>>;
  onAnswer: (questionId: string, optionIndex: number) => void;
  savedExpressions: ReadonlySet<string>;
  onSaveExpression: (expressionId: string) => void;
  draft: string;
  onSaveProduction?: (body: string) => Promise<boolean>;
  onRequestFeedback?: (body: string, options?: { fromSpeech: true }) => Promise<WritingFeedbackResult | null>;
  speech?: SpeechOptions;
  review?: WritingReviewState;
  /** Offers « Je n’ai pas accès »; false in the demo, where nothing can be replaced. */
  canReportNoAccess: boolean;
  /** Domain the learner asked for today in this language, if any. */
  requestedTopic?: Topic;
  /** What the quiz block needs; absent, a quiz step is only a step to tick. */
  recall?: {
    words: readonly VocabularyItem[];
    today: DateKey;
    onReviewed: (item: VocabularyItem, grade: ReviewGrade, mode: ReviewMode) => Promise<void>;
    onComplete: (activityId: string) => void;
  };
}

/** The video session with the exercises of the mission inside it. */
function SessionVideo({
  videoId,
  level,
  persist,
  aiWritten,
  error,
  caught,
  onCaught,
  onComplete,
  onClose,
  ...props
}: SessionProps & {
  caught: readonly CaughtPhrase[];
  onCaught: (phrase: CaughtPhrase) => void;
  videoId: string;
  level: CefrLevel;
  persist: boolean;
  aiWritten: boolean;
  error: string | null;
  onComplete: (activityId: string) => void;
  onClose: () => void;
}) {
  const { session, done, answers, recall } = props;
  const { language } = session;
  const recallActivity = session.activities.find((a) => a.kind === "recall");
  return (
    <VideoSession
      session={session}
      videoId={videoId}
      level={level}
      dueWords={recall?.words.length ?? 0}
      done={done}
      persist={persist}
      answered={session.questions.every((q) => q.id in answers)}
      aiWritten={aiWritten}
      error={error}
      caught={caught}
      onCaught={onCaught}
      onComplete={onComplete}
      onClose={onClose}
      quiz={<Quiz language={language} questions={session.questions} answers={answers} onAnswer={props.onAnswer} />}
      expressions={
        <ExpressionList language={language} expressions={session.expressions} saved={props.savedExpressions} onSave={props.onSaveExpression} />
      }
      recall={
        recallActivity && recall ? (
          <RecallQuiz
            words={recall.words}
            target={recallTarget(recallActivity.estimatedMinutes)}
            today={recall.today}
            done={done.has(recallActivity.id)}
            onReviewed={recall.onReviewed}
            onComplete={() => recall.onComplete(recallActivity.id)}
          />
        ) : null
      }
      production={<SessionProduction {...props} />}
    />
  );
}

function SessionProduction({
  session,
  draft,
  onSaveProduction,
  onRequestFeedback,
  review,
  speech,
}: Pick<SessionProps, "session" | "draft" | "onSaveProduction" | "onRequestFeedback" | "review" | "speech">) {
  return (
    <ProductionTask
      language={session.language}
      task={session.production}
      initialText={draft}
      onSave={onSaveProduction}
      backupId={onSaveProduction ? session.id : undefined}
      onRequestFeedback={onRequestFeedback}
      initialReview={review}
      speech={speech}
    />
  );
}

/** The way into the video session, on the day's page. */
function VideoCard({
  session,
  finished,
  justClosed,
  onOpen,
}: {
  session: LanguageSession;
  finished: boolean;
  justClosed: boolean;
  onOpen: () => void;
}) {
  const { content } = session;
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (justClosed) button.current?.focus();
  }, [justClosed]);
  return (
    <div className="voyage" style={accentVars(session.language)}>
      <div className="relative aspect-video overflow-hidden rounded-3xl">
        <Cover topics={content.topics} />
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        {content.source.name} · {content.durationMinutes} min · {content.difficulty}
      </p>
      <h3 lang={content.language} className="mt-1 mb-4 font-serif text-2xl leading-tight font-semibold text-balance">
        {content.title}
      </h3>
      <button ref={button} type="button" onClick={onOpen} className={ACCENT_BUTTON}>
        {finished ? "Revoir la séance" : "Ouvrir la séance vidéo"}
      </button>
    </div>
  );
}

function SessionSection({
  onOpen,
  justClosed,
  ...props
}: SessionProps & { onOpen: () => void; justClosed: boolean }) {
  const { session } = props;
  if (!sessionVideo(session)) return <SessionExercises {...props} />;
  return (
    <section aria-labelledby={`session-${session.language}`} className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 id={`session-${session.language}`}>
          <LanguageTag language={session.language} />
        </h2>
        <span className="text-sm font-medium text-ink-soft">{sessionMinutes(session)} min</span>
      </div>
      <VideoCard session={session} finished={session.activities.every((a) => props.done.has(a.id))} justClosed={justClosed} onOpen={onOpen} />
      {props.canReportNoAccess && <NoAccessButton sessionId={session.id} />}
    </section>
  );
}

function SessionExercises({
  session,
  done,
  onToggleActivity,
  answers,
  onAnswer,
  savedExpressions,
  onSaveExpression,
  canReportNoAccess,
  requestedTopic,
  recall,
  ...production
}: SessionProps) {
  const { language } = session;
  const recallActivity = session.activities.find((a) => a.kind === "recall");
  const style = languageStyle(language);

  return (
    <section aria-labelledby={`session-${language}`} className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 id={`session-${language}`}>
          <LanguageTag language={language} />
        </h2>
        <span className="text-sm font-medium text-ink-soft">{sessionMinutes(session)} min</span>
      </div>

      {recallActivity && recall && (
        <Card>
          <RecallQuiz
            words={recall.words}
            target={recallTarget(recallActivity.estimatedMinutes)}
            today={recall.today}
            done={done.has(recallActivity.id)}
            onReviewed={recall.onReviewed}
            onComplete={() => recall.onComplete(recallActivity.id)}
          />
        </Card>
      )}

      <ContentCard content={session.content} sessionId={canReportNoAccess ? session.id : undefined} />

      {requestedTopic && !session.content.topics.includes(requestedTopic) && (
        <p className="px-1 text-[13px] leading-relaxed text-muted">
          Pas de contenu {topicLabel(requestedTopic).toLocaleLowerCase("fr")} à ton niveau aujourd’hui : voici un autre sujet.
        </p>
      )}

      <Card>
        <Eyebrow className="mb-3">Étapes</Eyebrow>
        <ul className="space-y-1">
          {session.activities.map((activity) => {
            const checked = done.has(activity.id);
            return (
              <li key={activity.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => onToggleActivity(activity.id)}
                  className="-mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-2xl px-2 py-2.5 text-left transition-colors hover:bg-surface-sunk"
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] transition-colors ${
                      checked ? `border-transparent ${style.bg} text-paper` : "border-line"
                    }`}
                  >
                    {checked && <CheckIcon width={14} height={14} strokeWidth={2.6} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[15px] ${checked ? "text-muted line-through" : ""}`}>
                      {activity.title}
                    </span>
                    <span className="text-xs text-muted">{ACTIVITY_LABELS[activity.kind]}</span>
                  </span>
                  <span className="text-xs font-medium text-muted">{activity.estimatedMinutes} min</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      {session.questions.length > 0 && (
        <Card>
          <Eyebrow className="mb-4">Compréhension</Eyebrow>
          <Quiz language={language} questions={session.questions} answers={answers} onAnswer={onAnswer} />
        </Card>
      )}

      {session.expressions.length > 0 && (
        <Card>
          <Eyebrow className="mb-4">À retenir</Eyebrow>
          <ExpressionList
            language={language}
            expressions={session.expressions}
            saved={savedExpressions}
            onSave={onSaveExpression}
          />
        </Card>
      )}

      <Card>
        <SessionProduction session={session} {...production} />
      </Card>
    </section>
  );
}
