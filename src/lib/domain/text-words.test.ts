import { describe, expect, it } from "vitest";
import { MAX_SENTENCE, splitWords } from "./text-words";

const words = (...args: Parameters<typeof splitWords>) => splitWords(...args).filter((p) => p.sentence !== undefined);

describe("splitWords", () => {
  it("gives the text back once joined", () => {
    const text = "  Почему птицы поют «выше»? В 2020 году — тише…\n";
    expect(splitWords("ru", text).map((p) => p.text).join("")).toBe(text);
  });

  it("gives each word its own sentence", () => {
    const found = words("ru", "Птицы поют. Город шумит!");
    expect(found.map((p) => p.text)).toEqual(["Птицы", "поют", "Город", "шумит"]);
    expect(found[1].sentence).toBe("Птицы поют.");
    expect(found[2].sentence).toBe("Город шумит!");
  });

  it("keeps hyphenated and elided words whole, and leaves numbers out", () => {
    expect(words("ru", "что-либо 2020").map((p) => p.text)).toEqual(["что-либо"]);
    expect(words("it", "l'amico").map((p) => p.text)).toEqual(["l'amico"]);
  });

  it("cuts a language written without spaces", () => {
    expect(words("zh", "我喜欢音乐。").map((p) => p.text)).toEqual(["我", "喜欢", "音乐"]);
  });

  it("cuts a very long sentence around the word", () => {
    const text = `${"а ".repeat(400)}слово ${"б ".repeat(400)}`;
    const { sentence } = words("ru", text).find((p) => p.text === "слово")!;
    expect(sentence).toContain("слово");
    expect(sentence!.length).toBeLessThanOrEqual(MAX_SENTENCE);
  });
});
