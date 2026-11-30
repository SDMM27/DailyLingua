import { cache } from "react";
import { getProgressLanguages } from "@/lib/progress-languages";
import { getSessionSkillEstimates, getSessionUser } from "@/lib/session";
import { hasPath } from "./path";
import { visibleUnitsFor } from "./visibility";

/**
 * The language whose path the signed-in learner may open (the active language, a beginner level, at least one visible
 * unit), or null. The tab bar and the Today card rely on it; read once per request.
 */
export const getPathLanguage = cache(async (): Promise<string | null> => {
  if (!(await getSessionUser())) return null;
  try {
    const { primary } = await getProgressLanguages();
    if (!primary) return null;
    const estimates = await getSessionSkillEstimates(primary);
    return hasPath(estimates, visibleUnitsFor(primary)) ? primary : null;
  } catch {
    // The tab is a convenience: without it the other tabs still work.
    return null;
  }
});
