"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { ExternalIcon, PlayIcon } from "@/components/icons";
import { loadYouTubeApi, type YTPlayer } from "@/components/reading/youtube-api";
import { youtubeWatchUrl } from "@/lib/content/youtube";
import type { Language } from "@/lib/schemas/common";

export interface WatchPlayerHandle {
  /** Seconds played, null while there is no player. */
  time(): number | null;
  pause(): void;
  /** Plays from a moment of the video. */
  playFrom(seconds: number): void;
}

const BUTTON = "min-h-11 flex-1 rounded-full border border-line bg-surface px-3 text-sm font-semibold disabled:opacity-40";
const BACK_SECONDS = 5;
const SLOW_RATE = 0.75;
/** This close to its end, a video starts over. */
const END_SECONDS = 5;
/** Beyond this, the player is reported as unavailable (it still shows if it comes later). */
const LOAD_TIMEOUT_MS = 15_000;

/**
 * The official YouTube player (youtube-nocookie.com) with its own controls, always visible and never covered.
 * Nothing is requested from Google before the learner taps play.
 */
export function WatchPlayer({
  videoId,
  title,
  language,
  subtitles,
  ref,
}: {
  videoId: string;
  title: string;
  language: Language;
  /** Subtitles on from the start; the player's own button changes it at any time. */
  subtitles: boolean;
  ref?: Ref<WatchPlayerHandle>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  /** Where the video stopped when its screen was left, to go on from there. */
  const stoppedAt = useRef(0);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [slow, setSlow] = useState(false);
  const launched = status !== "idle";

  useImperativeHandle(ref, () => ({
    time: () => player.current?.getCurrentTime() ?? null,
    pause: () => player.current?.pauseVideo(),
    playFrom: (seconds) => {
      player.current?.seekTo(Math.max(0, seconds), true);
      player.current?.playVideo();
    },
  }));

  useEffect(() => {
    const parent = container.current;
    if (!launched || !parent) return;
    let cancelled = false;
    let created: YTPlayer | null = null;
    const mount = document.createElement("div");
    parent.appendChild(mount);
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return;
        created = new YT.Player(mount, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: { autoplay: 1, playsinline: 1, rel: 0, hl: "fr", cc_lang_pref: language, ...(subtitles && { cc_load_policy: 1 }), ...(stoppedAt.current > 0 && { start: Math.floor(stoppedAt.current) }) },
          events: {
            onReady: () => {
              if (cancelled) return;
              player.current = created;
              setStatus("ready");
            },
            onError: () => !cancelled && setStatus("error"),
          },
        });
      })
      .catch(() => !cancelled && setStatus("error"));
    const timeout = setTimeout(() => setStatus((current) => (current === "loading" ? "error" : current)), LOAD_TIMEOUT_MS);
    return () => {
      clearTimeout(timeout);
      cancelled = true;
      if (player.current) {
        const time = player.current.getCurrentTime();
        stoppedAt.current = time > player.current.getDuration() - END_SECONDS ? 0 : time;
      }
      player.current = null;
      // Its screen may only be hidden: coming back shows the play button again, nothing starts by itself.
      setStatus("idle");
      setSlow(false);
      try {
        created?.destroy();
      } catch {
        // The player may already be gone with its iframe.
      }
      mount.remove();
    };
  }, [launched, videoId, language, subtitles]);

  function back() {
    const time = player.current?.getCurrentTime();
    if (time === undefined) return;
    player.current?.seekTo(Math.max(0, time - BACK_SECONDS), true);
    player.current?.playVideo();
  }

  function toggleSlow() {
    player.current?.setPlaybackRate(slow ? 1 : SLOW_RATE);
    setSlow(!slow);
  }

  return (
    <div>
      {launched ? (
        <div ref={container} className="aspect-video w-full overflow-hidden rounded-2xl bg-ink [&_iframe]:size-full [&_iframe]:border-0" />
      ) : (
        <button
          type="button"
          onClick={() => setStatus("loading")}
          aria-label={`Lire la vidéo : ${title}`}
          className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-2xl bg-ink text-paper"
        >
          <span className="grid size-16 place-items-center rounded-full bg-paper text-ink">
            <PlayIcon width={30} height={30} />
          </span>
          <span className="text-xs opacity-70">Lue depuis YouTube</span>
        </button>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={back} disabled={status !== "ready"} className={BUTTON}>
          Réécouter 5 s
        </button>
        <button type="button" onClick={toggleSlow} disabled={status !== "ready"} aria-pressed={slow} className={`${BUTTON} aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper`}>
          Plus lent
        </button>
      </div>
      {status === "error" && (
        <div role="alert" className="mt-3 rounded-2xl bg-surface-sunk px-4 py-3 text-sm">
          <p>La vidéo ne se lit pas ici. Tu peux la regarder sur YouTube, puis revenir continuer.</p>
          <button type="button" onClick={() => setStatus("idle")} className="min-h-11 font-semibold underline underline-offset-4">
            Réessayer
          </button>
        </div>
      )}
      <a
        href={youtubeWatchUrl(videoId)}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm text-ink-soft underline underline-offset-4"
      >
        Ouvrir sur YouTube
        <ExternalIcon width={14} height={14} />
      </a>
    </div>
  );
}
