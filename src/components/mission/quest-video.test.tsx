// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMockMission } from "@/lib/data/mock/mission";
import { EMPTY_MISSION_PROGRESS, type LanguageSession, type MissionProgress } from "@/lib/schemas/mission";
import { createFakeStorage } from "@/test/fake-storage";
import { QuestView } from "./quest-view";

const actions = vi.hoisted(() => ({
  setActivityDone: vi.fn(),
  answerQuestion: vi.fn(),
  saveExpression: vi.fn(),
  saveProduction: vi.fn(),
  requestWritingFeedback: vi.fn(),
  reportNoAccess: vi.fn(),
}));
vi.mock("@/app/actions/mission", () => actions);
const words = vi.hoisted(() => ({ reviewWord: vi.fn(), addWord: vi.fn(), translateWords: vi.fn() }));
vi.mock("@/app/actions/vocabulary", () => words);
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => router }));

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
const player = { time: 252, seekTo: vi.fn(), playVideo: vi.fn(), pauseVideo: vi.fn(), setPlaybackRate: vi.fn() };

/** Where each player created was asked to start. */
const started: (number | undefined)[] = [];

/** Every read of the clock is a second later: the taps of a test are not double taps. */
let clock = 0;

beforeEach(() => {
  vi.spyOn(Date, "now").mockImplementation(() => (clock += 1000));
  vi.stubGlobal("localStorage", createFakeStorage());
  vi.stubGlobal("scrollTo", vi.fn());
  actions.setActivityDone.mockResolvedValue({ ok: true });
  actions.answerQuestion.mockResolvedValue({ ok: true });
  actions.saveProduction.mockResolvedValue({ ok: true });
  (window as { YT?: unknown }).YT = {
    Player: class {
      constructor(_element: HTMLElement, { events, playerVars }: { events: { onReady: () => void }; playerVars: { start?: number } }) {
        started.push(playerVars.start);
        queueMicrotask(events.onReady);
      }
      getCurrentTime = () => player.time;
      getDuration = () => 600;
      seekTo = player.seekTo;
      playVideo = player.playVideo;
      pauseVideo = player.pauseVideo;
      setPlaybackRate = player.setPlaybackRate;
      destroy = () => {};
    },
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  delete (window as { YT?: unknown }).YT;
});

const video = buildMockMission("2026-10-13").sessions.find((s) => s.content.type === "video")!;
const question = { id: "q1", prompt: "Di che cosa parla?", options: ["Della pizza", "Del caffè"], answerIndex: 0, explanation: "Le titre le dit." };
const quizStep = { id: "it-quiz", kind: "comprehension" as const, title: "Questions", estimatedMinutes: 1 };
const session: LanguageSession = { ...video, questions: [question], activities: [video.activities[0], quizStep, ...video.activities.slice(1)] };

function open(progress: Partial<MissionProgress> = {}, props: Partial<Parameters<typeof QuestView>[0]> = {}) {
  return render(
    <QuestView session={session} progress={{ ...EMPTY_MISSION_PROGRESS, ...progress }} persist level="A2" today="2026-10-13" exerciseSource="ai" {...props} />,
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const ticked = () => actions.setActivityDone.mock.calls.map(([input]) => input);

describe("video session", () => {
  it("goes from the title to the reaction, ticking each step", async () => {
    const user = userEvent.setup();
    open();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Avant de regarder");
    await user.click(button("Continuer"));
    expect(screen.getByText(/sur le titre et la présentation, pas sur la vidéo/)).toBeTruthy();
    await user.click(button("Della pizza"));
    await user.click(button("Continuer"));

    // The goal follows the learner's level, not the video's.
    expect(screen.getByText(/attrape une phrase utile/)).toBeTruthy();
    await user.click(button("J’ai regardé"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("À retenir");
    await user.click(button("Continuer"));
    await user.click(button("J’ai terminé"));
    expect(screen.getByText("Belle écoute !")).toBeTruthy();
    expect(ticked()).toEqual(["it-quiz", "it-watch", "it-vocab", "it-speak"].map((activityId) => ({ activityId, done: true })));
  });

  it("asks nothing of YouTube before play, then replays and slows down", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz"] });
    expect(document.querySelector("iframe, script[src*=youtube]")).toBeNull();
    expect(button("Réécouter 5 s")).toHaveProperty("disabled", true);
    await user.click(button(/^Lire la vidéo/));
    await waitFor(() => expect(button("Réécouter 5 s")).toHaveProperty("disabled", false));
    await user.click(button("Réécouter 5 s"));
    expect(player.seekTo).toHaveBeenCalledWith(247, true);
    await user.click(button("Plus lent"));
    expect(player.setPlaybackRate).toHaveBeenCalledWith(0.75);
  });

  it("keeps a phrase caught in the video with its translation and its moment", async () => {
    words.translateWords.mockResolvedValue({
      ok: true,
      data: { status: "ready", translations: [{ term: "ma figurati", translation: "tu parles", uncertain: false }] },
    });
    words.addWord.mockResolvedValue({ ok: true, data: {} });
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz"] });
    await user.click(button(/^Lire la vidéo/));
    await waitFor(() => expect(button("Réécouter 5 s")).toHaveProperty("disabled", false));
    await user.click(button(/J’ai attrapé une phrase/));
    expect(player.pauseVideo).toHaveBeenCalled();
    await user.type(screen.getByLabelText("Qu’as-tu entendu ?"), "ma figurati");
    await user.click(button("Traduire pour moi"));
    await waitFor(() => expect(screen.getByLabelText("Ce que ça veut dire")).toHaveProperty("value", "tu parles"));
    await user.click(button("Garder"));
    expect(words.addWord).toHaveBeenCalledWith({
      language: "it", term: "ma figurati", translation: "tu parles", sourceName: "Italiano Automatico, 4:12",
    });
    expect(await screen.findByText("ma figurati")).toBeTruthy();
    expect(screen.getByText("1 / 1")).toBeTruthy();
  });

  it("goes on with the video where it stopped after coming back to it", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz"] });
    started.length = 0;
    await user.click(button(/^Lire la vidéo/));
    await waitFor(() => expect(button("Réécouter 5 s")).toHaveProperty("disabled", false));
    await user.click(button("J’ai regardé"));
    await user.click(button("Étape précédente"));
    await user.click(button(/^Lire la vidéo/));
    await waitFor(() => expect(started).toEqual([undefined, 252]));
    // Watched to its end: it starts over.
    player.time = 599;
    await user.click(button("J’ai regardé"));
    await user.click(button("Étape précédente"));
    await user.click(button(/^Lire la vidéo/));
    await waitFor(() => expect(started).toEqual([undefined, 252, undefined]));
    player.time = 252;
  });

  it("finds a phrase half written after leaving the video", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz"] });
    await user.click(button(/^J’ai attrapé une phrase/));
    await user.type(screen.getByLabelText("Qu’as-tu entendu ?"), "in fondo");
    await user.click(button("J’ai regardé"));
    expect(screen.queryByRole("textbox", { name: "Qu’as-tu entendu ?" })).toBeNull();
    await user.click(button("Étape précédente"));
    expect((screen.getByLabelText("Qu’as-tu entendu ?") as HTMLInputElement).value).toBe("in fondo");
  });

  it("keeps what was typed when the phrase is refused", async () => {
    words.addWord.mockResolvedValue({ ok: false, error: "Ce mot existe déjà." });
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz"] });
    await user.click(button(/J’ai attrapé une phrase/));
    await user.type(screen.getByLabelText("Qu’as-tu entendu ?"), "ciao");
    await user.type(screen.getByLabelText("Ce que ça veut dire"), "salut");
    await user.click(button("Garder"));
    expect(await screen.findByText("Ce mot existe déjà.")).toBeTruthy();
    expect(screen.getByLabelText("Qu’as-tu entendu ?")).toHaveProperty("value", "ciao");
  });

  it("opens each step at its top", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz", "it-watch"] });
    const frame = document.querySelector<HTMLElement>(".overflow-y-auto")!;
    frame.scrollTop = 360;
    await user.click(button("Continuer"));
    expect(document.querySelector(".overflow-y-auto")!.scrollTop).toBe(0);
  });

  it("does not skip a step on a double tap", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz"] });
    vi.spyOn(Date, "now").mockImplementation(() => 5_000_000);
    await user.dblClick(button("J’ai regardé"));
    expect(button("Continuer")).toBeTruthy();
    await user.click(button("Continuer"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("À retenir");
  });

  it("stays on the last screen on a double tap", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz", "it-watch", "it-vocab"] });
    vi.spyOn(Date, "now").mockImplementation(() => 6_000_000);
    await user.click(button("J’ai terminé"));
    const followed = vi.fn((event: Event) => event.preventDefault());
    const link = screen.getByRole("link", { name: "Voir mon chemin" });
    link.addEventListener("click", followed);
    await user.click(link);
    expect(followed).not.toHaveBeenCalled();
    vi.spyOn(Date, "now").mockImplementation(() => 6_001_000);
    await user.click(link);
    expect(followed).toHaveBeenCalledOnce();
  });

  it("leaves with Escape, but not from a field", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz", "it-watch", "it-vocab"] });
    await user.click(screen.getByLabelText("Ton texte"));
    await user.keyboard("{Escape}");
    expect(router.push).not.toHaveBeenCalled();
    (document.activeElement as HTMLElement).blur();
    await user.keyboard("{Escape}");
    expect(router.push).toHaveBeenCalledWith("/?langue=it");
  });

  it("does not tick the reaction again once the correction ticked it", async () => {
    actions.requestWritingFeedback.mockResolvedValue({ ok: true, data: { status: "unavailable", attemptsLeft: 1 } });
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz", "it-watch", "it-vocab"] }, { canReviewWriting: true });
    await user.type(screen.getByLabelText("Ton texte"), "Ogni mattina bevo un caffè al bar con i miei amici");
    await user.click(button("Terminer et obtenir une correction"));
    await screen.findByText(/n’est pas disponible pour l’instant/);
    await user.click(button("J’ai terminé"));
    expect(actions.requestWritingFeedback).toHaveBeenCalledTimes(1);
    expect(ticked()).toEqual([]);
  });
});
