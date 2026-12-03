import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { UnitPlayer } from "@/components/unit/unit-player";
import { getRepository, requirePreferences } from "@/lib/data/repository";
import { getUnit, unitNumber } from "@/lib/units";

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
  return <UnitPlayer unit={unit} number={unitNumber(unit)} progress={progress} persist={!repo.isDemo} />;
}
