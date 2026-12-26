/** VAPID identity of the app for the push services. */
export interface PushConfig {
  publicKey: string;
  privateKey: string;
  /** Contact given to the push services: a `mailto:` or `https:` address (Apple refuses anything else). */
  subject: string;
}

/**
 * Null when the keys are missing or malformed: the reminder is then not offered in the preferences
 * and the scheduled job sends nothing.
 */
export function readPushConfig(source: Record<string, string | undefined> = process.env): PushConfig | null {
  const publicKey = source.VAPID_PUBLIC_KEY?.trim() ?? "";
  const privateKey = source.VAPID_PRIVATE_KEY?.trim() ?? "";
  if (!publicKey && !privateKey) return null;
  if (!/^[\w-]{87}$/.test(publicKey) || !/^[\w-]{43}$/.test(privateKey)) {
    console.error("VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY : clé manquante ou mal formée, rappels désactivés.");
    return null;
  }
  const host = source.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const subject = source.VAPID_SUBJECT?.trim() || (host ? `https://${host}` : "https://daily-lingua.invalid");
  return { publicKey, privateKey, subject };
}
