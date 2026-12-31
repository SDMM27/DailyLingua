/** Another language with a quest left today, offered at the end of this one. */
export interface NextQuest {
  label: string;
  href: `/${string}`;
}

export function nextQuestLabel(languageName: string, minutes: number): string {
  return `Envie de continuer ? Ta quête en ${languageName.toLowerCase()} · ${minutes} min`;
}
