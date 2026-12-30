// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { UnitItem, UnitProgress } from "@/lib/schemas/unit";
import { flatSteps } from "@/lib/domain/units";
import { getUnit } from "@/lib/units";
import { UnitPlayer } from "./unit-player";

const { recordUnitStep, submitUnitTest } = vi.hoisted(() => ({ recordUnitStep: vi.fn(), submitUnitTest: vi.fn() }));
vi.mock("@/app/actions/units", () => ({ recordUnitStep, submitUnitTest }));

beforeEach(() => {
  recordUnitStep.mockResolvedValue({ ok: true });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const unit = getUnit("it-a1-02-cafe")!;
const lastOfFirstLesson = flatSteps(unit).filter((s) => s.lesson === "l1").at(-1)!;
/** Every step of lesson 1 validated but the last one. */
const progress: UnitProgress = {
  unitId: unit.id,
  steps: Object.fromEntries(
    flatSteps(unit)
      .filter((s) => s.lesson === "l1" && s.key !== lastOfFirstLesson.key)
      .map((s) => [s.key, "2026-12-29T10:00:00Z"]),
  ),
  bestScore: null,
  testAttempts: 0,
  passedAt: null,
};

async function answer(user: ReturnType<typeof userEvent.setup>, item: UnitItem) {
  const press = (name: string) => user.click(screen.getAllByRole("button", { name }).find((b) => !b.hasAttribute("disabled"))!);
  if (item.kind === "mcq" || item.kind === "listen_mcq") {
    const index = item.options.findIndex((o) => o.id === item.answer);
    await user.click(screen.getAllByRole("radio")[index]!);
  } else if (item.kind === "match") {
    for (const pair of item.pairs) {
      await press(pair.left);
      await press(pair.right.fr);
    }
  } else if (item.kind === "cloze" || item.kind === "type") {
    await user.type(screen.getByRole("textbox"), item.accept[0]!);
  } else {
    // Tiles may hold several words: take the one the rest of the sentence starts with.
    let rest = item.answer;
    const left = [...item.tokens];
    while (left.length > 0) {
      const tile = left.filter((token) => rest.startsWith(token)).sort((a, b) => b.length - a.length)[0]!;
      left.splice(left.indexOf(tile), 1);
      rest = rest.slice(tile.length).replace(/^[\p{P}\s]+/u, "");
      await press(tile);
    }
  }
}

describe("UnitPlayer", () => {
  it("ends a lesson on its own screen, saves the step and lets the learner go on", async () => {
    const user = userEvent.setup();
    render(<UnitPlayer unit={unit} number={2} progress={progress} persist streak={6} />);
    await user.click(screen.getByRole("button", { name: "Reprendre" }));
    if (lastOfFirstLesson.step !== "exercises") await user.click(screen.getByRole("button", { name: "Continuer" }));
    const ids = unit.lessons[0]!.steps.at(-1)!.itemIds;
    for (const id of ids) {
      await answer(user, unit.items.find((i) => i.id === id)!);
      await user.click(screen.getByRole("button", { name: "Vérifier" }));
      expect(screen.getByRole("status").textContent).toContain("Bravo");
      await user.click(screen.getByRole("button", { name: "Continuer" }));
    }
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Leçon 1 terminée !");
    expect(screen.getByText("6 jours d’affilée")).toBeTruthy();
    expect(recordUnitStep).toHaveBeenCalledWith({ unitId: unit.id, lesson: "l1", step: lastOfFirstLesson.step });
    expect(screen.getByRole("link", { name: "M’arrêter là pour aujourd’hui" }).getAttribute("href")).toBe("/");
    await user.click(screen.getByRole("button", { name: "Leçon suivante" }));
    expect(screen.getByText(/^Leçon 2/)).toBeTruthy();
  });

  it("leaves the streak out when the learner hides it", async () => {
    render(<UnitPlayer unit={unit} number={2} progress={null} persist streak={null} />);
    expect(screen.getByRole("button", { name: "Commencer" })).toBeTruthy();
    expect(screen.queryByText(/d’affilée/)).toBeNull();
  });
});
