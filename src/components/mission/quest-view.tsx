"use client";

import { useRouter } from "next/navigation";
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
import type { ActionResult } from "@/app/actions/result";
import { callAction } from "@/components/app-update/call-action";
import { WordLookupProvider } from "@/components/vocabulary/word-lookup";
import { topicLabel } from "@/lib/domain/labels";
import { recallTarget } from "@/lib/generation/plan-activities";
import type { CefrLevel, DateKey } from "@/lib/schemas/common";
import type { LanguageSession, Mission, MissionProgress } from "@/lib/schemas/mission";
import type { MusicStyle } from "@/lib/schemas/music";
import type { Topic } from "@/lib/schemas/preferences";
import type { ReviewGrade, ReviewMode, VocabularyItem } from "@/lib/schemas/vocabulary";
import type { WritingFeedbackResult } from "@/lib/schemas/writing-feedback";
import { ExpressionList } from "./expression-list";
import { FurtherBlock } from "./further-block";
import type { NextQuest } from "./next-quest";
import { ProductionTask, reviewAfter, type ProductionDraft } from "./production-task";
import { QuestSession } from "./quest-session";
import { RecallQuiz } from "./recall-quiz";

/** Beyond this, a text save is reported as failed instead of showing « Enregistrement… » for ever. */
const SAVE_TIMEOUT_MS = 15_000;

function without(set: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(set);
  next.delete(id);
  return next;
}

/**
 * The quest of one language and what it saves. Steps, answers and saved expressions are shown at once and saved by
 * server actions; a change the server refuses is rolled back and reported. `persist` is false in the demo, where
 * progress only lives in memory.
 */
export function QuestView({
  session,
  progress,
  persist,
  level,
  today,
  exerciseSource,
  canReviewWriting = false,
  requestedTopic,
  dueWords = [],
  furtherContents,
  reviewsLeft = 0,
  musicStyles = [],
  speech,
  nextQuest,
}: {
  session: LanguageSession;
  progress: MissionProgress;
  persist: boolean;
  level: CefrLevel;
  /** Today in the learner's time zone. */
  today: DateKey;
  /** Who wrote the exercises; null when unknown. */
  exerciseSource?: Mission["exerciseSource"];
  canReviewWriting?: boolean;
  /** Domain asked for today (« Demain, plutôt » of the day before). */
  requestedTopic?: Topic;
  /** Words due today in this language, most overdue first. */
  dueWords?: readonly VocabularyItem[];
  /** « Pour aller plus loin »: more contents, rendered by the page. */
  furtherContents?: ReactNode;
  /** Words still due once the quiz is done. */
  reviewsLeft?: number;
  musicStyles?: MusicStyle[];
  /** Recorded speaking: the learner's consent and the longest recording. */
  speech?: { consent: boolean; maxSeconds: number };
  nextQuest?: NextQuest;
}) {
  const { id: sessionId, language } = session;
  const recallActivity = session.activities.find((a) => a.kind === "recall");
  // The words due when the quest opens: those reviewed since must not change its screens.
  const [words] = useState(dueWords);
  // A word quiz with no word due has no screen: its step is done from the start.
  const [emptyRecall] = useState(() =>
    recallActivity && words.length === 0 && !progress.completedActivityIds.includes(recallActivity.id) ? recallActivity.id : null,
  );
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set([...progress.completedActivityIds, ...(emptyRecall ? [emptyRecall] : [])]));
  const [answers, setAnswers] = useState<Readonly<Record<string, number>>>(progress.answers[sessionId] ?? {});
  const [saved, setSaved] = useState<ReadonlySet<string>>(() => new Set(progress.savedExpressionIds));
  // What the steps would lose when the learner moves on, then comes back.
  const [savedText, setSavedText] = useState(progress.drafts[sessionId] ?? "");
  const [draft, setDraft] = useState<ProductionDraft>();
  const [review, setReview] = useState(progress.writingReviews[sessionId]);
  const [reviewing, setReviewing] = useState(false);
  const [consent, setConsent] = useState(speech?.consent ?? false);
  const [reviewed, setReviewed] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();
  /** Requests still running, and whether the learner has left (or is leaving) the quest. */
  const pending = useRef(0);
  const away = useRef(false);
  const recallSaved = useRef(false);

  useEffect(() => {
    away.current = false;
    return () => {
      away.current = true;
    };
  }, []);

  /** A page opened before the last save ended shows the quest as it was: it is read again once everything is saved. */
  async function send<T>(request: () => Promise<ActionResult<T>>, options?: { timeoutMs: number }): Promise<ActionResult<T>> {
    pending.current += 1;
    const result = await callAction(request, options);
    pending.current -= 1;
    if (pending.current === 0 && away.current) router.refresh();
    return result;
  }

  /** Ticks the empty word quiz along with a first real step: opening the quest is not studying. */
  function saveEmptyRecall() {
    if (!persist || !emptyRecall || recallSaved.current) return;
    recallSaved.current = true;
    // Best effort: a step that is not saved is found again on the next visit.
    void send(() => setActivityDone({ activityId: emptyRecall, done: true }));
  }

  const resumed = useRef(progress.completedActivityIds.length > 0);
  useEffect(() => {
    if (resumed.current) saveEmptyRecall();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the quest opens
  }, []);

  /** Saves a change, rolling it back on screen if the server refuses it. */
  async function save(request: () => Promise<ActionResult>, rollback: () => void) {
    if (!persist) return;
    const result = await send(request);
    if (result.ok) return setError(null);
    rollback();
    setError(`Ce changement n’a pas été enregistré : ${result.error}`);
  }

  function handleComplete(activityId: string) {
    saveEmptyRecall();
    if (done.has(activityId)) return;
    setDone((d) => new Set(d).add(activityId));
    void save(
      () => setActivityDone({ activityId, done: true }),
      () => setDone((d) => without(d, activityId)),
    );
  }

  async function handleReviewed(item: VocabularyItem, grade: ReviewGrade, mode: ReviewMode) {
    setReviewed((all) => new Set(all).add(item.id));
    if (!persist) return;
    const result = await send(() => reviewWord({ id: item.id, grade, mode, expectedReviewCount: item.review.reviewCount }));
    setError(result.ok ? null : `« ${item.term} » n’a pas été enregistré : ${result.error}`);
  }

  function handleAnswer(questionId: string, selectedIndex: number) {
    setAnswers((a) => ({ ...a, [questionId]: selectedIndex }));
    void save(
      () => answerQuestion({ sessionId, questionId, selectedIndex }),
      () => setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => id !== questionId))),
    );
  }

  async function handleSaveProduction(body: string): Promise<boolean> {
    const result = await send(() => saveProduction({ sessionId, body }), { timeoutMs: SAVE_TIMEOUT_MS });
    if (result.ok) setSavedText(body);
    setError(result.ok ? null : `Ton texte n’a pas été enregistré : ${result.error}`);
    return result.ok;
  }

  /** Asks for the review; the server ticks the writing step whatever the outcome, so do the same here. */
  async function handleRequestFeedback(body: string, options?: { fromSpeech: true }): Promise<WritingFeedbackResult | null> {
    setReviewing(true);
    const result = await send(() => requestWritingFeedback({ sessionId, body, ...options }));
    setReviewing(false);
    if (!result.ok) {
      setError(`La correction n’a pas pu être demandée : ${result.error}`);
      return null;
    }
    setError(null);
    setSavedText(body);
    setReview((current) => reviewAfter(current, result.data));
    setDone((d) => new Set([...d, ...session.activities.filter((a) => a.kind === "writing").map((a) => a.id)]));
    return result.data;
  }

  function handleSaveExpression(expressionId: string) {
    setSaved((s) => new Set(s).add(expressionId));
    void save(
      () => saveExpression({ sessionId, expressionId }),
      () => setSaved((s) => without(s, expressionId)),
    );
  }

  return (
    <WordLookupProvider enabled={persist}>
      {/* Any link leaves the quest. */}
      <div
        onClickCapture={(event) => {
          if ((event.target as Element).closest("a[href^='/']")) away.current = true;
        }}
      >
        <QuestSession
          session={session}
          level={level}
          dueWords={words.length}
          done={done}
          answers={answers}
          persist={persist}
          aiWritten={exerciseSource === "ai"}
          error={error}
          nextQuest={nextQuest}
          onAnswer={handleAnswer}
          onComplete={handleComplete}
          notes={[
            ...(requestedTopic && !session.content.topics.includes(requestedTopic)
              ? [`Pas de contenu ${topicLabel(requestedTopic).toLocaleLowerCase("fr")} à ton niveau aujourd’hui : voici un autre sujet.`]
              : []),
            ...(exerciseSource === "template" ? ["Exercices simplifiés : la rédaction par IA n’était pas disponible aujourd’hui."] : []),
          ]}
          expressions={<ExpressionList language={language} expressions={session.expressions} saved={saved} onSave={handleSaveExpression} />}
          recall={
            recallActivity && (
              <RecallQuiz
                // Coming back in the middle: the words already answered are not asked again.
                words={words.filter((word) => !reviewed.has(word.id))}
                target={recallTarget(recallActivity.estimatedMinutes) - reviewed.size}
                today={today}
                done={done.has(recallActivity.id)}
                onReviewed={handleReviewed}
                onComplete={() => handleComplete(recallActivity.id)}
              />
            )
          }
          production={
            <ProductionTask
              language={language}
              task={session.production}
              initialText={savedText}
              draft={draft}
              onDraft={setDraft}
              onSave={persist ? handleSaveProduction : undefined}
              backupId={persist ? sessionId : undefined}
              onRequestFeedback={persist && canReviewWriting ? handleRequestFeedback : undefined}
              review={review}
              reviewing={reviewing}
              speech={
                persist && speech
                  ? {
                      sessionId,
                      ...speech,
                      consent,
                      onConsent: async () => {
                        const { ok } = await callAction(() => setSpeechConsent(true));
                        if (ok) setConsent(true);
                        return ok;
                      },
                    }
                  : undefined
              }
            />
          }
          further={
            <FurtherBlock
              languages={[language]}
              contents={{ [language]: furtherContents }}
              reviewsLeft={{ [language]: reviewsLeft }}
              musicStyles={musicStyles}
              today={today}
              persist={persist}
            />
          }
        />
      </div>
    </WordLookupProvider>
  );
}
