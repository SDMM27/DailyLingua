import { describe, expect, it, vi } from "vitest";
import type { PushOutcome } from "@/lib/push/send";
import { runReminders } from "./reminders";

const device = (id: string) => ({ endpoint: `https://web.push.apple.com/${id}`, keys: { p256dh: "p", auth: "a" } });

describe("runReminders", () => {
  it("sends every batch, drops the dead devices and reports the failures", async () => {
    const claimDue = vi.fn().mockResolvedValueOnce([device("ok"), device("gone")]).mockResolvedValueOnce([device("failed")]).mockResolvedValue([]);
    const removeSubscriptions = vi.fn(async () => {});
    const send = vi.fn(async (d: { endpoint: string }): Promise<PushOutcome> =>
      d.endpoint.endsWith("ok") ? "sent" : d.endpoint.endsWith("gone") ? "gone" : "failed");
    expect(await runReminders({ claimDue, send, removeSubscriptions, deadlineMs: 1000 })).toEqual({
      status: "partial",
      stats: { configured: 1, sent: 1, gone: 1, failed: 1 },
    });
    expect(removeSubscriptions).toHaveBeenCalledExactlyOnceWith([device("gone").endpoint]);
  });

  it("claims nobody without the VAPID keys", async () => {
    const claimDue = vi.fn();
    const result = await runReminders({ claimDue, send: null, removeSubscriptions: vi.fn(), deadlineMs: 1000 });
    expect(result).toEqual({ status: "ok", stats: { configured: 0 } });
    expect(claimDue).not.toHaveBeenCalled();
  });

  it("claims no new batch past the deadline", async () => {
    let time = 0;
    const claimDue = vi.fn(async () => ((time += 600), [device("ok")]));
    await runReminders({ claimDue, send: async () => "sent", removeSubscriptions: vi.fn(), deadlineMs: 1000, now: () => time });
    expect(claimDue).toHaveBeenCalledTimes(2);
  });
});
