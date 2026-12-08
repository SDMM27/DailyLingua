import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { alphabetGroup } from "@/lib/alphabets";
import { pinyinOf, unitDisplayedTexts, unknownCharacters } from "@/lib/domain/hanzi";
import {
  buildPinyinCheck,
  buildPinyinExercises,
  isPinyinComplete,
  markTone,
  pinyinClips,
  readSyllable,
  splitSyllable,
  spokenTones,
  syllableLabel,
} from "@/lib/domain/pinyin";
import { PINYIN_PRACTICE_LENGTH } from "@/lib/schemas/pinyin";
import { getUnit } from "@/lib/units";
import type { SituationUnit } from "@/lib/schemas/unit";
import { PINYIN_COURSES, findVisiblePinyinGroup, visiblePinyinCourse } from ".";
import { ZH_LEXICON } from "./zh-lexicon";

const zh = PINYIN_COURSES.zh!;

describe("tone marks", () => {
  it("puts the mark on a/e, then the o of ou, else the last vowel", () => {
    expect(syllableLabel("zhong1")).toBe("zhōng");
    expect(syllableLabel("hao3")).toBe("hǎo");
    expect(syllableLabel("gou3")).toBe("gǒu");
    expect(syllableLabel("liu4")).toBe("liù");
    expect(syllableLabel("gui4")).toBe("guì");
    expect(syllableLabel("xie4")).toBe("xiè");
    expect(syllableLabel("lv4")).toBe("lǜ");
    expect(syllableLabel("ma5")).toBe("ma");
    expect(markTone("er", 4)).toBe("èr");
  });

  it("reads a written syllable back", () => {
    expect(readSyllable("hǎo")).toEqual({ base: "hao", tone: 3 });
    expect(readSyllable("ma")).toEqual({ base: "ma", tone: 5 });
    expect(readSyllable("Zhōng")).toEqual({ base: "Zhong", tone: 1 });
    expect(splitSyllable("nv3")).toEqual({ base: "nü", tone: 3 });
  });
});

describe("tone changes", () => {
  it("applies 3+3, 不 and 一", () => {
    expect(spokenTones("你好", [3, 3])).toEqual([2, 3]);
    expect(spokenTones("不是", [4, 4])).toEqual([2, 4]);
    expect(spokenTones("不好", [4, 3])).toEqual([4, 3]);
    expect(spokenTones("一个", [1, 4])).toEqual([2, 4]);
    expect(spokenTones("一天", [1, 1])).toEqual([4, 1]);
    expect(spokenTones("一杯", [1, 1])).toEqual([4, 1]);
  });

  it("matches the tone heard in every word of the course that has a change", () => {
    for (const word of zh.words.filter((w) => w.sandhi)) {
      const citation = word.pinyin.split(" ").map((s, i) => {
        const tone = readSyllable(s).tone;
        // 不 and 一 are written with their changed tone: rebuild their citation tone.
        const char = [...word.hanzi][i];
        return char === "不" ? 4 : char === "一" ? 1 : tone;
      });
      expect(spokenTones(word.hanzi, citation)[word.sandhi!.index], word.id).toBe(word.sandhi!.tone);
    }
  });
});

describe("the Mandarin pinyin course", () => {
  it("is a draft hidden in production, shown elsewhere", () => {
    expect(zh.reviewedOn).toBeNull();
    expect(visiblePinyinCourse("zh", "hide")).toBeUndefined();
    expect(visiblePinyinCourse("zh", "show")).toBe(zh);
    expect(findVisiblePinyinGroup("zh-alphabet-5", "show")?.group.title).toMatch(/zh, ch, sh/);
  });

  it("uses group ids that no alphabet uses (they share alphabet_cards)", () => {
    for (const group of zh.groups) expect(alphabetGroup(group.id)).toBeUndefined();
    expect(new Set(zh.groups.map((g) => g.id)).size).toBe(zh.groups.length);
  });

  it("refers only to syllables and words it defines", () => {
    const syllables = new Set(zh.syllables.map((s) => s.id));
    const words = new Set(zh.words.map((w) => w.id));
    expect(syllables.size).toBe(zh.syllables.length);
    expect(words.size).toBe(zh.words.length);
    for (const group of zh.groups) {
      for (const id of [...group.tones, ...group.contrasts.flat(), ...group.notes.flatMap((n) => n.examples)]) expect(syllables, `${group.id} ${id}`).toContain(id);
      for (const id of group.words) expect(words, `${group.id} ${id}`).toContain(id);
      for (const set of group.contrasts) expect(new Set(set.map((id) => splitSyllable(id).tone)).size, `${group.id} ${set}`).toBe(1);
    }
    for (const word of zh.words) expect([...word.hanzi].length, word.id).toBe(word.pinyin.split(" ").length);
  });

  it("has a recording for every clip", () => {
    const missing = pinyinClips(zh).filter((c) => !existsSync(join(process.cwd(), "public/pinyin-audio/zh", `${c.clip}.mp3`)));
    expect(missing.map((c) => c.clip)).toEqual([]);
  });

  it("builds runs of a fixed length, the same for the same seed, with valid answers", () => {
    for (const group of zh.groups) {
      const run = buildPinyinExercises(zh, group.id, "seed");
      expect(run, group.id).toHaveLength(PINYIN_PRACTICE_LENGTH);
      expect(buildPinyinExercises(zh, group.id, "seed")).toEqual(run);
      for (const q of run) {
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.answer).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("asks about the tone heard, not the one written, in a tone change", () => {
    const run = buildPinyinExercises(zh, "zh-alphabet-7", "x");
    const nihao = run.find((q) => q.type === "hear-sandhi" && q.hanzi === "你好");
    if (nihao?.type === "hear-sandhi") {
      expect(nihao.options[nihao.answer]).toBe("ní");
      expect(nihao.written).toBe("＿ hǎo");
    }
  });

  it("builds a check of two questions per group and knows when every group has a card", () => {
    expect(buildPinyinCheck(zh, "check:2026-12-08")).toHaveLength(zh.groups.length * 2);
    expect(isPinyinComplete(zh, zh.groups.map((g) => ({ groupId: g.id })))).toBe(true);
    expect(isPinyinComplete(zh, [])).toBe(false);
  });
});

describe("pinyin of Chinese text", () => {
  it("cuts at the longest word and writes sentences", () => {
    expect(pinyinOf("你好！我叫王丽。你叫什么名字？", ZH_LEXICON)).toBe("Nǐ hǎo! Wǒ jiào Wáng Lì. Nǐ jiào shénme míngzi?");
    expect(pinyinOf("我不是学生，我是老师。", ZH_LEXICON)).toBe("Wǒ bú shì xuésheng, wǒ shì lǎoshī.");
    expect(pinyinOf("我要一杯咖啡。", ZH_LEXICON)).toBe("Wǒ yào yì bēi kāfēi.");
    expect(pinyinOf("龙", ZH_LEXICON)).toBeNull();
  });

  it("covers every character of the Chinese units", () => {
    for (const id of ["zh-a1-01-saluer", "zh-a1-02-cafe"]) {
      const unit = getUnit(id) as SituationUnit | undefined;
      if (!unit) continue;
      expect(unknownCharacters(unitDisplayedTexts(unit).join(""), ZH_LEXICON), id).toEqual([]);
    }
  });

  it("matches the written transliteration of every line", () => {
    for (const id of ["zh-a1-01-saluer", "zh-a1-02-cafe"]) {
      const unit = getUnit(id) as SituationUnit | undefined;
      if (!unit) continue;
      for (const line of [...unit.dialogue.lines, ...unit.conversation.turns]) {
        expect(pinyinOf(line.text, ZH_LEXICON)?.replace(/\s+/g, "").toLowerCase(), `${id} ${line.id}`).toBe(line.transliteration?.replace(/\s+/g, "").toLowerCase());
      }
    }
  });
});
