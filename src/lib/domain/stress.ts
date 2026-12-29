/**
 * Word stress is written as a combining acute accent after the stressed vowel ("слóво"): plain
 * text, so it needs no schema or database change and shows wherever the word is shown.
 */
export const STRESS_MARK = "́";

/**
 * The text without its stress marks, to compare words whether or not the stress is written.
 * Only meant for languages whose letters have no precomposed acute form (Cyrillic): in Latin
 * scripts "é" is a letter, and a decomposed one would lose it.
 */
export function stripStress(text: string): string {
  return text.replaceAll(STRESS_MARK, "");
}

/** Vowel positions the dictionary accepts for a word (lowercase, without stress marks). */
export type StressPositions = ReadonlyMap<string, readonly number[]>;

/** Latin vowels a model sometimes writes for the Cyrillic ones ("вручáть" with a Latin "á"). */
const LATIN_STRESSED: Record<string, string> = {
  á: "а", é: "е", í: "і", ó: "о", ý: "у", Á: "А", É: "Е", Í: "І", Ó: "О", Ý: "У",
};
const VOWELS = new Set([..."аеёиоуыэюяєії"]);
const WORD = /[\p{Script=Cyrillic}\u0301áéíóýÁÉÍÓÝ'’ʼ]+(?:-[\p{Script=Cyrillic}\u0301áéíóýÁÉÍÓÝ'’ʼ]+)*/gu;

/** The text in NFC, its stressed Latin look-alikes turned into a Cyrillic letter and a stress mark. */
function toCyrillicStress(text: string): string {
  // A mark misplaced after г or к would become the Macedonian letters ѓ and ќ in NFC.
  const composed = text.normalize("NFC").replace(/[ѓќЃЌ]/g, (letter) => letter.normalize("NFD"));
  return composed.replace(WORD, (word) =>
    /\p{Script=Cyrillic}/u.test(word)
      ? word.replace(/[áéíóýÁÉÍÓÝ]/g, (letter) => LATIN_STRESSED[letter] + STRESS_MARK)
      : word,
  );
}

function stressKey(word: string): string {
  return stripStress(word).toLowerCase().replace(/[’ʼ]/g, "'");
}

/** The dictionary keys needed to check `text`: the words between spaces, hyphens and punctuation. */
export function stressKeys(text: string): string[] {
  return (toCyrillicStress(text).match(WORD) ?? []).flatMap((word) => word.split("-").map(stressKey));
}

/**
 * The text with the stress of the dictionary, whatever the model wrote. A word with a single
 * possible stress gets it; an unknown word, or one whose stress depends on its meaning or case
 * (за́мок / замо́к), loses its mark: no mark is better than a wrong one. No mark on one-syllable
 * words nor on "ё". In a hyphenated word only the parts already marked are checked, since
 * particles are unstressed (что́-либо).
 */
export function correctStress(text: string, positions: StressPositions): string {
  return toCyrillicStress(text).replace(WORD, (word) => {
    const parts = word.split("-");
    return parts
      .map((part) => {
        const plain = stripStress(part);
        if (parts.length > 1 && plain === part) return part;
        if ([...plain.toLowerCase()].filter((char) => VOWELS.has(char)).length < 2) return plain;
        const known = positions.get(stressKey(part));
        if (known?.length !== 1) return plain;
        const [at] = known;
        if (plain[at].toLowerCase() === "ё") return plain;
        return plain.slice(0, at + 1) + STRESS_MARK + plain.slice(at + 1);
      })
      .join("-");
  });
}
