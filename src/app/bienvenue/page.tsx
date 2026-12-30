import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingWizard, type OnboardingStart } from "@/components/onboarding/onboarding-wizard";
import { alphabetLanguages } from "@/lib/alphabets";
import { readAlphabetDraftPolicy, visibleAlphabet } from "@/lib/alphabets/policy";
import { getRepository } from "@/lib/data/repository";
import { unitNumber, unitsFor } from "@/lib/units";

export const metadata: Metadata = { title: "Bienvenue" };

/** First run: a new account has no language yet, the user chooses theirs here. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  const repo = await getRepository();
  if (await repo.getPreferences()) redirect("/");
  const languages = await repo.listAvailableLanguages();

  // Where a beginner starts in each language: its alphabet (a new account has learned none), else its first unit.
  const policy = readAlphabetDraftPolicy();
  const starts: Record<string, OnboardingStart> = {};
  for (const language of languages) {
    const alphabet = alphabetLanguages().includes(language) ? visibleAlphabet(language, policy) : undefined;
    const unit = unitsFor(language)[0];
    starts[language] = {
      script: alphabet?.script,
      unit: unit ? { id: unit.id, number: unitNumber(unit) } : undefined,
      preview: unitsFor(language).slice(0, 3).map((entry) => entry.title.fr),
    };
  }

  const { langue } = await searchParams;
  const chosen = languages.find((language) => language === langue);
  return <OnboardingWizard languages={languages} starts={starts} persist={!repo.isDemo} initialLanguage={chosen} />;
}
