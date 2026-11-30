import { cache } from "react";
import { getSessionEnrollments } from "@/lib/session";

export const getProgressLanguages = cache(async () => {
  const enrollments = await getSessionEnrollments();
  return { primary: enrollments[0]?.language, pilots: enrollments.map(({ language }) => language).filter((language) => language === "ru" || language === "it") };
});
