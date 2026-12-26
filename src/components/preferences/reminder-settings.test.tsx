// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReminderSettings } from "./reminder-settings";

const actions = vi.hoisted(() => ({ enableReminder: vi.fn(), disableReminder: vi.fn(), setReminderHours: vi.fn() }));
vi.mock("@/app/actions/reminder", () => actions);

const ENDPOINT = "https://web.push.apple.com/abc";
const keys = { p256dh: "p", auth: "a" };
let subscribed: boolean;
const unsubscribe = vi.fn(async () => ((subscribed = false), true));
const subscription = { endpoint: ENDPOINT, toJSON: () => ({ endpoint: ENDPOINT, keys }), unsubscribe };
const registration = {
  pushManager: {
    getSubscription: async () => (subscribed ? subscription : null),
    subscribe: vi.fn(async () => ((subscribed = true), subscription)),
  },
};
const requestPermission = vi.fn(async () => "granted");

function installPush(permission: string) {
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { permission, requestPermission });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { getRegistration: async () => registration, register: vi.fn(async () => registration), ready: Promise.resolve(registration) },
  });
}

async function show(endpoints: string[] = []) {
  await act(async () => render(<ReminderSettings initial={{ daily: 18, byLanguage: null, endpoints }} publicKey="AAAA" />));
}
const box = () => screen.getByLabelText("Recevoir des notifications sur cet appareil") as HTMLInputElement;

beforeEach(() => {
  subscribed = false;
  requestPermission.mockResolvedValue("granted");
  for (const action of Object.values(actions)) action.mockResolvedValue({ ok: true });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "serviceWorker");
});

describe("ReminderSettings", () => {
  it("turns on, then offers the two reminders", async () => {
    installPush("default");
    await show();
    expect(screen.queryByLabelText("Ma session du jour")).toBeNull();
    await act(async () => fireEvent.click(box()));
    expect(actions.enableReminder).toHaveBeenCalledWith({ endpoint: ENDPOINT, keys });
    expect(box().checked).toBe(true);
    expect((screen.getByLabelText("Ma session du jour") as HTMLInputElement).checked).toBe(true);
    await act(async () => fireEvent.click(screen.getByLabelText("Chaque langue pas encore faite")));
    expect(actions.setReminderHours).toHaveBeenLastCalledWith({ daily: 18, byLanguage: 20 });
    await act(async () => fireEvent.click(screen.getByLabelText("Ma session du jour")));
    expect(actions.setReminderHours).toHaveBeenLastCalledWith({ daily: null, byLanguage: 20 });
  });

  it("explains a refused permission and stays off", async () => {
    installPush("default");
    requestPermission.mockResolvedValue("denied");
    await show();
    await act(async () => fireEvent.click(box()));
    expect(box().checked).toBe(false);
    expect(screen.getByRole("alert").textContent).toContain("bloquées");
    expect(actions.enableReminder).not.toHaveBeenCalled();
  });

  it("stays off when the server could not reach the device", async () => {
    installPush("default");
    actions.enableReminder.mockResolvedValue({ ok: false, error: "Pas partie." });
    await show();
    await act(async () => fireEvent.click(box()));
    expect(box().checked).toBe(false);
    expect(unsubscribe).toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toBe("Pas partie.");
  });

  it("is on for a known device; changes the hour, then turns off", async () => {
    installPush("granted");
    subscribed = true;
    await show([ENDPOINT]);
    expect(box().checked).toBe(true);
    await act(async () => fireEvent.change(screen.getByLabelText("Heure : Ma session du jour"), { target: { value: "7" } }));
    expect(actions.setReminderHours).toHaveBeenCalledWith({ daily: 7, byLanguage: null });
    await act(async () => fireEvent.click(box()));
    expect(actions.disableReminder).toHaveBeenCalledWith(ENDPOINT);
    expect(box().checked).toBe(false);
  });

  it("is off when the browser is subscribed for another account", async () => {
    installPush("granted");
    subscribed = true;
    await show([]);
    expect(box().checked).toBe(false);
  });

  it("points an iPhone tab to the installation", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)");
    await show();
    expect(screen.getByRole("link", { name: "Installe-la" }).getAttribute("href")).toBe("/installer");
  });
});
