import type { ComponentProps, ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { GuestTrialBanner } from "@/components/auth/guest-trial-banner";
import { AssessmentInviteCard } from "@/components/assessment/assessment-invite-card";
import { InstallBanner } from "@/components/install/install-banner";
import { ReminderBanner } from "@/components/reminders/reminder-banner";
import { loadPathRows, rowHref } from "@/components/mission/path-mission";
import { accentVars, languageStyle } from "@/components/ui/language-style";
import { DemoNotice } from "@/components/ui/primitives";
import { QuietRow } from "@/components/voyage/quiet-row";
import { CafeScene, MarketScene, UnitScene } from "@/components/voyage/scenes";
import { BookIcon, CardsIcon, CompassIcon, FlameIcon, PenIcon, PlayIcon, SlidersIcon } from "@/components/icons";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import { getPushConfig } from "@/lib/push/server";
import { dayPart, formatLongDate, toDateKey } from "@/lib/domain/dates";
import { languageInfo } from "@/lib/domain/languages";
import { alphabetLanguages } from "@/lib/alphabets";
import { readAlphabetDraftPolicy, visibleAlphabet } from "@/lib/alphabets/policy";
import { readAssessmentDraftPolicy, visibleDossiers } from "@/lib/assessment/policy";
import { assessmentInvite } from "@/lib/domain/assessment";
import { ALPHABET_SCRIPT_NAMES, isAlphabetComplete } from "@/lib/domain/alphabet";
import { isPinyinComplete } from "@/lib/domain/pinyin";
import { visiblePinyinCourse } from "@/lib/pinyin";
import { LEARNING_PATHS, pathInvites, pathStage, type PathModule } from "@/lib/domain/learning-path";
import { grammarLanguages } from "@/lib/grammar/courses";
import { readGrammarDraftPolicy, visibleGrammarPoints } from "@/lib/grammar/policy";
import { dueItems, dueToday } from "@/lib/domain/spaced-repetition";
import { goalsForDate } from "@/lib/domain/schedule";
import { computeStreak } from "@/lib/domain/stats";
import { completedMinutes, missionMinutes } from "@/lib/domain/time-budget";

/** Secondary actions shown under the main one; the others open on demand. */
const ROWS_SHOWN = 2;

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

export default async function DashboardPage() {
  await connection(); // depends on today's date
  const repo = await getRepository();
  // Reads that do not need each other leave together: each one is a round trip to the database.
  const [preferences, today, push] = await Promise.all([
    requirePreferences(),
    getToday(),
    repo.isDemo ? null : getPushConfig(),
  ]);
  const greetingPart = dayPart(new Date(), preferences.timeZone);
  const [mission, studyDates, vocabulary, vocabularyLists, correctionCards, grammarCards, alphabetCards, placements, guestTrial, pathRows, reminder] = await Promise.all([
    repo.getMission(today),
    repo.getStudyDates(),
    repo.listVocabulary(),
    repo.listVocabularyLists(),
    repo.listCorrectionCards(),
    repo.listGrammarCards(),
    repo.listAlphabetCards(),
    repo.listPlacementTests(),
    repo.getGuestTrial(),
    loadPathRows(repo, goalsForDate(preferences.goals, today)),
    // Reminders are an extra: when they cannot be read, the page goes without the proposal.
    push && repo.getReminder().catch(() => null),
  ]);
  // Beginner path: a language at A1 with an unfinished unit works on that unit as its part of the
  // day's mission. With only such languages today, the path is the whole mission.
  const pathOnly = pathRows.length > 0 && pathRows.length === goalsForDate(preferences.goals, today).length;
  const unassessed = !repo.isDemo && preferences.goals.some((g) => !placements.some((p) => p.language === g.language));
  // Invitation to the full assessment: the first language that has a dossier to offer and a reason to. The
  // assessments are only read when some language has a dossier (and never in the demo nor for a guest).
  const assessmentPolicy = readAssessmentDraftPolicy();
  const withDossier = new Set(
    preferences.goals.filter((g) => visibleDossiers(g.language, g.level, assessmentPolicy).length > 0).map((g) => g.language),
  );
  const assessments = withDossier.size > 0 && !repo.isDemo && !guestTrial ? await repo.listAssessments() : [];
  // Not for a pure beginner (A1): 20 minutes on four skills they cannot use yet.
  const assessmentInviteFor = preferences.goals.filter((g) => g.level !== "A1").flatMap((g) => {
    const lastGraded = assessments.find((a) => a.language === g.language && a.status === "graded" && a.gradedAt);
    const kind = assessmentInvite({
      hasCompletedPlacement: placements.some((p) => p.language === g.language && p.status === "completed"),
      hasVisibleDossier: withDossier.has(g.language),
      lastGradedOn: lastGraded?.gradedAt ? toDateKey(new Date(lastGraded.gradedAt), preferences.timeZone) : null,
      today,
    });
    return kind ? [{ language: g.language, kind }] : [];
  })[0];
  const dueErrors = dueItems(correctionCards, today).length;
  // Grammar: only for languages of the user that have a visible course.
  const grammarPolicy = readGrammarDraftPolicy();
  const grammarOfUser = preferences.goals
    .map((g) => g.language)
    .filter((l) => grammarLanguages().includes(l) && visibleGrammarPoints(l, grammarPolicy).length > 0);
  const dueGrammar = dueItems(grammarCards, today).filter(
    (c) => grammarOfUser.includes(c.language) && visibleGrammarPoints(c.language, grammarPolicy).some((p) => p.id === c.pointId),
  );
  // Alphabets: for each language of the user with a visible one, the groups to review, or (for
  // learners of the script) an invitation to learn to read until every group has a card.
  const alphabetPolicy = readAlphabetDraftPolicy();
  // Where the learner stands in each language (learning-path.ts): drives which cards are invited and their order.
  const goalStages = preferences.goals.map((goal) => {
    const alphabet = alphabetLanguages().includes(goal.language) ? visibleAlphabet(goal.language, alphabetPolicy) : undefined;
    const cardsOfLanguage = alphabetCards.filter((c) => c.language === goal.language);
    const pinyin = visiblePinyinCourse(goal.language, alphabetPolicy);
    const learningScript =
      (!!alphabet && !isAlphabetComplete(alphabet, cardsOfLanguage)) || (!!pinyin && !isPinyinComplete(pinyin, cardsOfLanguage));
    return { goal, alphabet, cardsOfLanguage, stage: pathStage(goal.level, { learningScript }) };
  });
  const alphabetPreviews = goalStages.flatMap(({ goal, alphabet, cardsOfLanguage, stage }) => {
    if (!alphabet) return [];
    const due = dueItems(cardsOfLanguage, today).filter((c) => alphabet.groups.some((g) => g.id === c.groupId));
    // Already the day's mission for this language: the rail only shows it for reviews due.
    const isMission = pathRows.some((r) => r.language === goal.language && r.kind === "alphabet");
    const invite = pathInvites(stage, "alphabet") && !isMission;
    return due.length > 0 || invite ? [{ language: goal.language, script: alphabet.script, dueCount: due.length }] : [];
  });
  // Grammar: shown when something is due, or when a language's stage invites to it.
  const grammarInvited = goalStages.find(({ goal, stage }) => grammarOfUser.includes(goal.language) && pathInvites(stage, "grammar"));
  const grammarLanguage = dueGrammar[0]?.language ?? grammarInvited?.goal.language;
  const primaryStage = goalStages[0].stage; // the first goal is the main language
  // No language is worked today: no mission is expected (the reviews below stay daily).
  const restDay = goalsForDate(preferences.goals, today).length === 0;
  // The weekdays the learner works on; the streak skips the other ones. Current days apply to past dates too.
  const studyWeekdays = new Set(preferences.goals.flatMap((g) => g.days));
  const progress = mission ? await repo.getMissionProgress(mission) : null;

  const streak = computeStreak(studyDates, today, studyWeekdays);

  const dueWords = dueToday(vocabulary, today, vocabularyLists).length;
  // Everything to do besides the main action, one line each: the reviews in the order of the primary
  // language's stage (learning-path.ts). Only the first ones show; the rest opens on demand.
  const moduleRows: Record<PathModule, ReactNode[]> = {
    errors:
      dueErrors > 0
        ? [<QuietRow key="errors" href="/productions#revoir" icon={PenIcon} title={`${plural(dueErrors, "erreur")} à revoir`} hint="Des passages corrigés dans tes textes" />]
        : [],
    grammar: grammarLanguage
      ? [
          <QuietRow
            key="grammar"
            href={`/grammaire?langue=${grammarLanguage}`}
            icon={BookIcon}
            title={dueGrammar.length > 0 ? `${plural(dueGrammar.length, "fiche")} de grammaire à revoir` : "Une fiche de grammaire"}
            hint="Une règle, quelques exercices"
          />,
        ]
      : [],
    alphabet: alphabetPreviews.map(({ language, script, dueCount }) => (
      <QuietRow
        key={`alphabet-${language}`}
        href={`/alphabet?langue=${language}`}
        icon={BookIcon}
        title={dueCount > 0 ? `${plural(dueCount, "groupe")} de lettres à revoir` : `Apprendre à lire ${ALPHABET_SCRIPT_NAMES[script]}`}
        hint={languageInfo(language).nameFr}
      />
    )),
    vocabulary:
      dueWords > 0 ? [<QuietRow key="words" href="/vocabulaire" icon={CardsIcon} title={`${plural(dueWords, "mot")} à revoir`} hint="Une révision courte" />] : [],
  };
  const [mainRow, ...otherRows] = pathOnly && !mission ? pathRows : [undefined, ...pathRows];
  const rows: ReactNode[] = [
    ...otherRows.flatMap((row) =>
      row
        ? [
            <QuietRow
              key={`path-${row.language}`}
              href={rowHref(row)}
              icon={PlayIcon}
              title={row.kind === "unit" ? `${languageInfo(row.language).nameFr} : ${row.title}` : row.label}
              hint={row.kind === "unit" ? (row.bilan ? "Bilan du niveau A1" : `Unité ${row.order}`) : languageInfo(row.language).nameFr}
            />,
          ]
        : [],
    ),
    ...LEARNING_PATHS[primaryStage].modules.flatMap((name) => moduleRows[name]),
    ...(repo.canCreateLessons
      ? [<QuietRow key="lesson" href="/lecon" icon={CompassIcon} title="Une leçon sur ce que tu aimes" hint="Choisis le sujet, la leçon s’écrit" />]
      : []),
    ...(unassessed ? [<QuietRow key="level" href="/niveau" icon={SlidersIcon} title="Évalue ton niveau" hint="Un test court par langue" />] : []),
  ];
  const doneMinutes = mission ? completedMinutes(mission, new Set(progress?.completedActivityIds)) : 0;
  const sceneLanguage = mainRow?.language ?? mission?.sessions[0]?.language ?? preferences.goals[0].language;

  return (
    <div className="voyage" style={accentVars(sceneLanguage)}>
      <header className="flex min-h-11 items-center justify-between gap-4">
        <p className="text-sm font-semibold text-ink-soft first-letter:uppercase">{formatLongDate(today)}</p>
        {preferences.showStreak && streak > 0 && (
          <Link href="/moi" className="inline-flex min-h-11 items-center gap-1.5 font-semibold">
            <FlameIcon className="text-[var(--accent)]" />
            {plural(streak, "jour")}
          </Link>
        )}
      </header>

      <section className="-mx-4 sm:mx-0" aria-label="À faire aujourd’hui">
        <div className="overflow-hidden sm:rounded-3xl">
          {mainRow?.kind === "unit" ? <UnitScene unitId={mainRow.unitId} number={mainRow.order} /> : mission ? <MarketScene /> : <CafeScene height={232} />}
        </div>
        <div className="px-4 pt-6 sm:px-0">
          <p lang={sceneLanguage} className={`font-semibold ${languageStyle(sceneLanguage).text}`}>
            {languageInfo(sceneLanguage).greetings[greetingPart]}
            {/* A beginner cannot read the greeting yet: it is translated. */}
            {preferences.goals.some((goal) => goal.language === sceneLanguage && goal.level === "A1") && (
              <span lang="fr" className="font-normal text-muted">
                {" "}· {greetingPart === "evening" ? "Bonsoir" : "Bonjour"}
              </span>
            )}
          </p>
          {mainRow ? (
            <Hero
              title={mainRow.kind === "unit" ? mainRow.title : mainRow.label}
              text={
                mainRow.kind !== "unit"
                  ? "On commence par là : les dialogues sont écrits avec ces signes."
                  : mainRow.bilan
                    ? "Dix questions pour confirmer ton niveau A1."
                    : `Unité ${mainRow.order} · ${languageInfo(mainRow.language).nameFr}. Trois leçons courtes, tu t’arrêtes quand tu veux.`
              }
              href={rowHref(mainRow)}
              action={mainRow.kind === "unit" && mainRow.started ? "Continuer" : "Commencer"}
            />
          ) : mission ? (
            <Hero
              title={mission.sessions[0]?.content.title ?? "Ta mission du jour"}
              titleLang={mission.sessions[0]?.language}
              text={`Mission du jour · ${mission.sessions.map((s) => languageInfo(s.language).nameFr).join(", ")} · ${missionMinutes(mission)} min`}
              href="/mission"
              action={doneMinutes === 0 ? "Commencer la mission" : doneMinutes >= missionMinutes(mission) ? "Revoir la mission" : "Reprendre la mission"}
            />
          ) : restDay ? (
            <Hero title="Jour de repos" text="Pas de mission aujourd’hui. Les révisions restent là si tu en as envie." />
          ) : (
            <Hero
              title="Ta mission du jour"
              text={repo.isDemo ? "La mission de ce matin n’est pas encore prête." : "Choisis ce que tu veux lire ou écouter, je prépare le reste."}
              href={repo.isDemo ? undefined : "/mission"}
              action="Préparer ma mission"
            />
          )}
        </div>
      </section>

      {rows.length > 0 && (
        <section aria-label="Aussi pour aujourd’hui" className="mt-6">
          {rows.slice(0, ROWS_SHOWN)}
          {rows.length > ROWS_SHOWN && (
            <details>
              <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold text-ink-soft underline underline-offset-4">
                Voir le reste ({rows.length - ROWS_SHOWN})
              </summary>
              {rows.slice(ROWS_SHOWN)}
            </details>
          )}
        </section>
      )}

      {/* After the day's work, not above it. */}
      <div className="mt-8 space-y-4">
        {guestTrial && <GuestTrialBanner trial={guestTrial} startedToday={mission !== null} />}
        {assessmentInviteFor && <AssessmentInviteCard {...assessmentInviteFor} today={today} />}
        <InstallBanner />
        {push && reminder && <ReminderBanner publicKey={push.publicKey} endpoints={reminder.endpoints} />}
        {repo.isDemo && (
          <DemoNotice>
            Données de démonstration : les contenus citent de vraies sources, mais titres et exercices sont
            fictifs. Rien n’est encore enregistré.
          </DemoNotice>
        )}
      </div>
    </div>
  );
}

/** The one thing to do now. Without `href`, there is nothing to start. */
function Hero({
  title,
  titleLang,
  text,
  href,
  action,
}: {
  title: string;
  titleLang?: string;
  text: string;
  href?: ComponentProps<typeof Link>["href"];
  action?: string;
}) {
  return (
    <>
      <h1 lang={titleLang} className="mt-1 font-serif text-[2rem] leading-[1.12] font-semibold tracking-tight text-balance">
        {title}
      </h1>
      <p className="mt-2 text-[15px] leading-relaxed text-ink-soft">{text}</p>
      {href && (
        <Link
          href={href}
          className="mt-5 flex min-h-14 w-full items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--accent)_88%,var(--ink))] px-5 text-[17px] font-bold text-paper transition-transform active:scale-[0.98] sm:max-w-sm"
        >
          {action}
        </Link>
      )}
    </>
  );
}
