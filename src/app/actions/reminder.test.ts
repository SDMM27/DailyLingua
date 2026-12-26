import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PushOutcome } from "@/lib/push/send";
import { disableReminder, enableReminder, setReminderHours } from "./reminder";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const repo = vi.hoisted(() => ({
  isDemo: false,
  setReminderHours: vi.fn(async () => {}),
  savePushSubscription: vi.fn(async () => {}),
  deletePushSubscription: vi.fn(async () => {}),
}));
const push = vi.hoisted(() => ({ config: {} as object | null, register: vi.fn(async () => {}), send: vi.fn<() => Promise<PushOutcome>>() }));
vi.mock("@/lib/data/repository", () => ({ getRepository: async () => repo }));
vi.mock("@/lib/push/server", () => ({ getPushConfig: async () => push.config, registerReminderTarget: push.register }));
vi.mock("@/lib/push/send", () => ({ createPushSender: () => push.send, CONFIRMATION_MESSAGE: {} }));

const subscription = {
  endpoint: "https://web.push.apple.com/abc",
  keys: { p256dh: "B".repeat(87), auth: "a".repeat(22) },
};

beforeEach(() => {
  vi.clearAllMocks();
  repo.isDemo = false;
  push.config = {};
  push.send.mockResolvedValue("sent");
});

describe("reminder actions", () => {
  it("saves the device and sends the confirmation", async () => {
    expect((await enableReminder(subscription)).ok).toBe(true);
    expect(push.register).toHaveBeenCalledOnce();
    expect(repo.savePushSubscription).toHaveBeenCalledWith(subscription);
    expect(push.send).toHaveBeenCalledOnce();
    expect(repo.deletePushSubscription).not.toHaveBeenCalled();
  });

  it("does not keep a device the confirmation could not reach", async () => {
    push.send.mockResolvedValue("failed");
    expect((await enableReminder(subscription)).ok).toBe(false);
    expect(repo.deletePushSubscription).toHaveBeenCalledWith(subscription.endpoint);
  });

  it("keeps nothing when the hourly call cannot be set up", async () => {
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    push.register.mockRejectedValueOnce(new Error("CRON_SECRET"));
    expect((await enableReminder(subscription)).ok).toBe(false);
    expect(repo.savePushSubscription).not.toHaveBeenCalled();
  });

  it("refuses an address that is not a push service, the demo, and missing keys", async () => {
    expect((await enableReminder({ ...subscription, endpoint: "https://10.0.0.1/" })).ok).toBe(false);
    push.config = null;
    expect((await enableReminder(subscription)).ok).toBe(false);
    repo.isDemo = true;
    expect((await enableReminder(subscription)).ok).toBe(false);
    expect(repo.savePushSubscription).not.toHaveBeenCalled();
  });

  it("changes the hours and removes a device", async () => {
    expect((await setReminderHours({ daily: 8, byLanguage: null })).ok).toBe(true);
    expect((await setReminderHours({ daily: 3, byLanguage: null })).ok).toBe(false);
    expect(repo.setReminderHours).toHaveBeenCalledExactlyOnceWith({ daily: 8, byLanguage: null });
    expect((await disableReminder(subscription.endpoint)).ok).toBe(true);
    expect(repo.deletePushSubscription).toHaveBeenCalledWith(subscription.endpoint);
  });
});
