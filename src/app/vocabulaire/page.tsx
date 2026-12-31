import type { Metadata } from "next";
import { connection } from "next/server";
import { VocabularyView } from "@/components/vocabulary/vocabulary-view";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";

export const metadata: Metadata = { title: "Mes mots" };

export default async function VocabularyPage({ searchParams }: { searchParams: Promise<{ langue?: string; vue?: string }> }) {
  await connection();
  const repo = await getRepository();
  const [{ langue, vue }, preferences, today, items, lists] = await Promise.all([
    searchParams,
    requirePreferences(),
    getToday(),
    repo.listVocabulary(),
    repo.listVocabularyLists(),
  ]);
  // A language no longer studied keeps its words within reach.
  const languages = [...new Set([...preferences.goals.map((g) => g.language), ...items.map((i) => i.language)])];

  return (
    <VocabularyView
      initialItems={items}
      initialLists={lists}
      languages={languages}
      language={languages.find((l) => l === langue) ?? languages[0]}
      initialScreen={vue}
      today={today}
      persist={!repo.isDemo}
      canTranslate={repo.canTranslateVocabulary}
      isGuest={repo.isGuest}
    />
  );
}
