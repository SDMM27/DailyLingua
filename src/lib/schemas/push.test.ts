import { describe, expect, it } from "vitest";
import { isPushEndpoint, reminderHoursSchema } from "./push";

describe("isPushEndpoint", () => {
  it.each([
    "https://web.push.apple.com/QABC",
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("accepts %s", (url) => expect(isPushEndpoint(url)).toBe(true));

  it.each([
    "http://web.push.apple.com/x",
    "https://169.254.169.254/latest",
    "https://localhost/x",
    "https://fcm.googleapis.com.evil.test/x",
    "https://evilpush.apple.com/x",
    "https://fcm.googleapis.com:8443/x",
    "https://user@fcm.googleapis.com/x",
    "not a url",
  ])("refuses %s", (url) => expect(isPushEndpoint(url)).toBe(false));
});

describe("reminderHoursSchema", () => {
  const accepts = (daily: unknown) => reminderHoursSchema.safeParse({ daily, byLanguage: null }).success;
  it("accepts whole hours of the day, or null for off", () => {
    expect([6, 18, 22, null].every(accepts)).toBe(true);
    expect([5, 23, 18.5, "18", undefined].some(accepts)).toBe(false);
  });
});
