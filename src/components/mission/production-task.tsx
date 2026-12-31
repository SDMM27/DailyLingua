"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { MicIcon, PenIcon } from "@/components/icons";
import type { Language } from "@/lib/schemas/common";
import { MAX_PRODUCTION_LENGTH, type ProductionTask as ProductionTaskData } from "@/lib/schemas/mission";
import {
  meaningfulLength,
  WRITING_FEEDBACK_LIMITS,
  type WritingFeedbackResult,
  type WritingReviewState,
} from "@/lib/schemas/writing-feedback";
import { PILL_BUTTON_CLASS } from "@/components/ui/listen-button";
import { backUpDraft, clearDraftBackup, readDraftBackup } from "./draft-backup";
import { SpeakAloud } from "./speak-aloud";
import { VoiceRecorder, canRecordVoice } from "./voice-recorder";
import { TappableText } from "@/components/vocabulary/word-lookup";
import { WritingFeedbackCard } from "./writing-feedback-card";

function countWords(text: string): number {
  return text.trim() === "" ? 0 : text.trim().split(/\s+/u).length;
}

/** Quiet time after the last keystroke before the text is saved. */
const SAVE_DELAY_MS = 800;

/** The character counter shows once the text passes this share of the limit. */
const COUNTER_THRESHOLD = 0.8;

/** What is on screen and not saved anywhere else: given back when the learner returns to the task. */
export interface ProductionDraft {
  text: string;
  fromSpeech: boolean;
  way: "speak" | "write";
}

/** The state of the reviews once an attempt got its answer. */
export function reviewAfter(review: WritingReviewState | undefined, result: WritingFeedbackResult): WritingReviewState {
  if (result.status === "ready") return { feedback: result.feedback, reviewedText: result.reviewedText, attemptsLeft: result.attemptsLeft };
  return {
    feedback: review?.feedback ?? null,
    reviewedText: review?.reviewedText ?? null,
    attemptsLeft: result.status === "limit" ? 0 : result.attemptsLeft,
  };
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Recorded speaking for a spoken task: given for a signed-in learner whose language can be transcribed. */
export interface SpeechOptions {
  sessionId: string;
  /** Already agreed to send their voice for transcription. */
  consent: boolean;
  maxSeconds: number;
  /** Saves the consent; resolves to whether it was saved. */
  onConsent: () => Promise<boolean>;
}

const noSubscription = () => () => {};

const STATUS_LABELS: Record<SaveStatus, string> = {
  idle: "",
  saving: "Enregistrement…",
  saved: "Enregistré",
  error: "Non enregistré",
};

/**
 * `onSave` is given when the text can be saved (signed-in user): it is called shortly after the
 * user stops typing and resolves to whether the text was saved. In the demo it is left out.
 * `onRequestFeedback` is given when the text can also be reviewed: it saves the text, ticks the
 * writing step and resolves to the review (null if the request itself failed).
 * `backupId` (the session) keeps a copy of the unsaved text in the browser, put back on the next visit.
 */
export function ProductionTask({
  language,
  task,
  initialText = "",
  draft,
  onDraft,
  onSave,
  backupId,
  onRequestFeedback,
  review,
  reviewing = false,
  speech,
}: {
  language: Language;
  task: ProductionTaskData;
  /** The text known to be saved. */
  initialText?: string;
  /** What was left on screen the last time, and where to keep it. */
  draft?: ProductionDraft;
  onDraft?: (draft: ProductionDraft) => void;
  onSave?: (text: string) => Promise<boolean>;
  backupId?: string;
  onRequestFeedback?: (text: string, options?: { fromSpeech: true }) => Promise<WritingFeedbackResult | null>;
  review?: WritingReviewState;
  /** A review asked for is still being written. */
  reviewing?: boolean;
  speech?: SpeechOptions;
}) {
  const [text, setText] = useState(draft?.text ?? initialText);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const loading = reviewing;
  const [notice, setNotice] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const lastSaved = useRef(initialText);
  /** Last text a save was planned or sent for. */
  const requested = useRef(initialText);
  /** Plans a save again when the text on screen went back to an older one while a save was running. */
  const [resave, setResave] = useState(0);
  const latest = useRef({ text, onSave });
  const textareaId = useId();
  // Known on the client only: the server renders the written version, the browser may add speaking.
  const canRecord = useSyncExternalStore(noSubscription, canRecordVoice, () => false);
  const speaking = Boolean(speech) && task.mode === "spoken" && canRecord;
  const [way, setWay] = useState(draft?.way ?? "speak");
  const [consent, setConsent] = useState(speech?.consent ?? false);
  const [fromSpeech, setFromSpeech] = useState(draft?.fromSpeech ?? false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const speakMode = speaking && way === "speak";

  useEffect(() => {
    latest.current = { text, onSave };
  });

  const keepDraft = useRef(onDraft);
  useEffect(() => {
    keepDraft.current?.({ text, fromSpeech, way });
  }, [text, fromSpeech, way]);

  // The browser's copy is only readable after hydration; putting it back also saves it (effect below).
  useEffect(() => {
    const backup = backupId ? readDraftBackup(backupId, lastSaved.current) : null;
    if (backup !== null) setText(backup);
  }, [backupId]);

  const canSave = Boolean(onSave);
  useEffect(() => {
    if (!canSave || text === lastSaved.current) return;
    if (backupId) backUpDraft(backupId, text, lastSaved.current);
    requested.current = text;
    const timer = setTimeout(async () => {
      // A review request may have saved this text meanwhile: an older save must not overwrite it.
      if (lastSaved.current === text) return;
      setStatus("saving");
      const ok = await latest.current.onSave!(text);
      if (ok) {
        lastSaved.current = text;
        // Typed on meanwhile: the copy holds the newer text, keep it until that one is saved.
        if (backupId) {
          if (latest.current.text === text) clearDraftBackup(backupId);
          else backUpDraft(backupId, latest.current.text, text);
        }
        if (latest.current.text !== requested.current) setResave((n) => n + 1);
      }
      // Not the text on screen any more: its own save tells the status.
      if (latest.current.text === text) setStatus(ok ? "saved" : "error");
    }, SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, canSave, backupId, resave]);

  // Leaving the page within the delay must not lose the last words.
  useEffect(
    () => () => {
      const { text: current, onSave: save } = latest.current;
      if (save && current !== lastSaved.current) void save(current);
    },
    [],
  );

  function handleChange(value: string) {
    setText(value);
    // Back to the saved text: nothing left to save, nor to keep in the browser.
    if (!onSave || value !== lastSaved.current) return;
    if (backupId) clearDraftBackup(backupId);
    setStatus("saved");
  }

  async function handleRequestFeedback() {
    if (!onRequestFeedback || loading) return;
    const body = text;
    setNotice(null);
    const result = fromSpeech ? await onRequestFeedback(body, { fromSpeech: true }) : await onRequestFeedback(body);
    if (!result) return;
    // The server saved the text it was sent.
    lastSaved.current = body;
    if (backupId && latest.current.text === body) clearDraftBackup(backupId);
    setStatus("saved");
    if (result.status === "ready") return;
    setNotice(
      result.status === "limit"
        ? `Tu as utilisé les ${WRITING_FEEDBACK_LIMITS.attemptsPerSession} corrections de ce texte.`
        : "La correction n’est pas disponible pour l’instant. Ton texte est enregistré et l’étape est cochée.",
    );
  }

  async function giveConsent() {
    if (!speech) return;
    if (await speech.onConsent()) setConsent(true);
    else setSpeechError("Ton accord n’a pas pu être enregistré. Réessaie dans un instant.");
  }

  async function transcribeRecording(audio: Blob) {
    if (!speech) return;
    setSpeechError(null);
    const form = new FormData();
    form.set("sessionId", speech.sessionId);
    form.set("audio", audio, "speech");
    try {
      const response = await fetch("/api/transcribe", { method: "POST", body: form });
      const body = (await response.json().catch(() => ({}))) as { text?: string; error?: string };
      if (response.ok && body.text) {
        setText(body.text);
        setFromSpeech(true);
        return;
      }
      setSpeechError(body.error ?? "La transcription n’a pas abouti. Réessaie, ou écris ton texte.");
    } catch {
      setSpeechError("La transcription n’a pas abouti. Réessaie, ou écris ton texte.");
    }
  }

  function writeInstead() {
    setWay("write");
    setFromSpeech(false);
    setSpeechError(null);
  }

  const attemptsLeft = review?.attemptsLeft ?? WRITING_FEEDBACK_LIMITS.attemptsPerSession;
  const tooShort = meaningfulLength(text) < WRITING_FEEDBACK_LIMITS.minChars;
  const alreadyReviewed = review?.reviewedText != null && text === review.reviewedText;
  const outdated = Boolean(review?.feedback) && !alreadyReviewed;
  const canRequest = !tooShort && !loading && attemptsLeft > 0 && !alreadyReviewed;
  const showCounter = text.length > MAX_PRODUCTION_LENGTH * COUNTER_THRESHOLD;
  const Icon = task.mode === "writing" ? PenIcon : MicIcon;
  const heading = { writing: "Production écrite", spoken: "Écrire puis dire", speaking: "Production orale" }[task.mode];
  // Speaking steps: on the native version once corrected; otherwise on the learner's own text,
  // as soon as it is meaningful and no correction can still come (demo, old review without
  // native version, unavailable, limit reached).
  const nativeVersion = review?.feedback?.nativeVersion;
  const showSpeakAloud =
    task.mode === "spoken" && (Boolean(nativeVersion) || (!tooShort && (!onRequestFeedback || review !== undefined)));

  return (
    <div>
      <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted uppercase">
        <Icon width={15} height={15} />
        {heading}
        {task.targetLength && <span className="font-normal normal-case">· {task.targetLength}</span>}
      </p>
      <p lang={language} className="mt-2 font-serif text-xl leading-snug font-semibold">
        <TappableText language={language} text={task.prompt} />
      </p>
      {task.hints.length > 0 && (
        <details className="mt-1">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-ink-soft underline underline-offset-4">Un coup de pouce</summary>
          <ul className="space-y-1.5">
            {task.hints.map((hint) => (
              <li key={hint} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
                <span className="mt-2 size-1 shrink-0 rounded-full bg-muted" aria-hidden="true" />
                {hint}
              </li>
            ))}
          </ul>
        </details>
      )}

      {task.mode !== "speaking" ? (
        <div className="mt-4">
          {speaking && (
            <div className="mb-4 space-y-3">
              {speakMode && !consent ? (
                <div className="rounded-2xl border border-line px-4 py-3 text-[13px] leading-relaxed text-ink-soft">
                  <p>
                    Pour corriger ce que tu dis, ton enregistrement est envoyé à AssemblyAI, un service de
                    transcription dont les serveurs sont dans l’Union européenne. Il est supprimé chez eux dès que
                    le texte est lu ; Daily Lingua ne garde que le texte. Tu peux retirer ton accord dans les
                    préférences.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={giveConsent} className={PILL_BUTTON_CLASS}>
                      J’accepte
                    </button>
                    <button type="button" onClick={writeInstead} className={PILL_BUTTON_CLASS}>
                      Écrire plutôt
                    </button>
                  </div>
                </div>
              ) : speakMode ? (
                <>
                  <VoiceRecorder maxSeconds={speech!.maxSeconds} onSend={transcribeRecording} />
                  <button type="button" onClick={writeInstead} className="text-sm text-ink-soft underline underline-offset-4">
                    Écrire plutôt
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setWay("speak")} className="text-sm text-ink-soft underline underline-offset-4">
                  M’enregistrer plutôt
                </button>
              )}
              {speechError && (
                <p role="alert" className="text-sm text-danger">
                  {speechError}
                </p>
              )}
            </div>
          )}
          <label htmlFor={textareaId} className={fromSpeech ? "mb-1.5 block text-xs font-medium text-muted" : "sr-only"}>
            {fromSpeech ? "Ce que tu as dit (transcription automatique)" : "Ton texte"}
          </label>
          <textarea
            id={textareaId}
            lang={language}
            value={text}
            onChange={(e) => handleChange(e.target.value)}
            rows={6}
            maxLength={MAX_PRODUCTION_LENGTH}
            readOnly={loading || fromSpeech}
            placeholder="Écris ici…"
            className="w-full resize-y rounded-2xl border border-line bg-surface px-4 py-3 font-serif leading-relaxed placeholder:text-muted focus:border-ink-soft focus:outline-none"
          />
          <p className="mt-1.5 flex justify-between gap-3 text-xs text-muted">
            <span role="status" className={status === "error" ? "text-danger" : ""}>
              {STATUS_LABELS[status]}
            </span>
            <span>
              {showCounter && `${text.length} / ${MAX_PRODUCTION_LENGTH} caractères · `}
              {countWords(text)} mots
            </span>
          </p>

          {onRequestFeedback && (
            <div className="mt-4">
              <button
                type="button"
                onClick={() => void handleRequestFeedback()}
                disabled={!canRequest}
                className="min-h-12 w-full rounded-2xl border-2 border-ink px-5 py-3 text-[15px] font-semibold transition-opacity disabled:opacity-40"
              >
                {outdated
                  ? `Corriger à nouveau (${attemptsLeft} restante${attemptsLeft > 1 ? "s" : ""})`
                  : "Terminer et obtenir une correction"}
              </button>
              {tooShort && !loading && (
                <p className="mt-2 text-xs text-muted">Écris au moins quelques phrases pour obtenir une correction.</p>
              )}
              {loading && (
                <p role="status" className="mt-2 text-sm text-ink-soft">
                  Correction en cours…
                </p>
              )}
              {notice && !loading && <p className="mt-2 text-sm text-ink-soft">{notice}</p>}
            </div>
          )}

          {review?.feedback && (
            <div className="mt-5 rounded-2xl bg-surface-sunk px-4 py-4">
              <p className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">Correction</p>
              {outdated && (
                <p className="mb-3 text-[13px] text-ink-soft">
                  Cette correction porte sur une version précédente de ton texte.
                </p>
              )}
              <WritingFeedbackCard language={language} feedback={review.feedback} hideNativeVersion={hidden} />
            </div>
          )}

          {showSpeakAloud && (
            <SpeakAloud
              language={language}
              nativeVersion={nativeVersion}
              ownText={text}
              hidden={hidden}
              onToggleHidden={() => setHidden((h) => !h)}
            />
          )}
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-3 text-[13px] leading-relaxed text-muted">
          Parle à voix haute, même seul·e : le but est la fluidité.
        </p>
      )}
    </div>
  );
}
