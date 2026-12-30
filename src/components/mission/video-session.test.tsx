// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMockMission } from "@/lib/data/mock/mission";
import { EMPTY_MISSION_PROGRESS, type Mission, type MissionProgress } from "@/lib/schemas/mission";
import { createFakeStorage } from "@/test/fake-storage";
import { MissionView } from "./mission-view";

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
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => ({ refresh: vi.fn() }) }));

const player = { time: 252, seekTo: vi.fn(), playVideo: vi.fn(), pauseVideo: vi.fn(), setPlaybackRate: vi.fn() };

beforeEach(() => {
  vi.stubGlobal("localStorage", createFakeStorage());
  vi.stubGlobal("scrollTo", vi.fn());
  actions.setActivityDone.mockResolvedValue({ ok: true });
  actions.answerQuestion.mockResolvedValue({ ok: true });
  actions.saveProduction.mockResolvedValue({ ok: true });
  (window as { YT?: unknown }).YT = {
    Player: class {
      constructor(_element: HTMLElement, { events }: { events: { onReady: () => void } }) {
        queueMicrotask(events.onReady);
      }
      getCurrentTime = () => player.time;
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
  vi.unstubAllGlobals();
  delete (window as { YT?: unknown }).YT;
});

const mock = buildMockMission("2026-10-13");
const session = mock.sessions.find((s) => s.content.type === "video")!;
const question = { id: "q1", prompt: "Di che cosa parla?", options: ["Della pizza", "Del caffè"], answerIndex: 0, explanation: "Le titre le dit." };
const quizStep = { id: "it-quiz", kind: "comprehension" as const, title: "Questions", estimatedMinutes: 1 };
const mission: Mission = {
  ...mock,
  exerciseSource: "ai",
  sessions: [{ ...session, questions: [question], activities: [session.activities[0], quizStep, ...session.activities.slice(1)] }],
};

function open(progress: Partial<MissionProgress> = {}) {
  render(
    <MissionView mission={mission} progress={{ ...EMPTY_MISSION_PROGRESS, ...progress }} persist today="2026-10-13" levels={{ it: "A2" }} />,
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const ticked = () => actions.setActivityDone.mock.calls.map(([input]) => input);

describe("video session", () => {
  it("goes from the title to the reaction, ticking each step", async () => {
    const user = userEvent.setup();
    open();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Avant de regarder");
    expect(screen.getByText(/portent sur le titre et la présentation, pas sur la vidéo/)).toBeTruthy();
    await user.click(button("Della pizza"));
    await user.click(button("Regarder la vidéo"));

    // The goal follows the learner's level, not the video's.
    expect(screen.getByText(/attrape une phrase utile/)).toBeTruthy();
    await user.click(button("J’ai regardé"));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("À retenir");
    await user.click(button("Continuer"));
    await user.click(button("J’ai terminé"));
    expect(screen.getByText("Séance terminée !")).toBeTruthy();
    expect(ticked()).toEqual(["it-quiz", "it-watch", "it-vocab", "it-speak"].map((activityId) => ({ activityId, done: true })));
    await user.click(button("Terminer"));
    expect(screen.getByText("Mission accomplie")).toBeTruthy();
  });

  it("does not tick the questions when they are skipped", async () => {
    const user = userEvent.setup();
    open();
    await user.click(button("Passer et regarder"));
    expect(actions.setActivityDone).not.toHaveBeenCalled();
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

  it("shows the text again after closing and opening the session", async () => {
    const user = userEvent.setup();
    open({ completedActivityIds: ["it-quiz", "it-watch", "it-vocab"] });
    await user.type(screen.getByLabelText("Ton texte"), "Ogni mattina bevo un caffè");
    await user.click(button("Quitter la séance"));
    await waitFor(() => expect(actions.saveProduction).toHaveBeenCalled());
    await user.click(button("Ouvrir la séance vidéo"));
    expect(screen.getByLabelText("Ton texte")).toHaveProperty("value", "Ogni mattina bevo un caffè");
  });

  it("does not open by itself once finished", () => {
    open({ completedActivityIds: mission.sessions[0].activities.map((a) => a.id) });
    expect(button("Revoir la séance")).toBeTruthy();
  });
});
