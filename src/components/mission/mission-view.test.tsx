// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildMockMission } from "@/lib/data/mock/mission";
import { EMPTY_MISSION_PROGRESS, type Mission } from "@/lib/schemas/mission";
import type { WritingFeedback } from "@/lib/schemas/writing-feedback";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { AppUpdateBanner } from "@/components/app-update/app-update-banner";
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
const vocabularyActions = vi.hoisted(() => ({ reviewWord: vi.fn() }));
vi.mock("@/app/actions/vocabulary", () => vocabularyActions);

beforeEach(() => vi.stubGlobal("localStorage", createFakeStorage()));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const FEEDBACK: WritingFeedback = {
  scores: {
    grammar: { score: 4, comment: "Solide." },
    vocabulary: { score: 3, comment: "Correct." },
    register: { score: 5, comment: "Très bien." },
    coherence: { score: 2, comment: "À structurer." },
  },
  corrections: [{ original: "Шум мешают", corrected: "Шум мешает", explanation: "Accord du verbe." }],
  strength: "Phrases claires.",
};
const LONG_TEXT = "Шум в городе мешает мне спать по ночам";

/** The demo mission with its video as a podcast: every exercise on the page, no video session. */
function pageMission(): Mission {
  const mission = buildMockMission("2026-10-13");
  return { ...mission, sessions: mission.sessions.map((s) => (s.content.type === "video" ? { ...s, content: { ...s.content, type: "podcast" as const } } : s)) };
}

// The phone strip and the desktop side column both show the progress: they must agree.
const progress = () => {
  const [strip, rail] = screen.getAllByRole("progressbar", { name: "Progression de la mission" });
  expect(rail.getAttribute("aria-valuenow")).toBe(strip.getAttribute("aria-valuenow"));
  return strip;
};

describe("MissionView", () => {
  it("runs the quiz block and ticks its step once every word has an answer", async () => {
    actions.setActivityDone.mockResolvedValue({ ok: true });
    vocabularyActions.reviewWord.mockResolvedValue({ ok: true, data: {} });
    const mission = buildMockMission("2026-10-13");
    const [first, ...rest] = mission.sessions;
    const recall = { id: "act-recall", kind: "recall" as const, title: "Quiz de vocabulaire", estimatedMinutes: 1 };
    const withQuiz = { ...mission, sessions: [{ ...first, activities: [recall, ...first.activities] }, ...rest] };
    const word = {
      id: "w1",
      language: first.language,
      term: "parola",
      translation: "mot",
      status: "learning" as const,
      review: { box: 3, dueOn: "2026-10-13", lastReviewedOn: "2026-10-05", reviewCount: 3 },
      addedOn: "2026-10-01",
    };
    const user = userEvent.setup();
    render(
      <MissionView
        mission={withQuiz}
        progress={EMPTY_MISSION_PROGRESS}
        persist
        dueWords={{ [first.language]: [word] }}
        today="2026-10-13"
      />,
    );
    await user.type(screen.getByRole("textbox", { name: "Ta réponse" }), "parola");
    await user.click(screen.getByRole("button", { name: "Vérifier" }));
    await user.click(screen.getByRole("button", { name: "Continuer" }));
    expect(vocabularyActions.reviewWord).toHaveBeenCalledWith({ id: "w1", grade: "good", mode: "produce", expectedReviewCount: 3 });
    expect(actions.setActivityDone).toHaveBeenCalledWith({ activityId: "act-recall", done: true });
    expect(screen.getByRole("checkbox", { name: /Quiz de vocabulaire/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("updates progress as activities are checked", async () => {
    const user = userEvent.setup();
    render(<MissionView mission={pageMission()} progress={EMPTY_MISSION_PROGRESS} persist={false} />);
    expect(progress()).toHaveProperty("ariaValueNow", "0");

    await user.click(screen.getByRole("checkbox", { name: /Lire l'article/ }));
    // Reading is 8 of 30 minutes.
    expect(progress().getAttribute("aria-valuenow")).toBe("27");
    expect(screen.getAllByText("8 / 30 min")).toHaveLength(2);

    for (const box of screen.getAllByRole("checkbox", { checked: false })) await user.click(box);
    expect(progress().getAttribute("aria-valuenow")).toBe("100");
    expect(screen.getByText("Mission accomplie")).toBeTruthy();
  });

  it("lists every step in the side column and marks the next one", async () => {
    const user = userEvent.setup();
    render(<MissionView mission={buildMockMission("2026-10-13")} progress={EMPTY_MISSION_PROGRESS} persist={false} />);
    const rail = within(screen.getByRole("complementary", { name: "Avancement de la mission" }));
    const steps = rail.getAllByRole("listitem");
    expect(steps[0].getAttribute("aria-current")).toBe("step");

    await user.click(screen.getByRole("checkbox", { name: /Lire l'article/ }));
    expect(steps[0].textContent).toContain("(fait)");
    expect(steps[0].getAttribute("aria-current")).toBeNull();
    expect(steps[1].getAttribute("aria-current")).toBe("step");
  });

  it("gives feedback and a score on the quiz", async () => {
    const user = userEvent.setup();
    render(<MissionView mission={buildMockMission("2026-10-13")} progress={EMPTY_MISSION_PROGRESS} persist={false} />);
    const groups = screen.getAllByRole("group");
    const quiz = groups.filter((g) => g.tagName === "FIELDSET");
    expect(quiz).toHaveLength(3);

    await user.click(within(quiz[0]).getAllByRole("button")[1]); // wrong
    expect(within(quiz[0]).getByText(/Pas tout à fait/)).toBeTruthy();
    // Options lock once answered.
    expect(within(quiz[0]).getAllByRole("button").every((b) => (b as HTMLButtonElement).disabled)).toBe(true);

    await user.click(within(quiz[1]).getAllByRole("button")[1]); // right
    expect(within(quiz[1]).getByText(/Exact/)).toBeTruthy();
    await user.click(within(quiz[2]).getAllByRole("button")[1]); // right
    expect(screen.getByText("Score : 2 / 3")).toBeTruthy();
  });

  it("shows the no-transcript fallback and no quiz for the podcast", () => {
    render(<MissionView mission={pageMission()} progress={EMPTY_MISSION_PROGRESS} persist={false} />);
    const italian = screen.getByRole("region", { name: "Italien" });
    expect(within(italian).getByText(/Pas de transcription accessible/)).toBeTruthy();
    expect(within(italian).queryByText("Compréhension")).toBeNull();
  });

  it("counts words in the writing task, including Cyrillic", async () => {
    const user = userEvent.setup();
    render(<MissionView mission={buildMockMission("2026-10-13")} progress={EMPTY_MISSION_PROGRESS} persist={false} />);
    await user.type(screen.getAllByLabelText("Ton texte")[0], "Шум в моём городе мешает спать");
    expect(screen.getByText("6 mots")).toBeTruthy();
  });

  it("saves an expression once, and shows it as already in the words", async () => {
    const user = userEvent.setup();
    render(<MissionView mission={buildMockMission("2026-10-13")} progress={EMPTY_MISSION_PROGRESS} persist={false} />);
    await user.click(screen.getByRole("button", { name: "Ajouter « в ра́зы » aux mots" }));
    const saved = screen.getByRole("button", { name: "« в ра́зы » est dans tes mots" });
    expect((saved as HTMLButtonElement).disabled).toBe(true);
  });

  it("starts from the saved progress", () => {
    const mission = buildMockMission("2026-10-13");
    const progress = {
      completedActivityIds: ["ru-read"],
      answers: { "ru-session": { "ru-q1": 0 } },
      savedExpressionIds: ["ru-e1"],
      drafts: { "ru-session": "Bonjour" },
      writingReviews: {},
    };
    render(<MissionView mission={mission} progress={progress} persist={false} />);
    expect(screen.getAllByText("8 / 30 min")).toHaveLength(2);
    expect(screen.getByRole("checkbox", { name: /Lire l'article/ }).getAttribute("aria-checked")).toBe("true");
    expect((screen.getAllByLabelText("Ton texte")[0] as HTMLTextAreaElement).value).toBe("Bonjour");
  });

  describe("with persistence", () => {
    const mission = buildMockMission("2026-10-13");
    const mount = () => render(<MissionView mission={mission} progress={EMPTY_MISSION_PROGRESS} persist />);

    it("saves ticks, answers and expressions", async () => {
      actions.setActivityDone.mockResolvedValue({ ok: true, data: undefined });
      actions.answerQuestion.mockResolvedValue({ ok: true, data: undefined });
      actions.saveExpression.mockResolvedValue({ ok: true, data: undefined });
      const user = userEvent.setup();
      mount();
      await user.click(screen.getByRole("checkbox", { name: /Lire l'article/ }));
      expect(actions.setActivityDone).toHaveBeenCalledWith({ activityId: "ru-read", done: true });

      const quiz = screen.getAllByRole("group").filter((g) => g.tagName === "FIELDSET");
      await user.click(within(quiz[0]).getByRole("button", { name: "Потому что в городе в среднем теплее" }));
      // Answered, the options are texts whose words can be touched.
      expect(within(quiz[0]).getByRole("button", { name: "теплее" })).toBeTruthy();
      expect(actions.answerQuestion).toHaveBeenCalledWith({
        sessionId: "ru-session",
        questionId: "ru-q1",
        selectedIndex: 1,
      });

      await user.click(screen.getByRole("button", { name: "Ajouter « в ра́зы » aux mots" }));
      expect(actions.saveExpression).toHaveBeenCalledWith({ sessionId: "ru-session", expressionId: "ru-e2" });
    });

    it("rolls back a tick the server refused and says so", async () => {
      actions.setActivityDone.mockResolvedValue({ ok: false, error: "Hors ligne" });
      const user = userEvent.setup();
      mount();
      await user.click(screen.getByRole("checkbox", { name: /Lire l'article/ }));
      expect((await screen.findByRole("alert")).textContent).toMatch(/Hors ligne/);
      expect(screen.getByRole("checkbox", { name: /Lire l'article/ }).getAttribute("aria-checked")).toBe("false");
      expect(screen.getAllByText("0 / 30 min")).toHaveLength(2);
    });
  
    it("saves the written text shortly after the user stops typing", async () => {
      actions.saveProduction.mockResolvedValue({ ok: true, data: undefined });
      const user = userEvent.setup();
      mount();
      await user.type(screen.getAllByLabelText("Ton texte")[0], "Шум мешает");
      expect(await screen.findByText("Enregistré")).toBeTruthy();
      // One request for the whole burst of typing, with the full text.
      expect(actions.saveProduction).toHaveBeenCalledTimes(1);
      expect(actions.saveProduction).toHaveBeenCalledWith({ sessionId: "ru-session", body: "Шум мешает" });
    });

    it("says when the text could not be saved", async () => {
      actions.saveProduction.mockResolvedValue({ ok: false, error: "Hors ligne" });
      const user = userEvent.setup();
      mount();
      await user.type(screen.getAllByLabelText("Ton texte")[0], "abc");
      expect(await screen.findByText("Non enregistré")).toBeTruthy();
      expect((await screen.findByRole("alert")).textContent).toMatch(/Hors ligne/);
    });

    it("offers to reload after a deployment, and puts the unsaved text back on the next visit", async () => {
      actions.saveProduction.mockRejectedValue(new UnrecognizedActionError("Failed to find Server Action"));
      const user = userEvent.setup();
      mount();
      render(<AppUpdateBanner />);
      await user.type(screen.getAllByLabelText("Ton texte")[0], "Шум мешает");
      expect(await screen.findByText("Non enregistré")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Recharger" })).toBeTruthy();

      cleanup();
      actions.saveProduction.mockResolvedValue({ ok: true, data: undefined });
      mount();
      expect((screen.getAllByLabelText("Ton texte")[0] as HTMLTextAreaElement).value).toBe("Шум мешает");
      expect(await screen.findByText("Enregistré")).toBeTruthy();
      expect(actions.saveProduction).toHaveBeenLastCalledWith({ sessionId: "ru-session", body: "Шум мешает" });
      expect(localStorage.length).toBe(0);
    });

    it("saves again when the text goes back to the saved one during a save", async () => {
      let finish: (result: { ok: true; data: undefined }) => void = () => {};
      actions.saveProduction.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
      actions.saveProduction.mockResolvedValue({ ok: true, data: undefined });
      mount();
      const textarea = screen.getAllByLabelText("Ton texte")[0];
      fireEvent.change(textarea, { target: { value: "Шум" } });
      expect(await screen.findByText("Enregistrement…", {}, { timeout: 2_000 })).toBeTruthy();
      fireEvent.change(textarea, { target: { value: "" } });
      await act(async () => finish({ ok: true, data: undefined }));
      await waitFor(() => expect(actions.saveProduction).toHaveBeenCalledTimes(2), { timeout: 2_000 });
      expect(actions.saveProduction).toHaveBeenLastCalledWith({ sessionId: "ru-session", body: "" });
    });

    it.each([100, 2_000])("ends on « Enregistré » when two saves overlap (second one takes %i ms more)", async (delay) => {
      vi.useFakeTimers();
      const finish: ((result: { ok: true; data: undefined }) => void)[] = [];
      actions.saveProduction.mockImplementation(() => new Promise((resolve) => finish.push(resolve)));
      mount();
      const textarea = screen.getAllByLabelText("Ton texte")[0];
      for (const value of ["A", "AB"]) {
        fireEvent.change(textarea, { target: { value } });
        await act(async () => vi.advanceTimersByTimeAsync(1_000));
      }
      await act(async () => finish[0]({ ok: true, data: undefined }));
      expect(screen.getByText("Enregistrement…")).toBeTruthy();
      await act(async () => vi.advanceTimersByTimeAsync(delay));
      await act(async () => finish[1]({ ok: true, data: undefined }));
      expect(screen.getByText("Enregistré")).toBeTruthy();
      expect(actions.saveProduction.mock.calls.map(([input]) => input.body)).toEqual(["A", "AB"]);
      expect(localStorage.length).toBe(0);
    });

    it("unticks a step whose request failed", async () => {
      vi.spyOn(console, "error").mockImplementationOnce(() => {});
      actions.setActivityDone.mockRejectedValue(new TypeError("Load failed"));
      const user = userEvent.setup();
      mount();
      await user.click(screen.getByRole("checkbox", { name: /Lire l'article/ }));
      expect((await screen.findByRole("alert")).textContent).toMatch(/le serveur ne répond pas/);
      expect(screen.getByRole("checkbox", { name: /Lire l'article/ }).getAttribute("aria-checked")).toBe("false");
    });

    it("stops waiting for a save that never answers", async () => {
      vi.useFakeTimers();
      actions.saveProduction.mockReturnValue(new Promise(() => {}));
      mount();
      fireEvent.change(screen.getAllByLabelText("Ton texte")[0], { target: { value: "Шум" } });
      await act(async () => vi.advanceTimersByTimeAsync(1_000));
      expect(screen.getByText("Enregistrement…")).toBeTruthy();
      await act(async () => vi.advanceTimersByTimeAsync(15_000));
      expect(screen.getByText("Non enregistré")).toBeTruthy();
    });
  });

  describe("writing feedback", () => {
    const mission = buildMockMission("2026-10-13");
    const mount = (props: { canReviewWriting?: boolean; text?: string } = {}) =>
      render(
        <MissionView
          mission={mission}
          progress={{ ...EMPTY_MISSION_PROGRESS, drafts: { "ru-session": props.text ?? "" } }}
          persist
          canReviewWriting={props.canReviewWriting ?? true}
        />,
      );
    // The Russian written task comes first; the Italian one is spoken and has its own button.
    const button = () => screen.getAllByRole("button", { name: /Terminer et obtenir une correction/ })[0] as HTMLButtonElement;

    it("has no review button when reviews are unavailable", () => {
      mount({ canReviewWriting: false });
      expect(screen.queryByRole("button", { name: /Terminer et obtenir une correction/ })).toBeNull();
    });

    it("disables the button below the minimum", () => {
      mount({ text: "Шум" });
      expect(button().disabled).toBe(true);
      expect(screen.getAllByText(/Écris au moins quelques phrases/).length).toBeGreaterThan(0);
    });

    it("asks for the review and shows it", async () => {
      actions.requestWritingFeedback.mockResolvedValue({
        ok: true,
        data: { status: "ready", feedback: FEEDBACK, reviewedText: LONG_TEXT, attemptsLeft: 2 },
      });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      expect(button().disabled).toBe(false);
      await user.click(button());
      expect(actions.requestWritingFeedback).toHaveBeenCalledWith({ sessionId: "ru-session", body: LONG_TEXT });
      expect(await screen.findByLabelText("Grammaire : 4 sur 5")).toBeTruthy();
      expect(screen.getByRole("checkbox", { name: /Écrire un court paragraphe/ }).getAttribute("aria-checked")).toBe("true");
      // Already reviewed: nothing more to ask until the text changes.
      expect(button().disabled).toBe(true);
      expect(screen.queryByText(/version précédente/)).toBeNull();
    });

    it("says the review is about an older version once the text changed", async () => {
      actions.requestWritingFeedback.mockResolvedValue({
        ok: true,
        data: { status: "ready", feedback: FEEDBACK, reviewedText: LONG_TEXT, attemptsLeft: 2 },
      });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      await screen.findByLabelText("Grammaire : 4 sur 5");
      await user.type(screen.getAllByLabelText("Ton texte")[0], " !");
      expect(screen.getByText("Cette correction porte sur une version précédente de ton texte.")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Corriger à nouveau (2 restantes)" })).toBeTruthy();
    });

    it("keeps the step ticked and stays neutral when the review is unavailable", async () => {
      actions.requestWritingFeedback.mockResolvedValue({ ok: true, data: { status: "unavailable", attemptsLeft: 2 } });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      expect(await screen.findByText(/La correction n’est pas disponible pour l’instant/)).toBeTruthy();
      expect(screen.getByRole("checkbox", { name: /Écrire un court paragraphe/ }).getAttribute("aria-checked")).toBe("true");
      expect(button().disabled).toBe(false);
    });

    it("reports the attempts limit and blocks further requests", async () => {
      actions.requestWritingFeedback.mockResolvedValue({ ok: true, data: { status: "limit" } });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      expect(await screen.findByText("Tu as utilisé les 3 corrections de ce texte.")).toBeTruthy();
      expect(button().disabled).toBe(true);
    });

    it("shows the error when the action fails", async () => {
      actions.requestWritingFeedback.mockResolvedValue({ ok: false, error: "Hors ligne" });
      const user = userEvent.setup();
      mount({ text: LONG_TEXT });
      await user.click(button());
      expect((await screen.findByRole("alert")).textContent).toMatch(/Hors ligne/);
    });
  });
});

describe("MissionView requested domain", () => {
  const view = (requestedTopics: Parameters<typeof MissionView>[0]["requestedTopics"]) =>
    render(
      <MissionView
        mission={buildMockMission("2026-10-13")}
        progress={EMPTY_MISSION_PROGRESS}
        persist={false}
        requestedTopics={requestedTopics}
      />,
    );

  it("says so when a session could not follow the domain asked for", () => {
    view({ ru: "sport" });
    expect(screen.getAllByText("Pas de contenu sport à ton niveau aujourd’hui : voici un autre sujet.")).toHaveLength(1);
  });

  it("says nothing when the content has the domain, or when none was asked", () => {
    view({ ru: "sciences", it: "gastronomie" });
    expect(screen.queryByText(/Pas de contenu/)).toBeNull();
    cleanup();
    view({});
    expect(screen.queryByText(/Pas de contenu/)).toBeNull();
  });
});
