/**
 * What this device last showed (the goal ring, the streak), so that a screen can animate from there to the current value.
 * Local storage can be missing or throw (private window, blocked site data): every access is guarded and the screen
 * then simply shows the final value.
 */
const PREFIX = "dl.seen.";

export function readSeen(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeSeen(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Nothing to remember: the next visit shows the value without animating.
  }
}

/** The XP of the day this device last saw, for the same day; 0 when it saw an earlier day, null when it saw nothing. */
export function previousGoalXp(raw: unknown, day: string): number | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { day: seenDay, xp } = raw as { day?: unknown; xp?: unknown };
  if (typeof seenDay !== "string" || typeof xp !== "number" || !Number.isFinite(xp)) return null;
  return seenDay === day ? xp : 0;
}

/** The streak this device last saw, or null. */
export function previousStreak(raw: unknown): number | null {
  return typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : null;
}
