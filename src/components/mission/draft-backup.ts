/**
 * Copy of a written text kept in the browser while the server does not have it: a failed save, then
 * a reload, must not lose it. `base` is the last text known to be saved when the copy was made.
 */
const key = (sessionId: string) => `dl-draft-${sessionId}`;

export function backUpDraft(sessionId: string, text: string, base: string): void {
  try {
    localStorage.setItem(key(sessionId), JSON.stringify({ text, base }));
  } catch {
    // Storage refused or full: only the server copy is left.
  }
}

export function clearDraftBackup(sessionId: string): void {
  try {
    localStorage.removeItem(key(sessionId));
  } catch {}
}

/** The text to put back, or null when there is none or when the server has moved on since. */
export function readDraftBackup(sessionId: string, savedText: string): string | null {
  try {
    const backup = JSON.parse(localStorage.getItem(key(sessionId)) ?? "null") as { text?: unknown; base?: unknown } | null;
    if (typeof backup?.text !== "string" || typeof backup.base !== "string" || backup.text === savedText) return null;
    // A save cut short may have reached the server with the beginning of the text.
    const partlySaved = backup.text.startsWith(savedText) && savedText.startsWith(backup.base);
    return backup.base === savedText || partlySaved ? backup.text : null;
  } catch {
    return null;
  }
}
