import { describe, expect, it, vi } from "vitest";
import type { PushSender } from "@/lib/push/send";
import { runReminders, type DueReminder } from "./reminders";

const due = (id: string, language: DueReminder["language"] = null): DueReminder => ({
  device: { endpoint: `https://web.push.apple.com/${id}`, keys: { p256dh: "p", auth: "a" } },
  language,
});

describe("runReminders", () => {
  it("sends every batch, drops the dead devices and reports the failures", async () => {
    const claimDue = vi.fn().mockResolvedValueOnce([due("ok"), due("ok", "ru"), due("gone")]).mockResolvedValueOnce([due("failed")]).mockResolvedValue([]);
    const removeSubscriptions = vi.fn(async () => {});
    const send = vi.fn<PushSender>(async (d) =>
      d.endpoint.endsWith("ok") ? "sent" : d.endpoint.endsWith("gone") ? "gone" : "failed");
    expect(await runReminders({ claimDue, send, removeSubscriptions, deadlineMs: 1000 })).toEqual({
      status: "partial",
      stats: { sent: 2, gone: 1, failed: 1 },
    });
    expect(send.mock.calls.slice(0, 2).map(([, message]) => message.tag)).toEqual(["daily", "language-ru"]);
    expect(removeSubscriptions).toHaveBeenCalledExactlyOnceWith([due("gone").device.endpoint]);
  });

  it("claims no new batch past the deadline", async () => {
    let time = 0;
    const claimDue = vi.fn(async () => ((time += 600), [due("ok")]));
    await runReminders({ claimDue, send: async () => "sent", removeSubscriptions: vi.fn(), deadlineMs: 1000, now: () => time });
    expect(claimDue).toHaveBeenCalledTimes(2);
  });
});
