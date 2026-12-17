"use client";

import { YouTubePlayer } from "@/components/reading/youtube-player";
import { MUSIC_STYLE_LABELS } from "@/lib/domain/labels";
import type { MusicOfTheDay } from "@/lib/domain/music";
import type { Language } from "@/lib/schemas/common";

/**
 * The day's playlist for one language: the song of the day first, the others after it. Nothing is
 * requested from YouTube until the learner taps play (facade of `YouTubePlayer`).
 */
export function MusicCard({ language, day }: { language: Language; day: MusicOfTheDay }) {
  const [first, ...others] = day.tracks;
  const style = MUSIC_STYLE_LABELS[day.style];
  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-muted">Musique · {style}</p>
      <p className="text-sm text-ink-soft">
        Chanson du jour :{" "}
        <span lang={language} className="font-semibold text-ink">
          {first.artist} – {first.title}
        </span>
      </p>
      <YouTubePlayer
        videoId={first.videoId}
        title={`${style} · ${day.tracks.length} chanson${day.tracks.length > 1 ? "s" : ""}`}
        language={language}
        playlist={others.map((t) => t.videoId)}
      />
      {others.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer text-ink-soft">Les {day.tracks.length} chansons</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-soft" lang={language}>
            {day.tracks.map((t) => (
              <li key={t.videoId}>
                {t.artist} – {t.title}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
