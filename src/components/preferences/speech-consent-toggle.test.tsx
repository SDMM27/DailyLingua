// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SpeechConsentToggle } from "./speech-consent-toggle";

const setSpeechConsent = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/speech", () => ({ setSpeechConsent }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SpeechConsentToggle", () => {
  it("withdraws consent at once", async () => {
    setSpeechConsent.mockResolvedValue({ ok: true, data: undefined });
    render(<SpeechConsentToggle initial />);
    await act(async () => fireEvent.click(screen.getByLabelText(/M’enregistrer/)));
    expect(setSpeechConsent).toHaveBeenCalledWith(false);
    expect((screen.getByLabelText(/M’enregistrer/) as HTMLInputElement).checked).toBe(false);
  });

  it("goes back and says so when saving fails", async () => {
    setSpeechConsent.mockResolvedValue({ ok: false, error: "Une erreur est survenue." });
    render(<SpeechConsentToggle initial={false} />);
    await act(async () => fireEvent.click(screen.getByLabelText(/M’enregistrer/)));
    expect((screen.getByLabelText(/M’enregistrer/) as HTMLInputElement).checked).toBe(false);
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
