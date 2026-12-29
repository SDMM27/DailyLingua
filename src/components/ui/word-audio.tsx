"use client";

import { createContext, useContext, type ReactNode } from "react";
import { readingTimeoutMs } from "@/lib/domain/reading-timeout";
import type { Language } from "@/lib/schemas/common";

const WordAudioContext = createContext(false);

/** `enabled`: the server can read words and corrected texts aloud (`/api/word-audio`). */
export function WordAudioProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  return <WordAudioContext value={enabled}>{children}</WordAudioContext>;
}

export function useWordAudio(): boolean {
  return useContext(WordAudioContext);
}

/** Clips kept in memory, so that listening again asks nothing of the server. */
const MAX_CLIPS = 50;
const clips = new Map<string, string>();
/** Clips on their way: stopping then listening again must not send the text twice. */
const loading = new Map<string, Promise<string>>();

/** A tenth of a second of silence (8 kHz, 8 bits, mono). */
function silence(): string {
  const samples = 800;
  const int32 = (n: number) => String.fromCharCode(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >> 24) & 255);
  const format = `${int32(16)}\x01\x00\x01\x00${int32(8000)}${int32(8000)}\x01\x00\x08\x00`;
  return `data:audio/wav;base64,${btoa(`RIFF${int32(36 + samples)}WAVEfmt ${format}data${int32(samples)}${"\x80".repeat(samples)}`)}`;
}

function loadClip(text: string, language: Language): Promise<string> {
  const key = `${language}:${text}`;
  const pending = loading.get(key) ?? fetchClip(text, language).finally(() => loading.delete(key));
  loading.set(key, pending);
  return pending;
}

async function fetchClip(text: string, language: Language): Promise<string> {
  const response = await fetch("/api/word-audio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
    signal: AbortSignal.timeout(readingTimeoutMs(text) + 2000),
  });
  // A session that ended answers with the sign-in page.
  if (!response.ok || !response.headers.get("Content-Type")?.startsWith("audio/")) throw new Error("no audio");
  const url = URL.createObjectURL(await response.blob());
  // The oldest clip makes room, unless it is the one being played.
  const oldest = [...clips].find(([, clip]) => clip !== element?.src);
  if (clips.size >= MAX_CLIPS && oldest) {
    URL.revokeObjectURL(oldest[1]);
    clips.delete(oldest[0]);
  }
  clips.set(`${language}:${text}`, url);
  return url;
}

let element: HTMLAudioElement | null = null;
let current: { onEnd: () => void } | null = null;

/**
 * Plays `text` read by the server's voice, cutting the word being played; returns what stops it.
 * To be called from a tap: iOS only lets a sound start then, so one shared element starts at once
 * on silence and keeps that right when the clip arrives (`onStart`).
 */
export function playWord(
  text: string,
  language: Language,
  { onStart, onEnd, onError }: { onStart?: () => void; onEnd: () => void; onError: () => void },
): () => void {
  const previous = current;
  const mine = { onEnd };
  current = mine;
  previous?.onEnd();

  const audio = (element ??= new Audio());
  audio.pause();
  audio.onended = null;
  audio.onerror = null;
  const finish = (callback: () => void) => {
    if (current !== mine) return;
    current = null;
    callback();
  };
  const start = (url: string) => {
    onStart?.();
    audio.onended = () => finish(onEnd);
    audio.onerror = () => finish(onError);
    audio.src = url;
    audio.play().catch(() => finish(onError));
  };

  const ready = clips.get(`${language}:${text}`);
  if (ready) {
    start(ready);
  } else {
    audio.src = silence();
    audio.play().catch(() => {}); // replaced by the clip, or refused: the clip will tell
    loadClip(text, language).then(
      (url) => {
        if (current === mine) start(url);
      },
      () => finish(onError),
    );
  }
  return () => {
    if (current !== mine) return;
    current = null;
    audio.pause();
  };
}
