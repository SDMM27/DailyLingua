import { z } from "zod";
import { dateKeySchema, languageSchema } from "./common";
import { topicSchema } from "./preferences";

/** The subject the learner chose for one week of one language; a null topic is « Surprends-moi ». */
export const weekTopicSchema = z.object({
  /** Its Monday. */
  weekStart: dateKeySchema,
  language: languageSchema,
  topic: topicSchema.nullable(),
});
export type WeekTopic = z.infer<typeof weekTopicSchema>;

/** Input of the server action: the week is never sent, the database works it out. */
export const setWeekTopicInputSchema = weekTopicSchema.omit({ weekStart: true });
export type SetWeekTopicInput = z.infer<typeof setWeekTopicInputSchema>;
