import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PlacementTest } from "@/components/placement/placement-test";
import { alphabetLanguages } from "@/lib/alphabets";
import { readAlphabetDraftPolicy, visibleAlphabet } from "@/lib/alphabets/policy";
import { hasVisibleDossier, readAssessmentDraftPolicy } from "@/lib/assessment/policy";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { isAlphabetComplete } from "@/lib/domain/alphabet";
import { placementItems } from "@/lib/placement/banks";
import { unitNumber } from "@/lib/units";
import { nextPathUnit } from "@/lib/units/path";

export const metadata: Metadata = { title: "Test de niveau" };

export default async function PlacementPage({ params }: { params: Promise<{ langue: string }> }) {
  await connection();
  const { langue } = await params;
  const repo = await getRepository();
  const preferences = await requirePreferences();
  const goal = preferences.goals.find((g) => g.language === langue);
  if (!goal) notFound();

  // A learner who may not read the script yet is pointed to the alphabet (or its reading check).
  const alphabet = alphabetLanguages().includes(goal.language)
    ? visibleAlphabet(goal.language, readAlphabetDraftPolicy())
    : undefined;
  const cards = alphabet ? (await repo.listAlphabetCards()).filter((c) => c.language === goal.language) : [];
  const needsAlphabet = alphabet && !isAlphabetComplete(alphabet, cards);

  // The full assessment is proposed after the test when a dossier is published for the language (at any
  // level: the level is only known once the learner has chosen it). Not in the demo, nor for a guest.
  const assessmentAvailable =
    !repo.isDemo && (await repo.getGuestTrial()) === null && hasVisibleDossier(goal.language, readAssessmentDraftPolicy());

  // What comes after saving: another language still to test, else the first step at the saved level. The
  // beginner path is read as if the level were A1 (it only applies when the learner keeps A1).
  const [tests, unitProgress] = await Promise.all([
    repo.listPlacementTests(),
    repo.isDemo ? Promise.resolve([]) : repo.listUnitProgress(),
  ]);
  const nextLanguage = preferences.goals.find(
    (g) => g.language !== goal.language && !tests.some((t) => t.language === g.language),
  )?.language;
  const pathUnit = repo.isDemo ? null : nextPathUnit({ language: goal.language, level: "A1" }, unitProgress);

  // Only the questions of this language reach the browser, never the whole map of banks.
  return (
    <PlacementTest
      language={goal.language}
      items={placementItems(goal.language)}
      startLevel={goal.level}
      persist={!repo.isDemo}
      alphabet={needsAlphabet ? { script: alphabet.script } : undefined}
      assessmentAvailable={assessmentAvailable}
      beginnerUnit={
        pathUnit
          ? { id: pathUnit.unit.id, number: unitNumber(pathUnit.unit), title: pathUnit.unit.title.fr, started: pathUnit.started }
          : undefined
      }
      nextLanguage={nextLanguage}
    />
  );
}
