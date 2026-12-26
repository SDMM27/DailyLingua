import { describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";
import { loadPushConfig, saveReminderTarget } from "./config";
import { createPushSender, DAILY_MESSAGE, languageMessage } from "./send";

const subscription = { endpoint: "https://web.push.apple.com/secret-token", keys: { p256dh: "p", auth: "a" } };

/** `push_config` in memory. */
function fakeAdmin(row: Record<string, unknown> | null = null) {
  const state = { row };
  const table = {
    select: () => ({ maybeSingle: async () => ({ data: state.row, error: null }) }),
    upsert: vi.fn(async (value: Record<string, unknown>) => ((state.row ??= value), { error: null })),
    update: vi.fn((value: Record<string, unknown>) => ({
      eq: async () => ((state.row = { ...state.row, ...value }), { error: null }),
    })),
  };
  return { state, table, admin: { from: () => table } as never };
}

describe("loadPushConfig", () => {
  it("creates the keys once, then reads them", async () => {
    const { admin, table } = fakeAdmin();
    const first = await loadPushConfig(admin, { VERCEL_PROJECT_PRODUCTION_URL: "app.test" });
    expect(first.publicKey).toHaveLength(87);
    expect(first.privateKey).toHaveLength(43);
    expect(first.subject).toBe("https://app.test");
    expect((await loadPushConfig(admin, {})).publicKey).toBe(first.publicKey);
    expect(table.upsert).toHaveBeenCalledOnce();
  });
});

describe("saveReminderTarget", () => {
  const production = { VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "app.test", CRON_SECRET: "s".repeat(32) };

  it("registers the production app", async () => {
    const { admin, state } = fakeAdmin({});
    await saveReminderTarget(admin, production);
    expect(state.row).toEqual({ app_url: "https://app.test", cron_secret: production.CRON_SECRET });
  });

  it("leaves it alone from a preview, and fails without a secret", async () => {
    const { admin, table } = fakeAdmin({});
    await saveReminderTarget(admin, { ...production, VERCEL_ENV: "preview" });
    await expect(saveReminderTarget(admin, { ...production, CRON_SECRET: "" })).rejects.toThrow("CRON_SECRET");
    expect(table.update).not.toHaveBeenCalled();
  });
});

describe("languageMessage", () => {
  it("names the language and does not replace the one of another language", () => {
    expect(languageMessage("ru").title).toContain("Russe");
    expect(languageMessage("ru").tag).not.toBe(languageMessage("it").tag);
  });
});

describe("createPushSender", () => {
  const config = { ...generateVAPIDKeys(), subject: "https://app.test" };
  const failing = (statusCode?: number) => vi.fn().mockRejectedValue(Object.assign(new Error("no"), { statusCode }));

  it("sends the message as JSON", async () => {
    const send = vi.fn().mockResolvedValue({});
    expect(await createPushSender(config, vi.fn(), send)(subscription, DAILY_MESSAGE)).toBe("sent");
    expect(JSON.parse(send.mock.calls[0][1])).toEqual(DAILY_MESSAGE);
  });

  it.each([404, 410])("reports a dead subscription (%i)", async (status) => {
    expect(await createPushSender(config, vi.fn(), failing(status))(subscription, DAILY_MESSAGE)).toBe("gone");
  });

  it.each([429, 500, undefined])("reports a failure (%s) without logging the endpoint", async (status) => {
    const log = vi.fn();
    expect(await createPushSender(config, log, failing(status))(subscription, DAILY_MESSAGE)).toBe("failed");
    expect(log.mock.calls[0][0]).not.toContain("secret-token");
  });

  it("never contacts a host that is not a push service", async () => {
    const send = vi.fn();
    expect(await createPushSender(config, vi.fn(), send)({ ...subscription, endpoint: "https://10.0.0.1/x" }, DAILY_MESSAGE)).toBe("gone");
    expect(send).not.toHaveBeenCalled();
  });
});
