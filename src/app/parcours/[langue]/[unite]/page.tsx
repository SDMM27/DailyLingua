import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { UnitPlayer } from "@/components/unit/unit-player";
import { ALPHABETS } from "@/lib/alphabets";
import { pronounce } from "@/lib/domain/alphabet";
import { episodeFor } from "@/lib/episodes";
import { pinyinShownByDefault, unitPinyin } from "@/lib/domain/hanzi";
import { computeStreak } from "@/lib/domain/stats";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { PINYIN_LEXICONS } from "@/lib/pinyin";
import { getUnit, unitNumber, unitsFor } from "@/lib/units";

type Params = Promise<{ langue: string; unite: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const unit = getUnit((await params).unite);
  return { title: unit?.title.fr ?? "Parcours" };
}

/** A unit of the beginner path. Only the unit played reaches the browser. */
export default async function UnitPage({ params }: { params: Params }) {
  await connection(); // the progress belongs to the visitor
  const { langue, unite } = await params;
  const unit = getUnit(unite);
  if (!unit || unit.status !== "published" || unit.language !== langue) notFound();
  const preferences = await requirePreferences();
  if (!preferences.goals.some((goal) => goal.language === unit.language)) notFound();
  const repo = await getRepository();
  const progress = (await repo.listUnitProgress()).find((entry) => entry.unitId === unit.id) ?? null;
  // A bilan names, for each of its questions, the unit it comes from: the fail screen lists those to review.
  const sources =
    unit.kind === "assessment"
      ? unitsFor(unit.language)
          .filter((entry) => Object.values(unit.drawnFrom).includes(entry.id))
          .map((entry) => ({ id: entry.id, number: unitNumber(entry), title: entry.title.fr }))
      : [];
  // How the dialogue and key phrases sound, for a script the learner may not read yet (« Priviét »).
  const alphabet = ALPHABETS[unit.language];
  const pronunciation: Record<string, string> = {};
  if (alphabet && unit.kind === "situation") {
    for (const { text } of [...unit.dialogue.lines, ...unit.keyPhrases]) {
      const reading = pronounce(alphabet, text);
      if (reading) pronunciation[text] = reading;
    }
  }
  // A language written with characters: the pinyin of its texts, shown or hidden by the unit's place in the path.
  const lexicon = PINYIN_LEXICONS[unit.language];
  const pinyin = lexicon && unit.kind === "situation" ? { shownByDefault: pinyinShownByDefault(unitNumber(unit)) } : undefined;
  if (lexicon && unit.kind === "situation") Object.assign(pronunciation, unitPinyin(unit, lexicon));
  // The streak shown at the end of a lesson: finishing one makes today a study day.
  const streak =
    repo.isDemo || !preferences.showStreak
      ? null
      : await Promise.all([repo.getStudyDates(), getToday()]).then(([dates, today]) =>
          computeStreak([...new Set([...dates, today])], today, new Set(preferences.goals.flatMap((g) => g.days))),
        );
  return (
    <UnitPlayer
      unit={unit}
      episode={episodeFor(unit.id)}
      number={unitNumber(unit)}
      progress={progress}
      persist={!repo.isDemo}
      sources={sources}
      pronunciation={pronunciation}
      pinyin={pinyin}
      streak={streak}
    />
  );
}
