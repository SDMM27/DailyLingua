"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { playWord, useWordAudio } from "@/components/ui/word-audio";
import { findLocalVoice } from "@/components/mission/speech-voices";
import { languageInfo } from "@/lib/domain/languages";
import type { Language } from "@/lib/schemas/common";

export const PILL_BUTTON_CLASS =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-line px-5 text-sm font-semibold text-ink-soft hover:bg-surface-sunk";

function synthesis(): SpeechSynthesis | null {
  return typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
}

/**
 * Whether the device has a voice of its own for `language`. Voices load asynchronously on most
 * browsers (`voiceschanged`); on the server there is none, so the button is not rendered.
 */
function localVoice(synth: SpeechSynthesis, language: Language): SpeechSynthesisVoice | null {
  return findLocalVoice(synth.getVoices(), language, languageInfo(language).speechRegions);
}

function useHasLocalVoice(language: Language): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const synth = synthesis();
    synth?.addEventListener("voiceschanged", onChange);
    return () => synth?.removeEventListener("voiceschanged", onChange);
  }, []);
  const getSnapshot = useCallback(() => {
    const synth = synthesis();
    return synth ? localVoice(synth, language) !== null : false;
  }, [language]);
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}

/** Whether `language` can be heard: read by the server's voice, or by the device's own. */
export function useCanHear(language: Language): boolean {
  const remote = useWordAudio();
  const local = useHasLocalVoice(language);
  return remote || local;
}

/** How long the voice may take to start before the learner is told that nothing is being said. */
const START_TIMEOUT_MS = 3000;
/** How long the server's voice may take before the learner is told that it is coming. */
const PREPARING_DELAY_MS = 1000;

/** The last utterance handed to the synthesizer; kept here so that it is not garbage collected while spoken. */
let lastSpoken: SpeechSynthesisUtterance | null = null;

/**
 * Speaks on a clean queue: iOS can leave the synthesizer paused or stuck on an earlier utterance
 * (app sent to the background, phone locked), and everything spoken afterwards stays silent.
 * An idle queue is left alone unless `force`: Safari on iOS may drop what is spoken right after a `cancel()`.
 */
function speakNow(synth: SpeechSynthesis, utterance: SpeechSynthesisUtterance, force = false): void {
  if (force || synth.speaking || synth.pending || synth.paused) synth.cancel();
  synth.resume();
  lastSpoken = utterance;
  synth.speak(utterance);
}

/** Says `text` once with the device's own voice, cutting what was being said; false without a voice. */
function speakLocally(text: string, language: Language): boolean {
  const synth = synthesis();
  const voice = synth ? localVoice(synth, language) : null;
  if (!synth || !voice) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.voice = voice;
  utterance.lang = voice.lang;
  speakNow(synth, utterance);
  return true;
}

/** Says a word once, with the server's voice or else the device's own. */
export function useSpeakWord(): (text: string, language: Language) => void {
  const remote = useWordAudio();
  const stop = useRef<(() => void) | null>(null);
  // Leaving the question must not let its word play over the next one.
  useEffect(() => () => stop.current?.(), []);
  return useCallback(
    (text, language) => {
      if (remote) stop.current = playWord(text, language, { onEnd: () => {}, onError: () => speakLocally(text, language) });
      else speakLocally(text, language);
    },
    [remote],
  );
}

/**
 * Reads a word or a corrected text aloud, with the server's voice when there is one (the voice of the
 * iPhone can stay silent), else the device's own; renders nothing without a voice. With the server's
 * voice, `text` is sent to Azure Speech: the privacy page lists what is.
 */
export function ListenButton({ text, language }: { text: string; language: Language }) {
  const remote = useWordAudio();
  const local = useHasLocalVoice(language);
  const available = remote || local;
  const stopWord = useRef<(() => void) | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  // Said even if the device then speaks: its voice may be silent without telling (iPhone).
  const [remoteFailed, setRemoteFailed] = useState(false);
  // A long text takes seconds to come: the silence must not pass for a failure.
  const [preparing, setPreparing] = useState(false);
  const preparingTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const startTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const endPreparing = useCallback(() => {
    clearTimeout(preparingTimer.current);
    setPreparing(false);
  }, []);

  const stop = useCallback(() => {
    clearTimeout(startTimer.current);
    endPreparing();
    stopWord.current?.();
    stopWord.current = null;
    // Nothing of this button to stop: another one may be speaking.
    if (current.current) synthesis()?.cancel();
    current.current = null;
    setPlaying(false);
    setFailed(false);
    setRemoteFailed(false);
  }, [endPreparing]);

  // A different text, or leaving the screen, must not leave a voice talking.
  useEffect(() => stop, [text, stop]);

  if (!available) return null;

  function toggle() {
    if (playing) {
      stop();
      return;
    }
    if (!remote) {
      playOnDevice();
      return;
    }
    setFailed(false);
    setRemoteFailed(false);
    setPlaying(true);
    preparingTimer.current = setTimeout(() => setPreparing(true), PREPARING_DELAY_MS);
    stopWord.current = playWord(text, language, {
      onStart: endPreparing,
      onEnd: () => {
        endPreparing();
        stopWord.current = null;
        setPlaying(false);
      },
      onError: () => {
        endPreparing();
        stopWord.current = null;
        setPlaying(false);
        if (local) {
          setRemoteFailed(true);
          playOnDevice();
        } else setFailed(true);
      },
    });
  }

  function playOnDevice() {
    const synth = synthesis();
    const voice = synth ? localVoice(synth, language) : null;
    if (!synth || !voice) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    // Still current after a failure: it never started nor ended, so the synthesizer is stuck.
    const stuck = failed && current.current !== null;
    let started = false;
    const finish = (hasFailed: boolean) => {
      // Ignore the end of an utterance that was stopped and replaced.
      if (current.current !== utterance) return;
      // No `cancel()` here: another button may already be speaking.
      clearTimeout(startTimer.current);
      current.current = null;
      setPlaying(false);
      setFailed(hasFailed);
    };
    utterance.onstart = () => {
      if (current.current !== utterance) return;
      started = true;
      clearTimeout(startTimer.current);
      setPlaying(true);
      setFailed(false);
    };
    // Ended without having started: nothing was heard.
    utterance.onend = () => finish(!started && lastSpoken === utterance);
    // Cut by another voice of the page: not a failure. Dropped by the browser before a sound: one.
    utterance.onerror = (event) => {
      const cut = event.error === "canceled" || event.error === "interrupted";
      finish(!cut || (!started && lastSpoken === utterance));
    };
    current.current = utterance;
    setFailed(false);
    setPlaying(true);
    // The utterance stays current: a voice that starts late takes the message back.
    startTimer.current = setTimeout(() => {
      setPlaying(false);
      setFailed(true);
    }, START_TIMEOUT_MS);
    speakNow(synth, utterance, stuck);
  }

  return (
    <span className="inline-flex flex-col items-center">
      <button type="button" onClick={toggle} className={PILL_BUTTON_CLASS}>
        {playing ? "Arrêter" : "Écouter"}
      </button>
      {preparing && (
        <span role="status" className="mt-2 max-w-48 text-center text-sm text-ink-soft">
          Préparation de la lecture…
        </span>
      )}
      {remoteFailed && !failed && (
        <span role="status" className="mt-2 max-w-48 text-center text-sm text-ink-soft">
          Voix en ligne indisponible : essai avec celle de l’appareil.
        </span>
      )}
      {failed && (
        <span role="status" className="mt-2 max-w-48 text-center text-sm text-ink-soft">
          La lecture n’a pas démarré. Réessaie.
        </span>
      )}
    </span>
  );
}
