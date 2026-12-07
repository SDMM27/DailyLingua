import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlphabetGroupView } from "@/components/alphabet/alphabet-group-view";
import { findVisibleAlphabetGroup, readAlphabetDraftPolicy } from "@/lib/alphabets/policy";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { buildAlphabetExercises } from "@/lib/domain/alphabet";
import { unitNumber } from "@/lib/units";
import { nextPathUnit } from "@/lib/units/path";

type Params = Promise<{ langue: string; groupe: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { langue, groupe } = await params;
  const found = findVisibleAlphabetGroup(groupe, readAlphabetDraftPolicy());
  return { title: found && found.language === langue ? found.group.title : "Alphabet" };
}

export default async function AlphabetGroupPage({ params }: { params: Params }) {
  await connection(); // depends on today's date
  const { langue, groupe } = await params;
  const found = findVisibleAlphabetGroup(groupe, readAlphabetDraftPolicy());
  if (!found || found.language !== langue) notFound();

  const repo = await getRepository();
  const [today, cards] = await Promise.all([getToday(), repo.listAlphabetCards()]);
  const { alphabet, group } = found;

  // Where to go once the group is passed: the next group not learned yet, else (the alphabet is then
  // complete) the beginner path for an A1 learner, else the home page.
  const position = alphabet.groups.findIndex((g) => g.id === group.id);
  const nextGroup = [...alphabet.groups.slice(position + 1), ...alphabet.groups.slice(0, position)].find(
    (g) => !cards.some((c) => c.groupId === g.id),
  );
  let next: { href: string; label: string } = { href: "/", label: "Retour à l’accueil" };
  if (nextGroup) {
    next = { href: `/alphabet/${found.language}/${nextGroup.id}`, label: `Groupe suivant : ${nextGroup.title.toLowerCase()}` };
  } else if (!repo.isDemo) {
    const goal = (await requirePreferences()).goals.find((g) => g.language === found.language);
    const unit = goal ? nextPathUnit(goal, await repo.listUnitProgress()) : null;
    if (unit) {
      next = { href: `/parcours/${found.language}/${unit.unit.id}`, label: `${unit.started ? "Continuer" : "Commencer"} l’unité ${unitNumber(unit.unit)}` };
    }
  }

  // Only this group reaches the browser, never the whole alphabet. The seed fixes the run for the day.
  return (
    <AlphabetGroupView
      group={group}
      letters={group.letters.flatMap((c) => alphabet.letters.filter((l) => l.lower === c))}
      exercises={buildAlphabetExercises(alphabet, group.id, `${group.id}:${today}`)}
      language={found.language}
      card={cards.find((c) => c.groupId === group.id)}
      today={today}
      persist={!repo.isDemo}
      draft={alphabet.reviewedOn === null}
      position={{ number: position + 1, count: alphabet.groups.length }}
      next={next}
    />
  );
}
