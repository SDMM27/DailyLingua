import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PassionShelf } from "@/components/passions/passion-shelf";
import { DemoNotice, PageHeader } from "@/components/ui/primitives";
import { getRepository, requirePreferences } from "@/lib/data/repository";

export const metadata: Metadata = { title: "Mes passions" };

export default async function PassionsPage() {
  await connection();
  await requirePreferences();
  const repository = await getRepository();
  if (!repository.canCreateLessons) notFound();
  const passions = await repository.listPassions();
  return (
    <>
      <PageHeader eyebrow="Mes passions" title="Ton étagère">
        Qu’est-ce que tu pourrais regarder pendant des heures ? Toi seul remplis cette étagère : touche un livre pour le préciser ou
        le retirer.
      </PageHeader>
      {repository.isDemo && <DemoNotice>Mode démonstration : une étagère d’exemple, rien n’est enregistré.</DemoNotice>}
      <PassionShelf initial={passions} canEdit={!repository.isDemo} />
    </>
  );
}
