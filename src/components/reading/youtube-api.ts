/** The slice of the YouTube IFrame Player API the app uses. */
export interface YTPlayer {
  loadVideoById(options: { videoId: string; startSeconds: number; endSeconds: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setPlaybackRate(rate: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  unloadModule(name: string): void;
  destroy(): void;
}
export interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host: string;
      playerVars: Record<string, number | string>;
      events: { onReady: () => void; onStateChange?: (event: { data: number }) => void; onError: () => void };
    },
  ) => YTPlayer;
}
type YTWindow = Window & { YT?: Partial<YTNamespace>; onYouTubeIframeAPIReady?: () => void };

const API_URL = "https://www.youtube.com/iframe_api";

let apiPromise: Promise<YTNamespace> | null = null;

/** Loads the official IFrame API once, on demand. Only a pending load is shared, so a retry after a failure can succeed. */
export function loadYouTubeApi(): Promise<YTNamespace> {
  const w = window as YTWindow;
  if (w.YT?.Player) return Promise.resolve(w.YT as YTNamespace);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const previous = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (w.YT?.Player) resolve(w.YT as YTNamespace);
      else reject(new Error("YouTube API unavailable"));
    };
    const script = document.createElement("script");
    script.src = API_URL;
    script.async = true;
    script.onerror = () => reject(new Error("YouTube API failed to load"));
    document.head.appendChild(script);
  }).finally(() => {
    apiPromise = null;
  });
  return apiPromise;
}
