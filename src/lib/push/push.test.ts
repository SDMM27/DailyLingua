import { afterEach, describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";
import { readPushConfig } from "./config";
import { createPushSender, REMINDER_MESSAGE } from "./send";

const keys = generateVAPIDKeys();
const env = { VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey };
const subscription = { endpoint: "https://web.push.apple.com/secret-token", keys: { p256dh: "p", auth: "a" } };

afterEach(() => vi.restoreAllMocks());

describe("readPushConfig", () => {
  it("is off without keys", () => expect(readPushConfig({})).toBeNull());

  it("is off, and says so, with a missing or malformed key", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(readPushConfig({ VAPID_PUBLIC_KEY: keys.publicKey })).toBeNull();
    expect(readPushConfig({ ...env, VAPID_PRIVATE_KEY: "short" })).toBeNull();
    expect(error).toHaveBeenCalledTimes(2);
  });

  it("reads generated keys and takes the production URL as contact", () => {
    expect(readPushConfig({ ...env, VERCEL_PROJECT_PRODUCTION_URL: "app.test" })?.subject).toBe("https://app.test");
    expect(readPushConfig({ ...env, VAPID_SUBJECT: "mailto:a@b.test" })?.subject).toBe("mailto:a@b.test");
  });
});

describe("createPushSender", () => {
  const config = readPushConfig(env)!;
  const failing = (statusCode?: number) => vi.fn().mockRejectedValue(Object.assign(new Error("no"), { statusCode }));

  it("sends the message as JSON", async () => {
    const send = vi.fn().mockResolvedValue({});
    expect(await createPushSender(config, vi.fn(), send)(subscription, REMINDER_MESSAGE)).toBe("sent");
    expect(JSON.parse(send.mock.calls[0][1])).toEqual(REMINDER_MESSAGE);
  });

  it.each([404, 410])("reports a dead subscription (%i)", async (status) => {
    expect(await createPushSender(config, vi.fn(), failing(status))(subscription, REMINDER_MESSAGE)).toBe("gone");
  });

  it.each([429, 500, undefined])("reports a failure (%s) without logging the endpoint", async (status) => {
    const log = vi.fn();
    expect(await createPushSender(config, log, failing(status))(subscription, REMINDER_MESSAGE)).toBe("failed");
    expect(log.mock.calls[0][0]).not.toContain("secret-token");
  });

  it("never contacts a host that is not a push service", async () => {
    const send = vi.fn();
    expect(await createPushSender(config, vi.fn(), send)({ ...subscription, endpoint: "https://10.0.0.1/x" }, REMINDER_MESSAGE)).toBe("gone");
    expect(send).not.toHaveBeenCalled();
  });
});
