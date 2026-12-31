"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

const MUTED_KEY = "dailylingua:episode-muted";
const listeners = new Set<() => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTED_KEY) === "1";
  } catch {
    return false; // storage blocked: sound stays on
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Whether the learner turned the automatic sounds off, remembered on this device. */
export function useMuted(): [boolean, () => void] {
  const muted = useSyncExternalStore(subscribe, readMuted, () => false);
  const toggle = useCallback(() => {
    try {
      localStorage.setItem(MUTED_KEY, readMuted() ? "0" : "1");
    } catch {
      return;
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [muted, toggle];
}

/**
 * The voices and the little sounds of an episode. One audio element for all the clips: iOS only lets an element
 * that a tap has started play again on its own.
 */
export function useSound() {
  const voice = useRef<HTMLAudioElement | null>(null);
  const context = useRef<AudioContext | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(
    () => () => {
      voice.current?.pause();
      void context.current?.close();
      context.current = null;
    },
    [],
  );

  const play = useCallback((path: string | null) => {
    if (!path) return;
    voice.current ??= new Audio();
    voice.current.src = path;
    // A clip replaced by the next one rejects with AbortError, a refused autoplay with NotAllowedError: not a fault.
    voice.current.play()?.then(
      () => setFailed(false),
      (error: unknown) => setFailed(!(error instanceof DOMException && ["AbortError", "NotAllowedError"].includes(error.name))),
    );
  }, []);

  const stop = useCallback(() => voice.current?.pause(), []);

  const chime = useCallback((good: boolean) => {
    if (typeof AudioContext === "undefined") return;
    context.current ??= new AudioContext();
    const audio = context.current;
    void audio.resume();
    for (const [frequency, start] of good ? [[523, 0], [659, 0.08], [784, 0.16]] : [[300, 0], [220, 0.14]]) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const at = audio.currentTime + start!;
      oscillator.type = good ? "triangle" : "sine";
      oscillator.frequency.value = frequency!;
      gain.gain.setValueAtTime(0.1, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.25);
      oscillator.connect(gain).connect(audio.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.26);
    }
  }, []);

  return { play, stop, chime, failed };
}
