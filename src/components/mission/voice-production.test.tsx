// @vitest-environment jsdom
import { Activity } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductionTask as ProductionTaskData } from "@/lib/schemas/mission";
import { ProductionTask } from "./production-task";

const spoken: ProductionTaskData = { mode: "spoken", prompt: "Расскажи о фильме.", hints: [], targetLength: "80–100 mots" };

/** A fake microphone and MediaRecorder: `stop` emits one chunk of the given type. */
function installRecorder(type = "audio/mp4") {
  const track = { stop: vi.fn() };
  const getUserMedia = vi.fn(async () => ({ getTracks: () => [track] }));
  class FakeRecorder {
    static isTypeSupported = (t: string) => t === type;
    state = "inactive";
    mimeType = type;
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob([new Uint8Array(10)], { type }) });
      this.onstop?.();
    }
  }
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
  URL.createObjectURL = vi.fn(() => "blob:rec");
  URL.revokeObjectURL = vi.fn();
  return { track, getUserMedia };
}

const fetchMock = vi.fn();
beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function renderTask(consent = true, onConsent = vi.fn(async () => true), onRequestFeedback = vi.fn(async () => null)) {
  render(
    <ProductionTask
      language="ru"
      task={spoken}
      onSave={async () => true}
      onRequestFeedback={onRequestFeedback}
      speech={{ sessionId: "s1", consent, maxSeconds: 180, onConsent }}
    />,
  );
  return { onConsent, onRequestFeedback };
}

async function record() {
  await act(async () => fireEvent.click(screen.getByRole("button", { name: /Enregistrer/ })));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Arrêter" })));
}

describe("ProductionTask, recorded speaking", () => {
  it("asks for consent first, and never opens the microphone without it", async () => {
    const { getUserMedia } = installRecorder();
    const { onConsent } = renderTask(false, vi.fn(async () => true));
    expect(screen.getByText(/AssemblyAI/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Enregistrer/ })).toBeNull();
    expect(getUserMedia).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "J’accepte" })));
    expect(onConsent).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /Enregistrer/ })).toBeTruthy();
  });

  it("turns the recording into the text to correct, read-only, and sends it as speech", async () => {
    const { track } = installRecorder();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ text: "Вчера я смотреть фильм и он мне очень понравился." }), { status: 200 }));
    const { onRequestFeedback } = renderTask();
    await record();
    expect(track.stop).toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Envoyer" })));
    const textarea = (await screen.findByDisplayValue("Вчера я смотреть фильм и он мне очень понравился.")) as HTMLTextAreaElement;
    expect(textarea.readOnly).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/transcribe");
    const form = init.body as FormData;
    expect(form.get("sessionId")).toBe("s1");
    expect((form.get("audio") as Blob).type).toBe("audio/mp4");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /correction/i })));
    expect(onRequestFeedback).toHaveBeenCalledWith("Вчера я смотреть фильм и он мне очень понравился.", { fromSpeech: true });
  });

  it("shows the server's message when transcription fails and keeps writing possible", async () => {
    installRecorder();
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: "Tu as atteint les 6 enregistrements du jour." }), { status: 429 }));
    renderTask();
    await record();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Envoyer" })));
    expect((await screen.findByRole("alert")).textContent).toContain("6 enregistrements");
    fireEvent.click(screen.getByRole("button", { name: "Écrire plutôt" }));
    const textarea = screen.getByPlaceholderText("Écris ici…") as HTMLTextAreaElement;
    expect(textarea.readOnly).toBe(false);
  });

  describe("when the learner leaves the step and comes back", () => {
    const at = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <ProductionTask language="ru" task={spoken} onSave={async () => true} speech={{ sessionId: "s1", consent: true, maxSeconds: 180, onConsent: vi.fn() }} />
      </Activity>
    );

    it("closes the microphone and keeps what was said", async () => {
      const { track } = installRecorder();
      const { rerender } = render(at("visible"));
      await act(async () => fireEvent.click(screen.getByRole("button", { name: /Enregistrer/ })));
      await act(async () => rerender(at("hidden")));
      expect(track.stop).toHaveBeenCalled();
      await act(async () => rerender(at("visible")));
      expect(screen.getByRole("button", { name: "Envoyer" })).toBeTruthy();
      expect(document.querySelector("audio")!.src).toBe("blob:rec");
    });

    it("finds the transcription that arrived meanwhile", async () => {
      installRecorder();
      let answer: (response: Response) => void = () => {};
      fetchMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
      const { rerender } = render(at("visible"));
      await record();
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Envoyer" })));
      await act(async () => rerender(at("hidden")));
      await act(async () => answer(new Response(JSON.stringify({ text: "Вчера я смотрел фильм." }), { status: 200 })));
      await act(async () => rerender(at("visible")));
      expect(screen.getByDisplayValue("Вчера я смотрел фильм.")).toBeTruthy();
      expect(fetchMock).toHaveBeenCalledOnce();
    });

    it("does not open the microphone when it is allowed after leaving", async () => {
      const { track, getUserMedia } = installRecorder();
      let allow: (stream: { getTracks: () => (typeof track)[] }) => void = () => {};
      getUserMedia.mockReturnValue(new Promise((resolve) => (allow = resolve)));
      const { rerender } = render(at("visible"));
      await act(async () => fireEvent.click(screen.getByRole("button", { name: /Enregistrer/ })));
      await act(async () => rerender(at("hidden")));
      await act(async () => allow({ getTracks: () => [track] }));
      expect(track.stop).toHaveBeenCalled();
      await act(async () => rerender(at("visible")));
      expect(screen.getByRole("button", { name: /Enregistrer/ })).toBeTruthy();
    });
  });

  it("stops recording by itself at the time limit", async () => {
    vi.useFakeTimers();
    installRecorder();
    render(
      <ProductionTask language="ru" task={spoken} onSave={async () => true} speech={{ sessionId: "s1", consent: true, maxSeconds: 2, onConsent: vi.fn() }} />,
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Enregistrer/ })));
    await act(async () => vi.advanceTimersByTime(2500));
    expect(screen.getByRole("button", { name: "Envoyer" })).toBeTruthy();
  });

  it("releases the microphone when leaving while recording", async () => {
    const { track } = installRecorder();
    const { unmount } = render(
      <ProductionTask language="ru" task={spoken} onSave={async () => true} speech={{ sessionId: "s1", consent: true, maxSeconds: 60, onConsent: vi.fn() }} />,
    );
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Enregistrer/ })));
    unmount();
    expect(track.stop).toHaveBeenCalled();
  });

  it("offers only writing when the browser cannot record", () => {
    vi.stubGlobal("MediaRecorder", undefined);
    renderTask();
    expect(screen.queryByRole("button", { name: /Enregistrer/ })).toBeNull();
    expect(screen.getByPlaceholderText("Écris ici…")).toBeTruthy();
  });
});
