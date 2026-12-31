// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { UnitPlayer } from "@/components/unit/unit-player";
import { clipOf, episodeFor, type Beat } from "@/lib/episodes";
import type { SituationUnit } from "@/lib/schemas/unit";
import { getUnit } from "@/lib/units";

const { recordUnitStep } = vi.hoisted(() => ({ recordUnitStep: vi.fn() }));
vi.mock("@/app/actions/units", () => ({ recordUnitStep, submitUnitTest: vi.fn() }));

let played: string[] = [];
beforeEach(() => {
  played = [];
  recordUnitStep.mockResolvedValue({ ok: true });
  window.scrollTo = vi.fn();
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (this: HTMLMediaElement) {
    played.push(this.src.split("/").at(-1)!);
    return Promise.resolve();
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  recordUnitStep.mockReset();
  localStorage.clear();
});

const unit = getUnit("it-a1-05-ou-est") as SituationUnit;
const episode = episodeFor(unit.id)!;
/** What is shown, without the non-breaking spaces of French punctuation. */
const shown = (element: HTMLElement) => element.textContent.replace(/\u00a0/g, " ");
const press = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole("button", { name }));

async function solve(user: ReturnType<typeof userEvent.setup>, beat: Beat) {
  if (beat.kind === "choice") await press(user, beat.options.find((option) => option.bad === undefined)!.text);
  else if (beat.kind === "build") for (const token of beat.tokens) await press(user, token);
  else if (beat.kind === "say") await press(user, "Je l’ai dit");
  else {
    for (const id of beat.clips) {
      await press(user, clipOf(unit, id).text);
      await press(user, clipOf(unit, id).translation);
    }
  }
}

async function open(persist = true) {
  const user = userEvent.setup();
  render(<UnitPlayer unit={unit} episode={episode} number={5} progress={null} persist={persist} />);
  await press(user, "Jouer l’épisode");
  return user;
}

describe("EpisodePlayer", () => {
  it("plays the whole episode, records the first lesson and goes on to the second", async () => {
    const user = await open();
    // One mistake: its story is told, the option goes, the next try is right.
    const first = episode.beats[0]!;
    if (first.kind !== "choice") throw new Error("expected a choice");
    const slip = first.options.find((option) => option.bad)!;
    await press(user, slip.text);
    expect(shown(screen.getByRole("status"))).toContain(slip.bad);
    expect(screen.getByRole("button", { name: slip.text }).getAttribute("aria-disabled")).toBe("true");

    for (const [index, beat] of episode.beats.entries()) {
      expect(shown(screen.getByRole("heading", { level: 1 }))).toBe(beat.ask);
      await solve(user, beat);
      expect(shown(screen.getByRole("status"))).toContain(beat.good);
      await press(user, index + 1 < episode.beats.length ? "Continuer" : "Voir la fin");
      if (index + 1 < episode.beats.length) expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    }
    expect(shown(screen.getByRole("heading", { level: 1 }))).toBe(episode.ending);
    expect(screen.getByText("8 sur 9 du premier coup")).toBeTruthy(); // speaking aloud is not graded
    expect(recordUnitStep.mock.calls.map(([input]) => input)).toEqual([
      { unitId: unit.id, lesson: "l1", step: "dialogue" },
      { unitId: unit.id, lesson: "l1", step: "key_phrases" },
    ]);
    await press(user, "Leçon suivante");
    expect(screen.getByText(/^Leçon 2/)).toBeTruthy();
    // The back arrow of a lesson: its first step leads to the presentation of the unit, where the episode can be replayed.
    await press(user, "Étape précédente");
    expect(screen.getByRole("button", { name: "Rejouer l’épisode" })).toBeTruthy();
  });

  it("shows the end, and says so, when the lesson cannot be saved", async () => {
    recordUnitStep.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = await open();
    for (const [index, beat] of episode.beats.entries()) {
      await solve(user, beat);
      await press(user, index + 1 < episode.beats.length ? "Continuer" : "Voir la fin");
    }
    expect((await screen.findByRole("alert")).textContent).toContain("Ta leçon n’est pas enregistrée");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(episode.ending);
    recordUnitStep.mockResolvedValue({ ok: true });
    await user.click(await screen.findByRole("button", { name: "Réessayer d’enregistrer" })); // once the first try is over
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(recordUnitStep).toHaveBeenLastCalledWith({ unitId: unit.id, lesson: "l1", step: "key_phrases" });
  });

  it("goes back one question at a time, then to the presentation of the unit", async () => {
    const user = await open();
    await solve(user, episode.beats[0]!);
    await press(user, "Continuer");
    await press(user, "Étape précédente");
    expect(shown(screen.getByRole("heading", { level: 1 }))).toBe(episode.beats[0]!.ask);
    await press(user, "Étape précédente");
    expect(screen.getByRole("button", { name: "Jouer l’épisode" })).toBeTruthy();
  });

  it("keeps the good start of a sentence rebuilt in the wrong order", async () => {
    const user = await open();
    await solve(user, episode.beats[0]!);
    await press(user, "Continuer");
    for (const word of ["C'è", "una", "vicino?", "qui", "farmacia"]) await press(user, word);
    expect(shown(screen.getByRole("status"))).toContain("Bon début !");
    expect(screen.getAllByRole("button", { name: /^Retirer/ }).map((b) => b.textContent)).toEqual(["C'è", "una"]);
  });

  it("plays each line on its own, and nothing by itself once the sounds are off", async () => {
    const user = await open();
    await solve(user, episode.beats[0]!);
    expect(played).toEqual(["k1.mp3"]);
    await user.click(screen.getByRole("button", { name: "Sons automatiques" }));
    await press(user, "Continuer");
    await solve(user, episode.beats[1]!);
    await press(user, "Continuer"); // a listening question
    expect(played).toEqual(["k1.mp3"]);
    await press(user, "Réécouter");
    expect(played).toEqual(["k1.mp3", "d2.mp3"]);
  });
});
