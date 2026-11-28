import { ruAlphabet as shared } from "@dailylingua/content";
import type { Alphabet } from "@/lib/schemas/alphabet";

// The alphabet is shared with `apps/web`: see `packages/content/src/alphabets`.
export const ruAlphabet: Alphabet = { ...shared, language: "ru" };
