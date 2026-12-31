"use client";

import { useEffect, useRef, useState } from "react";
import { PILL_BUTTON_CLASS } from "@/components/ui/listen-button";

/** Formats tried in order: iOS Safari only records MP4/AAC, Chrome and Firefox WebM or Ogg/Opus. */
const MIME_CANDIDATES = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];

/** True when the browser can record from the microphone. */
export function canRecordVoice(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

function pickMimeType(): string | undefined {
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported?.(type));
}

const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

type Phase = "idle" | "recording" | "recorded" | "sending";

/**
 * Records the learner, at most `maxSeconds`, then lets them listen before sending. The microphone
 * is released as soon as recording stops, and when the screen is left: what was said until then is kept.
 */
export function VoiceRecorder({
  maxSeconds,
  onSend,
}: {
  maxSeconds: number;
  /** Sends the recording; resolves once it is handled (the recorder then resets). */
  onSend: (audio: Blob) => Promise<void>;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [audio, setAudio] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const playback = useRef<HTMLAudioElement>(null);
  const onScreen = useRef(false);

  function release() {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }

  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
    };
  }, []);

  useEffect(() => {
    if (!audio || !playback.current) return;
    const url = URL.createObjectURL(audio);
    playback.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [audio]);

  async function start() {
    setError(null);
    setAudio(null);
    let media: MediaStream;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError("Micro inaccessible. Autorise-le dans les réglages du navigateur, ou écris ton texte.");
      return;
    }
    // Allowed after the learner left the screen: the microphone must not stay open.
    if (!onScreen.current) {
      media.getTracks().forEach((t) => t.stop());
      setPhase("idle");
      return;
    }
    stream.current = media;
    const mimeType = pickMimeType();
    const rec = new MediaRecorder(media, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onstop = () => {
      release();
      setAudio(new Blob(chunks, { type: rec.mimeType || mimeType || "audio/webm" }));
      setPhase("recorded");
    };
    recorder.current = rec;
    rec.start();
    setElapsed(0);
    setPhase("recording");
    const startedAt = Date.now();
    timer.current = setInterval(() => {
      const seconds = Math.floor((Date.now() - startedAt) / 1000);
      setElapsed(seconds);
      if (seconds >= maxSeconds && rec.state === "recording") rec.stop();
    }, 250);
  }

  function stop() {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function send() {
    if (!audio) return;
    setPhase("sending");
    try {
      await onSend(audio);
    } finally {
      setAudio(null);
      setPhase("idle");
    }
  }

  return (
    <div className="space-y-3">
      {phase === "idle" && (
        <button type="button" onClick={start} className={PILL_BUTTON_CLASS}>
          Enregistrer ({formatTime(maxSeconds)} max)
        </button>
      )}
      {phase === "recording" && (
        <div className="flex flex-wrap items-center gap-3">
          <span role="status" className="text-sm font-medium text-danger">
            ● {formatTime(elapsed)} / {formatTime(maxSeconds)}
          </span>
          <button type="button" onClick={stop} className={PILL_BUTTON_CLASS}>
            Arrêter
          </button>
        </div>
      )}
      {(phase === "recorded" || phase === "sending") && audio && (
        <div className="space-y-3">
          <audio ref={playback} controls className="w-full" />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={send} disabled={phase === "sending"} className={PILL_BUTTON_CLASS}>
              {phase === "sending" ? "Transcription…" : "Envoyer"}
            </button>
            <button type="button" onClick={start} disabled={phase === "sending"} className={PILL_BUTTON_CLASS}>
              Recommencer
            </button>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
