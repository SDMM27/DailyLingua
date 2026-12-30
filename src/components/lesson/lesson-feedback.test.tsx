// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LessonFeedbackBar } from "./lesson-feedback";

const { saveLessonFeedback } = vi.hoisted(() => ({ saveLessonFeedback: vi.fn() }));
vi.mock("@/app/actions/lesson", () => ({ saveLessonFeedback }));
afterEach(cleanup);

const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

it("saves the choice", async () => {
  saveLessonFeedback.mockResolvedValue({ ok: true });
  render(<LessonFeedbackBar id="l" initial={null} canSave />);
  fireEvent.click(screen.getByRole("button", { name: "Encore comme ça" }));
  expect(await screen.findByText(/^Noté/)).toBeTruthy();
  expect(saveLessonFeedback).toHaveBeenCalledWith({ id: "l", feedback: "more" });
});

it("goes back to the previous choice when saving fails", async () => {
  saveLessonFeedback.mockResolvedValue({ ok: false, error: "Oups." });
  render(<LessonFeedbackBar id="l" initial="more" canSave />);
  fireEvent.click(screen.getByRole("button", { name: "Pas pour moi" }));
  expect(await screen.findByText("Oups.")).toBeTruthy();
  expect(pressed("Encore comme ça")).toBe("true");
});
