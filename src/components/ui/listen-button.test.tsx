// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListenButton } from "./listen-button";

class FakeUtterance {
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

const calls: string[] = [];
let spoken: FakeUtterance;

beforeEach(() => {
  vi.useFakeTimers();
  calls.length = 0;
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [{ lang: "ru-RU", localService: true }],
    cancel: () => calls.push("cancel"),
    resume: () => calls.push("resume"),
    speak: (utterance: FakeUtterance) => {
      calls.push("speak");
      spoken = utterance;
    },
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  render(<ListenButton text="дом" language="ru" />);
  fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("ListenButton", () => {
  it("clears a stuck synthesizer before speaking", () => {
    expect(calls).toEqual(["cancel", "resume", "speak"]);
  });

  it("says so when the voice never starts", () => {
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("status").textContent).toMatch(/pas démarré/);
    fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("lets a voice that started finish, without a message", () => {
    act(() => spoken.onstart?.());
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole("button", { name: "Arrêter" })).toBeTruthy();
    act(() => spoken.onend?.());
    expect(screen.getByRole("button", { name: "Écouter" })).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("says so when the voice fails", () => {
    act(() => spoken.onerror?.());
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
