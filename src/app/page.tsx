import type { Metadata } from "next";
import { Suspense, type ComponentProps } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AssessmentInviteCard } from "@/components/assessment/assessment-invite-card";
import { GuestTrialBanner } from "@/components/auth/guest-trial-banner";
import { BookIcon, CardsIcon, PenIcon, PlayIcon, SlidersIcon } from "@/components/icons";
import { InstallBanner } from "@/components/install/install-banner";
import { canHaveOwnLesson, loadDayQuests, nextQuestAfter, nextSubjectHref, questHref, type DayQuest } from "@/components/path/day-quests";
import { rowHref } from "@/components/path/path-rows";
import { Road } from "@/components/path/road";
import { RoadHeading, RoadStops, WeekGate, actSign, type Stop } from "@/components/path/road-stops";
import { ReminderBanner } from "@/components/reminders/reminder-banner";
import { accentVars } from "@/components/ui/language-style";
import { DemoNotice } from "@/components/ui/primitives";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { LanguageSwitch } from "@/components/voyage/language-switch";
import { QuietRow } from "@/components/voyage/quiet-row";
import { StreetScene, type Place } from "@/components/voyage/street-scene";
import { alphabetLanguages } from "@/lib/alphabets";
import { readAlphabetDraftPolicy, visibleAlphabet } from "@/lib/alphabets/policy";
import { readAssessmentDraftPolicy, visibleDossiers } from "@/lib/assessment/policy";
import { getRepository, getToday, requirePreferences, type DailyLinguaRepository } from "@/lib/data/repository";
import { ALPHABET_SCRIPT_NAMES, isAlphabetComplete } from "@/lib/domain/alphabet";
import { assessmentInvite } from "@/lib/domain/assessment";
import { appendPicks } from "@/lib/domain/content-pick";
import { addDays, isoWeekday, toDateKey } from "@/lib/domain/dates";
import { CONTENT_TYPE_LABELS, WEEKDAY_NAMES, topicLabel } from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import { dueItems } from "@/lib/domain/spaced-repetition";
import { topicOfTheWeek } from "@/lib/domain/topic-mix";
import { describeAct, weekRoad, type RoadStop } from "@/lib/domain/week-plan";
import { grammarLanguages } from "@/lib/grammar/courses";
import { readGrammarDraftPolicy, visibleGrammarPoints } from "@/lib/grammar/policy";
import { getPushConfig } from "@/lib/push/server";
import type { DateKey, Language } from "@/lib/schemas/common";
import { streetStops } from "@/lib/units/street";

export const metadata: Metadata = { title: { absolute: "Daily Lingua" } };

type Href = ComponentProps<typeof Link>["href"];

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;
const capital = (text: string) => text.charAt(0).toLocaleUpperCase("fr") + text.slice(1);
const weekday = (date: DateKey) => WEEKDAY_NAMES[isoWeekday(date) - 1];

/**
 * The home of the app: the street of one language. Today's place fills the first screen with the one thing to do;
 * the days done are above, the coming ones below. A beginner walks from unit to unit, the others through the week.
 */
export default async function PathPage({ searchParams }: { searchParams: Promise<{ langue?: string; avance?: string }> }) {
  await connection(); // depends on today's date
  const { langue, avance } = await searchParams;
  const repo = await getRepository();
  const [preferences, today] = await Promise.all([requirePreferences(), getToday()]);
  const [quests, unitProgress, guestTrial] = await Promise.all([
    loadDayQuests(repo, preferences, today),
    repo.listUnitProgress(),
    repo.getGuestTrial(),
  ]);
  const quest =
    quests.find((q) => q.goal.language === langue) ??
    quests.find((q) => q.worked && !q.done && !q.leftOut) ??
    quests.find((q) => q.worked && !q.done) ??
    quests[0];
  const { goal, row, done } = quest;
  const { language } = goal;
  const units = streetStops(goal, unitProgress);
  const describe = (act: RoadStop["act"]) =>
    describeAct(act, goal.level, { ownLesson: canHaveOwnLesson(repo, goal), contentTypes: goal.contentTypes });

  let past: Stop[];
  let here: Stop | null;
  let ahead: Stop[];
  let chip: string;
  if (row) {
    const stops = units.map(
      ({ unit, number, state }): Stop => ({
        key: unit.id,
        index: number - 1,
        sign: `UNITÉ ${number}`,
        // The script comes before the first unit, which is written in it.
        state: state === "now" && row.kind !== "unit" ? "later" : state,
        when: `Unité ${number}`,
        title: unit.title.fr,
        href: `/parcours/${language}/${unit.id}`,
      }),
    );
    const at = row.kind === "unit" ? stops.findIndex((s) => s.key === row.unitId) : -1;
    past = stops.slice(0, Math.max(at, 0));
    here = at < 0 ? { key: "script", index: 5, sign: "ÉCOLE", state: "now", when: "Pour commencer", title: row.kind === "unit" ? row.title : row.label } : stops[at];
    ahead = stops.slice(at + 1);
    const doneUnits = units.filter((s) => s.state === "done").length;
    chip = `${languageInfo(language).street ?? "Ton chemin"} · ${plural(doneUnits, "unité")} sur ${units.length}`;
  } else {
    const road = weekRoad(goal.days, quest.studied, today, done);
    const all = [...road.past, ...(road.here ? [road.here] : []), ...road.ahead];
    const stop = (s: RoadStop): Stop => ({
      key: s.date,
      index: all.indexOf(s),
      sign: actSign(s.act, goal.contentTypes),
      state: s.state,
      when: capital(weekday(s.date)),
      ...describe(s.act),
    });
    past = road.past.map(stop);
    here = road.here && stop(road.here);
    ahead = road.ahead.map(stop);
    // Not chosen yet: today's place asks for it.
    const topic = quest.subject.canChange && quest.subject.chosen === undefined ? undefined : quest.subject.topic;
    chip = [here ? `Étape ${past.length + 1} sur ${all.length}` : "Semaine terminée", topic && topicLabel(topic)].filter(Boolean).join(" · ");
  }
  const { subject } = quest;
  const lastTopic = subject.last && topicLabel(subject.last);
  const turn = row ? undefined : topicOfTheWeek(goal.topics, addDays(today, 7));
  const nextTopic = subject.canChange ? "À toi de choisir" : turn && topicLabel(turn);
  const resting: Place = { index: past.length, sign: "À BIENTÔT", state: "later" };

  return (
    <div className="voyage" style={accentVars(language)}>
      <Road
        key={`${language}-${past.length}`}
        header={
          quests.length > 1 && (
            <div className="mx-auto w-full max-w-md shrink-0 px-4 pt-2 pb-2 md:max-w-xl">
              <LanguageSwitch page="/" languages={quests.map((q) => q.goal.language)} active={language} />
            </div>
          )
        }
        past={
          <div className="pt-4">
            {lastTopic && <WeekGate side="past" label="La semaine dernière" topic={lastTopic} />}
            {past.length > 0 && (
              <>
                <RoadHeading>{row ? "Le chemin parcouru" : "Tes pas cette semaine"}</RoadHeading>
                <RoadStops stops={past} />
              </>
            )}
          </div>
        }
        today={
          <section aria-label="Aujourd’hui" className="flex min-h-0 flex-1 flex-col">
            <div className="relative mx-auto min-h-25 w-full max-w-xl flex-1 overflow-hidden sm:rounded-3xl">
              <StreetScene before={past.at(-1)} here={here ?? resting} after={ahead[0] ?? (here ? resting : undefined)} walk={avance === "1" && done} />
              {subject.canChange && subject.chosen !== undefined ? (
                <Link href={`/sujet?langue=${language}`} aria-label={`${chip}. Changer de sujet`} className="absolute top-1.5 left-1.5 flex min-h-11 max-w-[calc(100%-0.75rem)] items-center p-1.5 text-[13px] font-bold">
                  <span className="rounded-xl bg-paper px-3 py-1.5">
                    {chip} · <span className="underline underline-offset-4">Changer</span>
                  </span>
                </Link>
              ) : (
                <p className="absolute top-3 left-3 rounded-xl bg-paper px-3 py-1.5 text-[13px] font-bold">{chip}</p>
              )}
            </div>
            <div className="mx-auto w-full max-w-md shrink-0 px-5 pt-4 pb-8 text-center [@media(max-height:620px)]:pt-2.5 [@media(max-height:620px)]:pb-4">
              <Today quest={quest} quests={quests} repo={repo} here={here} actTitle={describe(quest.act).title} trialOver={guestTrial !== null && !guestTrial.canStartToday} />
            </div>
          </section>
        }
        ahead={
          <div className="pb-10">
            <Suspense>
              <Reviews quest={quest} repo={repo} today={today} />
            </Suspense>
            {ahead.length > 0 && (
              <>
                <RoadHeading>Devant toi</RoadHeading>
                <RoadStops stops={ahead} />
              </>
            )}
            {nextTopic && <WeekGate side="next" label="La semaine prochaine" topic={nextTopic} />}
            <div className="mx-auto max-w-md space-y-4 px-5 pt-6">
              <Around quest={quest} units={row ? [] : units} />
              {guestTrial && <GuestTrialBanner trial={guestTrial} startedToday={quests.some((q) => q.started)} />}
              <Suspense>
                <Notices repo={repo} today={today} isGuest={guestTrial !== null} />
              </Suspense>
            </div>
          </div>
        }
      />
    </div>
  );
}

/** The words and the one button of today's place. */
async function Today({
  quest,
  quests,
  repo,
  here,
  actTitle,
  trialOver,
}: {
  quest: DayQuest;
  quests: readonly DayQuest[];
  repo: DailyLinguaRepository;
  here: Stop | null;
  actTitle: string;
  trialOver: boolean;
}) {
  const { goal, row, session, ownAct } = quest;
  const { language } = goal;
  const other = nextQuestAfter(quests, language);
  const elsewhere = other && { href: other.href, label: other.label.replace("Envie de continuer ? Ta quête", "Faire la quête") };

  if (row) {
    const unit = row.kind === "unit";
    return (
      <Act
        eyebrow={unit ? (row.bilan ? "Bilan" : `Unité ${row.order}`) : "Pour commencer"}
        title={unit ? row.title : row.label}
        text={unit ? (row.bilan ? "Dix questions pour confirmer ton niveau A1." : "De courtes leçons, tu t’arrêtes quand tu veux.") : "Les dialogues sont écrits avec ces signes."}
        href={rowHref(row) as Href}
        action={unit && row.started ? "Continuer la quête" : "Faire la quête du jour"}
      />
    );
  }
  if (!quest.worked) {
    return (
      <Act
        eyebrow="Jour de repos"
        title="Rien de prévu, profite."
        text={here ? `Prochaine étape ${here.when.toLowerCase()} : ${here.title.toLowerCase()}.` : "Un nouveau sujet t’attend lundi."}
        second={elsewhere ?? { href: `/lire?langue=${language}`, label: "Explorer quand même" }}
      />
    );
  }
  if (quest.done) {
    return (
      <Act
        eyebrow="Quête faite"
        title={here ? `Prochaine étape : ${here.title.toLowerCase()}` : "Ta semaine est faite !"}
        text={here ? `Elle s’ouvre ${here.when.toLowerCase()}. À bientôt !` : "Un nouveau sujet t’attend lundi."}
        second={elsewhere}
        link={session && quest.started ? { href: questHref(language), label: "Revoir ma quête" } : undefined}
      />
    );
  }
  const eyebrow = `Aujourd’hui : ${actTitle.toLowerCase()}`;
  const another = quest.leftOut ? undefined : ({ href: questHref(language), label: "Choisir autre chose" } as const);
  if (ownAct?.kind === "lesson") {
    return ownAct.open ? (
      <Act eyebrow={eyebrow} title={ownAct.open.title ?? ownAct.open.subject} text="Ta leçon t’attend, sur le sujet que tu as choisi." href={`/lecon/${ownAct.open.id}`} action="Continuer la quête" link={another} />
    ) : (
      <Act eyebrow={eyebrow} title="Une leçon sur un sujet que tu aimes" text="Choisis le sujet : tu reçois une histoire vraie à ton niveau." href="/lecon" action="Faire la quête du jour" link={another} />
    );
  }
  if (ownAct?.kind === "recall") {
    return (
      <Act eyebrow={eyebrow} title={`${plural(quest.dueWords.length, "mot")} à retrouver`} text="Avant de passer à un nouveau sujet." href="/vocabulaire" action="Faire la quête du jour" link={another} />
    );
  }
  if (session) {
    const { content } = session;
    return (
      <Act
        eyebrow={eyebrow}
        title={content.title}
        titleLang={language}
        text={`${CONTENT_TYPE_LABELS[content.type]} · ${content.source.name} · ${content.difficulty}`}
        href={questHref(language)}
        action={quest.started ? "Continuer la quête" : `Faire la quête du jour · ${quest.minutes} min`}
      />
    );
  }
  if (quest.leftOut) return <NoContent eyebrow={eyebrow} language={language} />;
  if (trialOver) {
    return (
      <Act eyebrow="Ton essai est terminé" title="Garde ton chemin" text="Crée ton compte : tout ce que tu as fait est conservé." href="/creer-mon-compte" action="Créer mon compte" />
    );
  }
  // Before the first quest of the week, the learner says what it will be about.
  if (quest.subject.canChange && quest.subject.chosen === undefined) {
    return (
      <Act
        eyebrow="Nouveau sujet"
        title="De quoi as‑tu envie cette semaine ?"
        text="Choisis un thème : tes quêtes partiront de là."
        href={(nextSubjectHref(quests, language) ?? questHref(language)) as Href}
        action="Choisir mon sujet"
      />
    );
  }
  if (repo.isDemo) return <Act eyebrow={eyebrow} title="Ta quête n’est pas encore prête" text="Reviens dans un instant." />;
  return (
    // Reading the contents to choose from takes several queries: the street does not wait for it.
    <Suspense fallback={<Act eyebrow={eyebrow} title="…" text="On cherche ce qui te plaira." href={questHref(language)} action="Faire la quête du jour" />}>
      <Proposed quest={quest} repo={repo} eyebrow={eyebrow} />
    </Suspense>
  );
}

/** The content the quest will be written on, before it is. */
async function Proposed({ quest, repo, eyebrow }: { quest: DayQuest; repo: DailyLinguaRepository; eyebrow: string }) {
  const { language } = quest.goal;
  const proposals = await repo.listContentChoices().catch((error: unknown) => {
    console.warn("path: no content choices:", error);
    return null;
  });
  // They cannot be read: the quest page prepares without asking.
  if (!proposals) return <Act eyebrow={eyebrow} title="Ta quête t’attend" text="Un contenu récent, à ton niveau." href={questHref(language)} action="Faire la quête du jour" />;
  const mine = proposals.find((p) => p.language === language);
  if (!mine) return <NoContent eyebrow={eyebrow} language={language} />;
  const asks = (p: (typeof proposals)[number]) => p.act === "free" && p.options.length > 1;
  if (asks(mine)) {
    return <Act eyebrow={eyebrow} title="C’est toi qui choisis" text="Prends ce qui te fait envie." href={questHref(language)} action="Faire la quête du jour" />;
  }
  const [content] = mine.options;
  // The quests of the day are written together: at once when no language has more than one content to choose from.
  const params = new URLSearchParams({ langue: language });
  if (!proposals.some((p) => p.options.length > 1)) {
    params.set("direct", "1");
    appendPicks(params, proposals.map((p) => p.options[0].id));
  }
  return (
    <Act
      eyebrow={eyebrow}
      title={content.title}
      titleLang={language}
      text={`${CONTENT_TYPE_LABELS[content.type]} · ${content.sourceName} · ${content.difficulty}`}
      href={`/mission?${params}` as Href}
      action={`Faire la quête du jour · ${quest.minutes} min`}
    />
  );
}

function NoContent({ eyebrow, language }: { eyebrow: string; language: Language }) {
  return (
    <Act
      eyebrow={eyebrow}
      title="Pas encore de contenu à ton niveau"
      text="Les nouveautés arrivent chaque jour."
      second={{ href: `/lire?langue=${language}`, label: "Explorer en attendant" }}
    />
  );
}

/** `second`: an outlined button, where there is no main one. */
function Act({
  eyebrow,
  title,
  titleLang,
  text,
  href,
  action,
  second,
  link,
}: {
  eyebrow: string;
  title: string;
  titleLang?: string;
  text: string;
  href?: Href;
  action?: string;
  second?: { href: string; label: string };
  link?: { href: string; label: string };
}) {
  return (
    <>
      <p className="text-[13px] font-bold text-[color-mix(in_srgb,var(--accent)_80%,var(--ink))]">{eyebrow}</p>
      <h1 lang={titleLang} dir="auto" className="mt-0.5 line-clamp-2 font-serif text-[1.45rem] leading-tight font-semibold text-balance [@media(max-height:620px)]:text-[1.2rem]">
        {title}
      </h1>
      <p className="mt-1 text-sm text-ink-soft">{text}</p>
      {href && (
        <Link href={href} className={`mt-3.5 ${ACCENT_BUTTON} [@media(max-height:620px)]:mt-2.5 [@media(max-height:620px)]:min-h-12 max-[359px]:px-2 max-[359px]:text-[15px]`}>
          <PlayIcon width={20} height={20} className="shrink-0 max-[359px]:hidden" />
          {action}
        </Link>
      )}
      {second && (
        <Link href={second.href as Href} className="mt-3.5 flex min-h-14 items-center justify-center rounded-2xl border-2 border-line px-4 font-bold">
          {second.label}
        </Link>
      )}
      {link && (
        <Link href={link.href as Href} className="-mb-4 inline-flex min-h-11 items-center px-3 text-sm text-ink-soft underline underline-offset-4">
          {link.label}
        </Link>
      )}
    </>
  );
}

/** Everything due in this language, on one line. */
async function Reviews({ quest, repo, today }: { quest: DayQuest; repo: DailyLinguaRepository; today: DateKey }) {
  const { language } = quest.goal;
  const [corrections, grammar, letters] = await Promise.all([repo.listCorrectionCards(), repo.listGrammarCards(), repo.listAlphabetCards()]);
  const grammarPoints = visibleGrammarPoints(language, readGrammarDraftPolicy());
  const alphabet = visibleAlphabet(language, readAlphabetDraftPolicy());
  const rows = [
    { count: quest.dueWords.length, word: "mot", name: "mots", href: `/vocabulaire?langue=${language}`, icon: CardsIcon },
    { count: dueItems(corrections, today).filter((c) => c.language === language).length, word: "erreur", name: "erreurs", href: `/productions?langue=${language}&vue=erreurs`, icon: PenIcon },
    {
      count: dueItems(grammar, today).filter((c) => c.language === language && grammarPoints.some((p) => p.id === c.pointId)).length,
      word: "fiche",
      name: "grammaire",
      href: `/grammaire?langue=${language}`,
      icon: BookIcon,
    },
    {
      count: dueItems(letters, today).filter((c) => c.language === language && alphabet?.groups.some((g) => g.id === c.groupId)).length,
      word: "groupe",
      name: "lettres",
      href: `/alphabet?langue=${language}`,
      icon: BookIcon,
    },
  ].filter((r) => r.count > 0);
  if (rows.length === 0) return null;
  const label = (r: (typeof rows)[number]) => (r.word === "groupe" ? `${plural(r.count, "groupe")} de lettres` : r.word === "fiche" ? `${plural(r.count, "fiche")} de grammaire` : plural(r.count, r.word));
  // The details are one tap away: the line stays short.
  const summary = `À revoir : ${rows.length === 1 ? label(rows[0]) : rows.map((r) => r.name).join(", ")}`;
  const line = "mx-auto flex min-h-11 max-w-md cursor-pointer items-center justify-center px-5 text-center text-sm text-ink-soft underline underline-offset-4";
  if (rows.length === 1) {
    return (
      <Link href={rows[0].href as Href} className={line}>
        {summary}
      </Link>
    );
  }
  return (
    <details>
      <summary className={line}>{summary}</summary>
      <div className="mx-auto max-w-md px-5">
        {rows.map((r) => (
          <QuietRow key={r.word} href={r.href as Href} icon={r.icon} title={capital(label(r))} />
        ))}
      </div>
    </details>
  );
}

/** What is beside the road: reading, grammar, the level, and the beginner's units to go back to. */
function Around({ quest, units }: { quest: DayQuest; units: ReturnType<typeof streetStops> }) {
  const { language } = quest.goal;
  const hasGrammar = grammarLanguages().includes(language) && visibleGrammarPoints(language, readGrammarDraftPolicy()).length > 0;
  return (
    <section aria-label="Autour du chemin">
      <Suspense>
        <LearnScript quest={quest} />
      </Suspense>
      {hasGrammar && <QuietRow href={`/grammaire?langue=${language}`} icon={PenIcon} title="Fiches de grammaire" hint="Une règle, quelques exercices" />}
      <QuietRow href="/niveau" icon={SlidersIcon} title="Évaluer mon niveau" hint="Un test court par langue" />
      {units.length > 0 && (
        <details className="border-t border-line">
          <summary className="flex min-h-16 cursor-pointer items-center font-semibold">Revoir les bases ({plural(units.length, "unité")})</summary>
          {units.map(({ unit, number, state }) => (
            <QuietRow key={unit.id} href={`/parcours/${language}/${unit.id}`} icon={BookIcon} title={`${number}. ${unit.title.fr}`} hint={state === "done" ? "Terminée" : undefined} />
          ))}
        </details>
      )}
    </section>
  );
}

/** Learning to read the script, for a learner who does not know it all yet and is not on the beginner path. */
async function LearnScript({ quest: { goal, row } }: { quest: DayQuest }) {
  const alphabet = alphabetLanguages().includes(goal.language) ? visibleAlphabet(goal.language, readAlphabetDraftPolicy()) : undefined;
  if (!alphabet || (row && row.kind !== "unit")) return null;
  const cards = (await (await getRepository()).listAlphabetCards()).filter((c) => c.language === goal.language);
  if (isAlphabetComplete(alphabet, cards)) return null;
  return <QuietRow href={`/alphabet?langue=${goal.language}`} icon={BookIcon} title={`Apprendre à lire ${ALPHABET_SCRIPT_NAMES[alphabet.script]}`} />;
}

/** Proposals that can wait: at the very end of the street. */
async function Notices({ repo, today, isGuest }: { repo: DailyLinguaRepository; today: DateKey; isGuest: boolean }) {
  const [preferences, placements, push] = await Promise.all([requirePreferences(), repo.listPlacementTests(), repo.isDemo ? null : getPushConfig()]);
  // Not for a pure beginner (A1): 20 minutes on four skills they cannot use yet.
  const policy = readAssessmentDraftPolicy();
  const assessable = repo.isDemo || isGuest ? [] : preferences.goals.filter((g) => g.level !== "A1" && visibleDossiers(g.language, g.level, policy).length > 0);
  const [assessments, reminder] = await Promise.all([
    assessable.length > 0 ? repo.listAssessments() : [],
    // Reminders are an extra: when they cannot be read, the page goes without the proposal.
    push && repo.getReminder().catch(() => null),
  ]);
  const [invite] = assessable.flatMap(({ language }) => {
    const graded = assessments.find((a) => a.language === language && a.status === "graded" && a.gradedAt);
    const kind = assessmentInvite({
      hasCompletedPlacement: placements.some((p) => p.language === language && p.status === "completed"),
      hasVisibleDossier: true,
      lastGradedOn: graded?.gradedAt ? toDateKey(new Date(graded.gradedAt), preferences.timeZone) : null,
      today,
    });
    return kind ? [{ language, kind }] : [];
  });
  return (
    <>
      {invite && <AssessmentInviteCard {...invite} today={today} />}
      <InstallBanner />
      {push && reminder && <ReminderBanner publicKey={push.publicKey} endpoints={reminder.endpoints} />}
      {repo.isDemo && (
        <DemoNotice>
          Données de démonstration : les contenus citent de vraies sources, mais titres et exercices sont fictifs. Rien
          n’est encore enregistré.
        </DemoNotice>
      )}
    </>
  );
}
