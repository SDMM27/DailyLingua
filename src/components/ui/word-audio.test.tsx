// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListenButton, useSpeakWord } from "./listen-button";
import { WordAudioProvider } from "./word-audio";

const played: string[] = [];
let audio: { onended: (() => void) | null; pause: ReturnType<typeof vi.fn> };
const fetchMock = vi.fn();
let clip = 0;

class FakeAudio {
  src = "";
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  pause = vi.fn();
  constructor() {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    audio = this;
  }
  play() {
    played.push(this.src);
    return Promise.resolve();
  }
}

vi.stubGlobal("Audio", FakeAudio);

beforeEach(() => {
  played.length = 0;
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => new Response("mp3", { headers: { "Content-Type": "audio/mpeg" } }));
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => `blob:${++clip}`);
});
afterEach(cleanup);

const show = (text: string) =>
  render(
    <WordAudioProvider enabled>
      <ListenButton text={text} language="ru" />
    </WordAudioProvider>,
  );
const tap = (name = "Écouter") => act(async () => void fireEvent.click(screen.getByRole("button", { name })));

describe("ListenButton with the server's voice", () => {
  it("starts on silence within the tap, then plays the clip, and keeps it for the next tap", async () => {
    show("дом");
    fireEvent.click(screen.getByRole("button", { name: "Écouter" }));
    expect(played).toEqual([expect.stringMatching(/^data:audio\/wav/)]);
    await act(async () => {});
    await vi.waitFor(() => expect(played.at(-1)).toMatch(/^blob:/));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ text: "дом", language: "ru" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/word-audio");
    act(() => audio.onended?.());
    await tap();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(played.at(-1)).toMatch(/^blob:/);
    act(() => audio.onended?.());
    expect(screen.getByRole("button", { name: "Écouter" })).toBeTruthy();
  });

  it("does not play a clip that arrives after « Arrêter »", async () => {
    let answer: (response: Response) => void = () => {};
    fetchMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    show("кот");
    await tap();
    await tap("Arrêter");
    await act(async () => answer(new Response("mp3", { headers: { "Content-Type": "audio/mpeg" } })));
    await act(async () => void (await new Promise((done) => setTimeout(done, 20))));
    expect(played).toHaveLength(1);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it.each([
    ["a refusal", () => Response.json({}, { status: 503 })],
    ["the sign-in page", () => new Response("<html>", { headers: { "Content-Type": "text/html" } })],
  ])("says so on %s, when the device has no voice", async (_, response) => {
    fetchMock.mockImplementation(async () => response());
    show("лес");
    await tap();
    expect((await screen.findByRole("status")).textContent).toMatch(/pas démarré/);
  });

  it("falls back on the device's voice, and says so", async () => {
    const speak = vi.fn();
    vi.stubGlobal("speechSynthesis", {
      getVoices: () => [{ lang: "ru-RU", localService: true }],
      cancel: vi.fn(),
      resume: vi.fn(),
      speak,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("SpeechSynthesisUtterance", class {});
    fetchMock.mockImplementation(async () => Response.json({}, { status: 503 }));
    show("мир");
    await tap();
    expect((await screen.findByRole("status")).textContent).toMatch(/Voix en ligne indisponible/);
    expect(speak).toHaveBeenCalledTimes(1);
    cleanup();
    Reflect.deleteProperty(window, "speechSynthesis");
  });

  it("cuts a word when another button takes over", async () => {
    render(
      <WordAudioProvider enabled>
        <ListenButton text="раз" language="ru" />
        <ListenButton text="два" language="ru" />
      </WordAudioProvider>,
    );
    const [first, second] = screen.getAllByRole("button");
    await act(async () => void fireEvent.click(first));
    await act(async () => void fireEvent.click(second));
    expect(first.textContent).toBe("Écouter");
    expect(second.textContent).toBe("Arrêter");
  });

  it("stops the word said by an option when its question goes away", async () => {
    function Option() {
      const speak = useSpeakWord();
      return <button onClick={() => speak("три", "ru")}>Son 1</button>;
    }
    render(
      <WordAudioProvider enabled>
        <Option />
      </WordAudioProvider>,
    );
    await tap("Son 1");
    await vi.waitFor(() => expect(played.at(-1)).toMatch(/^blob:/));
    audio.pause.mockClear();
    cleanup();
    expect(audio.pause).toHaveBeenCalledTimes(1);
  });

  it("says that a long text is being prepared, until it starts", async () => {
    vi.useFakeTimers();
    try {
      let answer: (response: Response) => void = () => {};
      fetchMock.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
      show("Длинный исправленный текст.");
      await tap();
      expect(screen.queryByRole("status")).toBeNull();
      act(() => void vi.advanceTimersByTime(1000));
      expect(screen.getByRole("status").textContent).toMatch(/Préparation/);
      vi.useRealTimers();
      await act(async () => answer(new Response("mp3", { headers: { "Content-Type": "audio/mpeg" } })));
      await vi.waitFor(() => expect(screen.queryByRole("status")).toBeNull());
      expect(played.at(-1)).toMatch(/^blob:/);
      expect(screen.getByRole("button", { name: "Arrêter" })).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
