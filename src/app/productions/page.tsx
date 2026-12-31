import type { Metadata } from "next";
import { connection } from "next/server";
import { ProductionsView } from "@/components/productions/productions-view";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { suggestGrammarPoints, type GrammarSuggestion } from "@/lib/domain/grammar-suggestions";
import { readGrammarDraftPolicy, visibleGrammarPoints } from "@/lib/grammar/policy";
import type { Language } from "@/lib/schemas/common";

export const metadata: Metadata = { title: "Mes textes" };

export default async function ProductionsPage({ searchParams }: { searchParams: Promise<{ langue?: string; vue?: string }> }) {
  await connection(); // depends on today's date
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const today = await getToday();
  const [{ langue, vue }, entries, cards, grammarCards] = await Promise.all([
    searchParams,
    repo.listProductions(),
    repo.listCorrectionCards(),
    repo.listGrammarCards(),
  ]);
  // A language no longer studied keeps its texts within reach.
  const languages = [...new Set([...preferences.goals.map((g) => g.language), ...entries.map((e) => e.language), ...cards.map((c) => c.language)])];
  const language = languages.find((l) => l === langue) ?? languages[0];

  // Grammar points to work on, for each language of the user that has a visible course.
  const policy = readGrammarDraftPolicy();
  const grammarSuggestions: Partial<Record<Language, GrammarSuggestion[]>> = {};
  for (const { language: studied, level } of preferences.goals) {
    const points = visibleGrammarPoints(studied, policy);
    if (points.length === 0) continue;
    grammarSuggestions[studied] = suggestGrammarPoints({
      language: studied,
      entries,
      points,
      cards: grammarCards.filter((c) => c.language === studied),
      level,
      today,
    });
  }

  return (
    <ProductionsView
      entries={entries}
      cards={cards}
      languages={languages}
      language={language}
      initialScreen={vue}
      today={today}
      grammarSuggestions={grammarSuggestions}
      persist={!repo.isDemo}
    />
  );
}
