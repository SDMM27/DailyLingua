// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListenButton } from "./listen-button";

class FakeUtterance {
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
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
  it("does not cancel an idle synthesizer, which would make iOS drop the word", () => {
    expect(calls).toEqual(["resume", "speak"]);
  });

  it.each(["speaking", "pending", "paused"])("clears a synthesizer left %s before speaking", (state) => {
    act(() => spoken.onstart?.());
    act(() => spoken.onend?.());
    calls.length = 0;
    Object.assign(window.speechSynthesis, { [state]: true });
    fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
    expect(calls).toEqual(["cancel", "resume", "speak"]);
  });

  it("clears the synthesizer when trying again after a voice that never started", () => {
    act(() => vi.advanceTimersByTime(3000));
    calls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
    expect(calls).toEqual(["cancel", "resume", "speak"]);
  });

  it("says so when the browser drops the word before it starts", () => {
    act(() => spoken.onerror?.({ error: "canceled" }));
    expect(screen.getByRole("status").textContent).toMatch(/pas démarré/);
    // The queue is idle again: trying again must not cancel.
    calls.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
    expect(calls).toEqual(["resume", "speak"]);
  });

  it("says so when the voice ends without having started", () => {
    act(() => spoken.onend?.());
    expect(screen.getByRole("status").textContent).toMatch(/pas démarré/);
  });

  it("does not blame a voice the learner stopped before it started", () => {
    const stopped = spoken;
    fireEvent.click(screen.getByRole("button", { name: "Arrêter" }));
    act(() => stopped.onerror?.({ error: "canceled" }));
    expect(calls.at(-1)).toBe("cancel");
    expect(screen.queryByRole("status")).toBeNull();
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

  it("takes the message back when the voice starts late", () => {
    act(() => vi.advanceTimersByTime(3000));
    act(() => spoken.onstart?.());
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Arrêter" })).toBeTruthy();
  });

  it("does not cut or blame another button that took over", () => {
    const first = spoken;
    render(<ListenButton text="кот" language="ru" />);
    fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
    act(() => first.onerror?.({ error: "interrupted" }));
    expect(calls.at(-1)).toBe("speak");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("button", { name: "Arrêter" })).toBeTruthy();
  });

  it("forgets the timer once unmounted", () => {
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("says so when the voice fails", () => {
    act(() => spoken.onerror?.({ error: "synthesis-failed" }));
    expect(screen.getByRole("status")).toBeTruthy();
  });
});
