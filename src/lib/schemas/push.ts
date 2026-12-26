import { z } from "zod";

/**
 * Push services of the browsers: Apple, Chrome (and Samsung Internet), Firefox, Edge. The endpoint
 * comes from the client and our server posts to it: any other host is refused, so it cannot be
 * used to reach an arbitrary address.
 */
const PUSH_HOSTS = ["fcm.googleapis.com", "jmt17.google.com"];
const PUSH_HOST_SUFFIXES = [".push.apple.com", ".push.services.mozilla.com", ".notify.windows.com"];

export function isPushEndpoint(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    (PUSH_HOSTS.includes(url.hostname) || PUSH_HOST_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix)))
  );
}

export const pushEndpointSchema = z
  .string()
  .max(1000)
  .refine(isPushEndpoint, "Ce navigateur n’est pas pris en charge pour les notifications.");

/** What `PushSubscription.toJSON()` gives: a P-256 public key (65 bytes) and a 16-byte secret, base64url. */
export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}={0,2}$/),
  }),
});
export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

/** Whole hours only: the database triggers the reminders once an hour. */
export const REMINDER_HOURS = Array.from({ length: 17 }, (_, i) => i + 6);

const reminderHourSchema = z.number().int().min(REMINDER_HOURS[0]).max(REMINDER_HOURS[REMINDER_HOURS.length - 1]);

/** Local hour of each kind of reminder, null = off. */
export const reminderHoursSchema = z.object({
  /** One notification for the day's session. */
  daily: reminderHourSchema.nullable(),
  /** One notification for each language not done yet. */
  byLanguage: reminderHourSchema.nullable(),
});
export type ReminderHours = z.infer<typeof reminderHoursSchema>;

export interface ReminderSettings extends ReminderHours {
  /** Endpoints of the user's devices, to tell whether the current one is among them. */
  endpoints: string[];
}
