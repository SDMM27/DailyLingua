// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReminderBanner } from "./reminder-banner";

const device = vi.hoisted(() => ({ readDevice: vi.fn(), turnOnDevice: vi.fn(), GENERIC_ERROR: "Erreur" }));
vi.mock("./device", () => device);

const QUESTION = "Veux-tu un rappel pour ta session du jour ?";
const show = () => act(async () => render(<ReminderBanner publicKey="k" endpoints={[]} />));
const click = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("Notification", { permission: "default" });
  device.readDevice.mockResolvedValue("off");
  device.turnOnDevice.mockResolvedValue(null);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("ReminderBanner", () => {
  it("asks for the permission only after « Activer », then links to the settings", async () => {
    await show();
    expect(screen.getByText(QUESTION)).toBeTruthy();
    expect(device.turnOnDevice).not.toHaveBeenCalled();
    await click("Activer");
    expect(device.turnOnDevice).toHaveBeenCalledWith("k");
    expect(screen.getByRole("link").getAttribute("href")).toBe("/preferences");
  });

  it("does not ask again after « Non merci »", async () => {
    await show();
    await click("Non merci");
    expect(screen.queryByText(QUESTION)).toBeNull();
    cleanup();
    await show();
    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  it("keeps the question and says why when it fails", async () => {
    device.turnOnDevice.mockResolvedValue("Bloquées.");
    await show();
    await click("Activer");
    expect(screen.getByRole("alert").textContent).toBe("Bloquées.");
  });

  it.each(["on", "unsupported", "needs-install"])("stays away when the device is « %s »", async (state) => {
    device.readDevice.mockResolvedValue(state);
    await show();
    expect(screen.queryByText(QUESTION)).toBeNull();
  });

  it("stays away when notifications are blocked", async () => {
    vi.stubGlobal("Notification", { permission: "denied" });
    await show();
    expect(screen.queryByText(QUESTION)).toBeNull();
  });
});
