import { ruCourse as shared } from "@dailylingua/content";
import type { GrammarCourse } from "@/lib/schemas/grammar";

// The course is shared with `apps/web`: see `packages/content/src/grammar/courses`.
export const ruCourse: GrammarCourse = { ...shared, language: "ru" };
