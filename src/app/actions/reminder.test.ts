import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PushOutcome } from "@/lib/push/send";
import { disableReminder, enableReminder, setReminderHour } from "./reminder";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const repo = vi.hoisted(() => ({
  isDemo: false,
  setReminderHour: vi.fn(async () => {}),
  savePushSubscription: vi.fn(async () => {}),
  deletePushSubscription: vi.fn(async () => {}),
}));
const push = vi.hoisted(() => ({ config: {} as object | null, send: vi.fn<() => Promise<PushOutcome>>() }));
vi.mock("@/lib/data/repository", () => ({ getRepository: async () => repo }));
vi.mock("@/lib/push/config", () => ({ readPushConfig: () => push.config }));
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
    expect((await enableReminder({ subscription, hour: 19 })).ok).toBe(true);
    expect(repo.setReminderHour).toHaveBeenCalledWith(19);
    expect(repo.savePushSubscription).toHaveBeenCalledWith(subscription);
    expect(push.send).toHaveBeenCalledOnce();
    expect(repo.deletePushSubscription).not.toHaveBeenCalled();
  });

  it("does not keep a device the confirmation could not reach", async () => {
    push.send.mockResolvedValue("failed");
    expect((await enableReminder({ subscription, hour: 19 })).ok).toBe(false);
    expect(repo.deletePushSubscription).toHaveBeenCalledWith(subscription.endpoint);
  });

  it("refuses an address that is not a push service, the demo, and missing keys", async () => {
    expect((await enableReminder({ subscription: { ...subscription, endpoint: "https://10.0.0.1/" }, hour: 19 })).ok).toBe(false);
    push.config = null;
    expect((await enableReminder({ subscription, hour: 19 })).ok).toBe(false);
    repo.isDemo = true;
    expect((await enableReminder({ subscription, hour: 19 })).ok).toBe(false);
    expect(repo.savePushSubscription).not.toHaveBeenCalled();
  });

  it("changes the hour and removes a device", async () => {
    expect((await setReminderHour(8)).ok).toBe(true);
    expect((await setReminderHour(3)).ok).toBe(false);
    expect(repo.setReminderHour).toHaveBeenCalledExactlyOnceWith(8);
    expect((await disableReminder(subscription.endpoint)).ok).toBe(true);
    expect(repo.deletePushSubscription).toHaveBeenCalledWith(subscription.endpoint);
  });
});
