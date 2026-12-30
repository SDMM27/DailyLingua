import { Suspense, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { GuestTrialBanner } from "@/components/auth/guest-trial-banner";
import { AssessmentInviteCard } from "@/components/assessment/assessment-invite-card";
import { InstallBanner } from "@/components/install/install-banner";
import { ReminderBanner } from "@/components/reminders/reminder-banner";
import { loadPathRows, rowHref } from "@/components/mission/path-mission";
import { accentVars, languageStyle } from "@/components/ui/language-style";
import { DemoNotice } from "@/components/ui/primitives";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { Cover } from "@/components/voyage/cover";
import { QuietRow } from "@/components/voyage/quiet-row";
import { CafeScene, UnitScene } from "@/components/voyage/scenes";
import { BookIcon, CardsIcon, CompassIcon, FlameIcon, PenIcon, PlayIcon, SlidersIcon } from "@/components/icons";
import { appendPicks } from "@/lib/domain/content-pick";
import { CONTENT_TYPE_LABELS, topicLabel } from "@/lib/domain/labels";
import { CUSTOM_LESSON_LEVELS } from "@/lib/schemas/custom-lesson";
import { getRepository, getToday, requirePreferences } from "@/lib/data/repository";
import type { Language } from "@/lib/schemas/common";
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
import { topicOfTheWeek } from "@/lib/domain/topic-mix";
import { weekStep } from "@/lib/domain/week-plan";
import { completedMinutes, missionMinutes } from "@/lib/domain/time-budget";

/** Secondary actions shown under the main one, on the first screen; the others open on demand. */
const TILES_SHOWN = 2;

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
  const moduleRows: Record<PathModule, Row[]> = {
    errors:
      dueErrors > 0
        ? [{ key: "errors", href: "/productions#revoir", icon: PenIcon, title: `${plural(dueErrors, "erreur")} à revoir`, hint: "Des passages corrigés dans tes textes" }]
        : [],
    grammar: grammarLanguage
      ? [
          {
            key: "grammar",
            href: `/grammaire?langue=${grammarLanguage}`,
            icon: BookIcon,
            title: dueGrammar.length > 0 ? `${plural(dueGrammar.length, "fiche")} de grammaire à revoir` : "Une fiche de grammaire",
            hint: "Une règle, quelques exercices",
          },
        ]
      : [],
    alphabet: alphabetPreviews.map(({ language, script, dueCount }) => ({
      key: `alphabet-${language}`,
      href: `/alphabet?langue=${language}`,
      icon: BookIcon,
      title: dueCount > 0 ? `${plural(dueCount, "groupe")} de lettres à revoir` : `Apprendre à lire ${ALPHABET_SCRIPT_NAMES[script]}`,
      hint: languageInfo(language).nameFr,
    })),
    vocabulary:
      dueWords > 0 ? [{ key: "words", href: "/vocabulaire", icon: CardsIcon, title: `${plural(dueWords, "mot")} à revoir`, hint: "Une révision courte" }] : [],
  };
  const [mainRow, ...otherRows] = pathOnly && !mission ? pathRows : [undefined, ...pathRows];
  // A lesson on a chosen subject comes first where it can be written (from B1): it is the learner's own choice.
  const lessonRow: Row = { key: "lesson", href: "/lecon", icon: CompassIcon, title: "Ta leçon", hint: "Choisis un sujet que tu aimes" };
  const lessonFirst = repo.canCreateLessons && preferences.goals.some((g) => CUSTOM_LESSON_LEVELS.includes(g.level));
  const rows: Row[] = [
    ...(lessonFirst ? [lessonRow] : []),
    ...otherRows.flatMap((row) =>
      row
        ? [
            {
              key: `path-${row.language}`,
              href: rowHref(row),
              icon: PlayIcon,
              title: row.kind === "unit" ? `${languageInfo(row.language).nameFr} : ${row.title}` : row.label,
              hint: row.kind === "unit" ? (row.bilan ? "Bilan du niveau A1" : `Unité ${row.order}`) : languageInfo(row.language).nameFr,
            },
          ]
        : [],
    ),
    ...LEARNING_PATHS[primaryStage].modules.flatMap((name) => moduleRows[name]),
    ...(repo.canCreateLessons && !lessonFirst ? [lessonRow] : []),
    ...(unassessed ? [{ key: "level", href: "/niveau", icon: SlidersIcon, title: "Évalue ton niveau", hint: "Un test court par langue" }] : []),
  ];
  const doneMinutes = mission ? completedMinutes(mission, new Set(progress?.completedActivityIds)) : 0;
  const sceneLanguage = mainRow?.language ?? mission?.sessions[0]?.language ?? (goalsForDate(preferences.goals, today)[0] ?? preferences.goals[0]).language;

  // Where the main language of the day stands in its week (a language on the beginner path follows its units).
  const weekGoal = mainRow || restDay ? undefined : preferences.goals.find((g) => g.language === sceneLanguage);
  const week = weekGoal && weekStep(weekGoal.days, studyDates, today);
  const weekTopic = weekGoal && topicOfTheWeek(weekGoal.topics, today);
  const weekLink = week && (
    <Link
      href="/semaine"
      className="absolute bottom-3 left-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-paper px-4 text-sm font-semibold sm:left-3"
    >
      <span>
        Jour {week.position + 1} sur {week.acts.length}
        {weekTopic && <span className="font-normal text-ink-soft"> · {topicLabel(weekTopic)}</span>}
      </span>
    </Link>
  );

  const session = mission?.sessions[0];
  const missionDone = mission !== null && doneMinutes >= missionMinutes(mission);

  return (
    <div className="voyage" style={accentVars(sceneLanguage)}>
      {/* The first screen holds the day, whatever the height of the phone: the picture gives up its height.
          Taken off the height: the page's own paddings, with the tab bar. */}
      <div className="flex min-h-[calc(100dvh-7.25rem-env(safe-area-inset-bottom))] flex-col md:min-h-0">
        <header className="flex min-h-11 items-center justify-between gap-4">
          <p className="text-sm font-semibold text-ink-soft">
            <span lang={sceneLanguage} className={languageStyle(sceneLanguage).text}>
              {languageInfo(sceneLanguage).greetings[greetingPart]}
            </span>{" "}
            · <span className="inline-block first-letter:uppercase">{formatLongDate(today)}</span>
          </p>
          {preferences.showStreak && streak > 0 && (
            <Link href="/moi" className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-semibold">
              <FlameIcon className="text-[var(--accent)]" />
              {plural(streak, "jour")}
            </Link>
          )}
        </header>

        <section className="flex flex-1 flex-col" aria-label="À faire aujourd’hui">
          {mainRow ? (
            <Hero
              picture={mainRow.kind === "unit" ? <UnitScene unitId={mainRow.unitId} number={mainRow.order} className={FILL} /> : <CafeScene className={FILL} />}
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
          ) : mission && session ? (
            <Hero
              picture={<Cover topics={session.content.topics} />}
              badge={weekLink}
              title={session.content.title}
              titleLang={session.language}
              text={`${CONTENT_TYPE_LABELS[session.content.type]} · ${session.content.source.name} · ${missionMinutes(mission)} min aujourd’hui`}
              href="/mission"
              action={missionDone ? "Revoir" : doneMinutes > 0 ? "Reprendre" : session.content.type === "video" ? "Regarder" : "Commencer"}
              play={session.content.type === "video"}
            />
          ) : restDay ? (
            <Hero picture={<CafeScene className={FILL} />} title="Jour de repos" text="Rien de prévu aujourd’hui. Les révisions restent là si tu en as envie." />
          ) : repo.isDemo || (guestTrial && !guestTrial.canStartToday) ? (
            <PrepareHero demo={repo.isDemo} />
          ) : (
            // Reading the contents to choose from takes several queries: the rest of the page does not wait for it.
            <Suspense fallback={<HeroLoading />}>
              <TodayContent badge={weekLink} dueWords={dueWords} />
            </Suspense>
          )}
        </section>

        {rows.length > 0 && (
          <section aria-label="Aussi pour aujourd’hui" className="mt-3">
            <div className="grid grid-cols-2 gap-2.5">
              {rows.slice(0, TILES_SHOWN).map((row) => (
                <Tile key={row.key} row={row} />
              ))}
            </div>
            {rows.length > TILES_SHOWN && (
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-ink-soft underline underline-offset-4">
                  Voir le reste ({rows.length - TILES_SHOWN})
                </summary>
                {rows.slice(TILES_SHOWN).map(({ key, ...row }) => (
                  <QuietRow key={key} {...row} />
                ))}
              </details>
            )}
          </section>
        )}
      </div>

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

type Row = ComponentProps<typeof QuietRow> & { key: string };

/** Makes a scene fill the space the screen leaves it. */
const FILL = "absolute inset-0 !h-full";

/** The main act of the day: its content ready to start in one tap, the learner's own lesson, their choice, or the words of the week. */
async function TodayContent({ badge, dueWords }: { badge: ReactNode; dueWords: number }) {
  const repo = await getRepository();
  const proposals = await repo.listContentChoices().catch((error: unknown) => {
    console.warn("home: no content choices:", error);
    return [];
  });
  const first = proposals[0];
  if (!first) return <PrepareHero />;
  const [content] = first.options;
  if (first.act === "lesson") {
    const lesson = await ownLesson(first.language);
    if (lesson) return <Hero picture={<Cover topics={content.topics} />} badge={badge} other {...lesson} />;
  }
  if (first.act === "recall" && dueWords > 0) {
    return (
      <Hero
        picture={<CafeScene className={FILL} />}
        badge={badge}
        title="Retour sur ta semaine"
        text={`${plural(dueWords, "mot")} à retrouver, puis c’est fini.`}
        href="/vocabulaire"
        action="Réviser"
        other
      />
    );
  }
  if (first.act === "free" && first.options.length > 1) {
    return (
      <Hero
        picture={<Cover topics={content.topics} />}
        badge={badge}
        title="Aujourd’hui, c’est toi qui choisis"
        text="Vidéo, podcast ou article : prends ce qui te fait envie."
        href="/mission"
        action="Choisir"
      />
    );
  }
  // The contents shown here are the ones the mission is written on.
  const params = appendPicks(new URLSearchParams({ direct: "1" }), proposals.map((p) => p.options[0].id));
  return (
    <Hero
      picture={<Cover topics={content.topics} />}
      badge={badge}
      title={content.title}
      titleLang={first.language}
      text={`${CONTENT_TYPE_LABELS[content.type]} · ${content.sourceName} · ${content.durationMinutes} min · ${content.difficulty}`}
      href={`/mission?${params}` as ComponentProps<typeof Link>["href"]}
      action={content.type === "video" ? "Regarder" : "Commencer"}
      play={content.type === "video"}
      other
    />
  );
}

/** The learner's own lesson as the act of the day, or null where none can be written for them. */
async function ownLesson(language: Language): Promise<Pick<ComponentProps<typeof Hero>, "title" | "text" | "href" | "action"> | null> {
  const repo = await getRepository();
  const [preferences, today] = await Promise.all([requirePreferences(), getToday()]);
  const goal = preferences.goals.find((g) => g.language === language);
  if (!goal || !repo.canCreateLessons || repo.isGuest || !CUSTOM_LESSON_LEVELS.includes(goal.level)) return null;
  const lessons = await repo.listCustomLessons().catch(() => []);
  const mine = lessons.filter((l) => l.language === language);
  if (mine.some((l) => l.finishedAt && toDateKey(new Date(l.finishedAt), preferences.timeZone) === today)) {
    return { title: "Ta leçon est terminée", text: "C’est fait pour aujourd’hui. La suite de ta semaine t’attend demain." };
  }
  const open = mine.find((l) => !l.finished);
  if (open) return { title: open.title ?? open.subject, text: "Ta leçon t’attend, sur le sujet que tu as choisi.", href: `/lecon/${open.id}`, action: "Ouvrir ma leçon" };
  return { title: "Ta leçon, sur un sujet que tu aimes", text: "Choisis le sujet : tu reçois une histoire vraie à ton niveau.", href: "/lecon", action: "Choisir mon sujet" };
}

function PrepareHero({ demo = false }: { demo?: boolean }) {
  return (
    <Hero
      picture={<CafeScene className={FILL} />}
      title="Ta mission du jour"
      text={demo ? "La mission de ce matin n’est pas encore prête." : "Choisis ce que tu veux regarder, écouter ou lire."}
      href={demo ? undefined : "/mission"}
      action="Choisir"
    />
  );
}

function HeroLoading() {
  return (
    <div role="status" aria-label="Chargement de ta séance" className="flex flex-1 animate-pulse flex-col">
      <div className="-mx-4 min-h-36 flex-1 bg-surface-sunk sm:mx-0 sm:rounded-3xl md:min-h-72" />
      <div className="mt-4 h-8 w-4/5 rounded-full bg-surface-sunk" />
      <div className="mt-3 h-4 w-1/2 rounded-full bg-surface-sunk" />
      <div className="mt-4 h-14 rounded-2xl bg-surface-sunk" />
    </div>
  );
}

function Tile({ row: { href, title, hint } }: { row: Row }) {
  return (
    <Link href={href} className="min-h-16 min-w-0 [@media(max-height:620px)]:min-h-11 rounded-2xl border border-line bg-surface px-3.5 py-2.5 transition-transform active:scale-[0.98]">
      <span className="line-clamp-2 text-[15px] leading-tight font-semibold">{title}</span>
      {hint && <span className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-soft [@media(max-height:620px)]:hidden">{hint}</span>}
    </Link>
  );
}

/** The one thing to do now, under its picture. Without `href`, there is nothing to start. */
function Hero({
  picture,
  badge,
  title,
  titleLang,
  text,
  href,
  action,
  play = false,
  other = false,
}: {
  picture: ReactNode;
  /** Shown on the picture: where the learner is in the week. */
  badge?: ReactNode;
  title: string;
  titleLang?: string;
  text: string;
  href?: ComponentProps<typeof Link>["href"];
  action?: string;
  play?: boolean;
  /** Offers to choose another content. */
  other?: boolean;
}) {
  return (
    <>
      <div className="relative -mx-4 min-h-36 flex-1 overflow-hidden [@media(max-height:620px)]:min-h-20 sm:mx-0 sm:rounded-3xl md:min-h-72">
        {picture}
        {badge}
      </div>
      <h1 lang={titleLang} dir="auto" className="mt-4 [@media(max-height:620px)]:mt-3 line-clamp-3 [@media(max-height:620px)]:line-clamp-2 font-serif text-[1.65rem] leading-[1.15] font-semibold tracking-tight text-balance">
        {title}
      </h1>
      <p className="mt-1.5 text-[15px] leading-snug text-ink-soft">{text}</p>
      {href && (
        <Link href={href} className={`mt-4 sm:max-w-sm ${ACCENT_BUTTON}`}>
          {play && <PlayIcon width={20} height={20} />}
          {action}
        </Link>
      )}
      {other && (
        <Link href="/mission" className="mt-1 inline-flex min-h-11 items-center self-start text-sm text-ink-soft underline underline-offset-4">
          Choisir autre chose
        </Link>
      )}
    </>
  );
}
