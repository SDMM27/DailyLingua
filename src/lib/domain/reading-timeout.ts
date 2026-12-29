/** How long the server's voice may take to read `text`: 8 s for a word, 43 s for the longest text. */
export function readingTimeoutMs(text: string): number {
  return 8000 + text.length * 10;
}
