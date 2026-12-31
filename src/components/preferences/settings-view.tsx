"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ComponentType, type ReactNode, type SVGProps } from "react";
import { signOut } from "@/app/actions/auth";
import { savePreferences } from "@/app/actions/preferences";
import { callAction } from "@/components/app-update/call-action";
import { DeleteAccount } from "@/components/auth/delete-account";
import {
  BookIcon,
  CardsIcon,
  CheckIcon,
  ClockIcon,
  CompassIcon,
  FlameIcon,
  InfoIcon,
  MicIcon,
  PathIcon,
  PenIcon,
  PersonIcon,
  PhoneIcon,
  SlidersIcon,
} from "@/components/icons";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { accentVars } from "@/components/ui/language-style";
import { Spinner } from "@/components/ui/primitives";
import { ACCENT_BUTTON } from "@/components/voyage/accent-button";
import { ActionRow, BackLink, NotebookTitle, OUTLINE_BUTTON, QUIET_LINK } from "@/components/voyage/notebook";
import { QuietRow } from "@/components/voyage/quiet-row";
import Link from "next/link";
import { DIFFICULTY_LABELS } from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import { busiestDayMinutes } from "@/lib/domain/schedule";
import { MAX_DAILY_MINUTES, MIN_LANGUAGE_MINUTES } from "@/lib/domain/time-budget";
import type { Language } from "@/lib/schemas/common";
import type { PaidSource } from "@/lib/schemas/content";
import { preferencesSchema, type LanguageGoal, type Preferences } from "@/lib/schemas/preferences";
import type { ReminderSettings as Reminder } from "@/lib/schemas/push";
import {
  AddLanguagePanel,
  DifficultyPanel,
  LanguagePanel,
  LanguagesPanel,
  QuestTimePanel,
  TastesPanel,
  TimePanel,
  newGoal,
  withSharedTastes,
} from "./panels";
import { ReminderSettings } from "./reminder-settings";
import { SourceAccessList } from "./source-access-list";
import { SpeechConsentToggle } from "./speech-consent-toggle";

type Panel =
  | "languages"
  | "language"
  | "add"
  | "time"
  | "tastes"
  | "difficulty"
  | "reminders"
  | "quest"
  | "streak"
  | "account"
  | "sources"
  | "help";

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "error"; messages: string[] };

/** Beyond this, the learner gets the screen back. */
const SAVE_TIMEOUT_MS = 20_000;

const subscribeNever = () => () => {};
/** The time zone of this device; null on the server, where it is unknown. */
const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function sameSet<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((v) => b.includes(v));
}

/** The languages that have the same topics and formats as the first one: they follow it. */
function followersOf(goals: readonly LanguageGoal[]): Language[] {
  return goals
    .slice(1)
    .filter((g) => sameSet(g.topics, goals[0].topics) && sameSet(g.contentTypes, goals[0].contentTypes))
    .map((g) => g.language);
}

/**
 * "Réglages": short lines, each opening a small screen. What is edited there is a draft, checked
 * with the shared schema and saved by one button; reminders, consent, paid sources and the streak
 * are saved at once. `persist` is false in the demo, where nothing can be saved.
 */
export function SettingsView({
  initial,
  languages,
  persist,
  email,
  isGuest,
  paidSources,
  reminder,
}: {
  initial: Preferences;
  /** Languages that can be added (they have content sources). */
  languages: readonly Language[];
  persist: boolean;
  email: string | null;
  isGuest: boolean;
  paidSources: PaidSource[];
  /** Absent where notifications are not set up. */
  reminder: { settings: Reminder; publicKey: string } | null;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  /** Languages that copy the first one's topics and formats; their own are filled in when saving. */
  const [followers, setFollowers] = useState<Language[]>(() => followersOf(initial.goals));
  const [panel, setPanel] = useState<Panel | null>(null);
  const [editing, setEditing] = useState<Language>(initial.goals[0].language);
  const [dirty, setDirty] = useState(false);
  /** The learner closed a screen with changes: asked once before they are lost. */
  const [leaving, setLeaving] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>({ kind: "idle" });
  const [notice, setNotice] = useState<string | null>(null);
  const device = useSyncExternalStore(subscribeNever, deviceTimeZone, () => null);

  const goal = draft.goals.find((g) => g.language === editing) ?? draft.goals[0];

  const change = (next: Partial<Preferences>) => {
    setDraft((d) => ({ ...d, ...next }));
    setDirty(true);
    setLeaving(false);
    setSaveState({ kind: "idle" });
  };
  const changeGoal = (next: Partial<LanguageGoal>) =>
    change({ goals: draft.goals.map((g) => (g.language === goal.language ? { ...g, ...next } : g)) });

  const open = (next: Panel) => {
    setNotice(null);
    setPanel(next);
  };
  const discard = () => {
    setDraft(saved);
    setFollowers(followersOf(saved.goals));
    setDirty(false);
    setLeaving(false);
    setSaveState({ kind: "idle" });
    setPanel(null);
  };
  const close = () => {
    if (saveState.kind === "saving") return;
    if (dirty && !leaving) return setLeaving(true);
    discard();
  };

  /** Resolves to the errors to show, or null once it is saved. */
  async function store(preferences: Preferences): Promise<string[] | null> {
    const goals = withSharedTastes(preferences.goals, followers);
    // The busiest day's total; clamped here so that the schema reports the real error (a language
    // or a day out of range) rather than the derived field.
    const dailyMinutes = Math.min(MAX_DAILY_MINUTES, Math.max(MIN_LANGUAGE_MINUTES, busiestDayMinutes(goals)));
    const result = preferencesSchema.safeParse({ ...preferences, goals, dailyMinutes });
    if (!result.success) return [...new Set(result.error.issues.map((i) => i.message))];
    if (persist) {
      // Always settles: the screen must not stay stuck on « Enregistrement… » without a network.
      const outcome = await callAction(() => savePreferences(result.data), { timeoutMs: SAVE_TIMEOUT_MS });
      if (!outcome.ok) return [outcome.error.charAt(0).toUpperCase() + outcome.error.slice(1)];
      router.refresh();
    }
    setSaved(result.data);
    setDraft(result.data);
    setNotice(persist ? "Préférences enregistrées." : "Mode démonstration : rien n’est gardé après cette visite.");
    return null;
  }

  async function handleSave() {
    setSaveState({ kind: "saving" });
    setLeaving(false);
    const errors = await store(draft);
    if (errors) return setSaveState({ kind: "error", messages: errors });
    setSaveState({ kind: "idle" });
    setDirty(false);
    setPanel(null);
  }

  async function toggleStreak(showStreak: boolean) {
    setSaved((s) => ({ ...s, showStreak }));
    const errors = await store({ ...saved, showStreak });
    if (!errors) return setSaveState({ kind: "idle" });
    setSaved((s) => ({ ...s, showStreak: !showStreak }));
    setSaveState({ kind: "error", messages: errors });
  }

  const errors = saveState.kind === "error" && (
    <ul role="alert" className="space-y-1 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">
      {saveState.messages.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
  const save = (
    <div className="space-y-3">
      {errors}
      {leaving && (
        <p role="alert" className="rounded-2xl bg-surface-sunk px-4 py-3 text-sm">
          Tu as des changements non enregistrés.
        </p>
      )}
      <button type="button" onClick={handleSave} disabled={saveState.kind === "saving"} className={ACCENT_BUTTON}>
        {saveState.kind === "saving" && <Spinner />}
        {saveState.kind === "saving" ? "Enregistrement…" : "Enregistrer"}
      </button>
      {leaving && (
        <button type="button" onClick={discard} className={QUIET_LINK}>
          Fermer sans enregistrer
        </button>
      )}
    </div>
  );

  const first = saved.goals[0];
  const { daily, byLanguage } = reminder?.settings ?? { daily: null, byLanguage: null };
  const hour = daily ?? byLanguage;
  const minutes = busiestDayMinutes(saved.goals);

  return (
    <div className="voyage space-y-6" style={accentVars(first.language)}>
      <div>
        <BackLink href="/moi" label="Moi" />
        <NotebookTitle>Réglages</NotebookTitle>
      </div>
      <p role="status" className={notice ? "rounded-2xl bg-success-soft px-4 py-3 text-sm text-success" : "sr-only"}>
        {notice}
      </p>

      <Group title="Apprendre">
        <Line icon={BookIcon} title="Langues et niveaux" hint={saved.goals.map((g) => `${languageInfo(g.language).nameFr} ${g.level}`).join(", ")} onClick={() => open("languages")} />
        <Line icon={ClockIcon} title="Temps et jours" hint={`Jusqu’à ${minutes} min par jour`} onClick={() => open("time")} />
        <Line icon={CompassIcon} title="Sujets et formats" hint={first.topics.slice(0, 3).join(", ")} onClick={() => open("tastes")} />
        <Line icon={SlidersIcon} title="Difficulté" hint={DIFFICULTY_LABELS[saved.difficulty].title} onClick={() => open("difficulty")} />
      </Group>

      <Group title="Ma journée">
        {reminder && <Line icon={FlameIcon} title="Rappels" hint={hour === null ? "Aucun rappel" : `Chaque jour à ${hour} h`} onClick={() => open("reminders")} />}
        <Line icon={PathIcon} title="Heure de la quête" hint={`Prête à ${saved.generationTime.replace(":", " h ")}`} onClick={() => open("quest")} />
        <Line
          icon={persist ? MicIcon : FlameIcon}
          title={persist ? "Série et voix" : "Série de jours"}
          hint={`Série ${saved.showStreak ? "affichée" : "masquée"}${persist ? `, micro ${initial.speechConsent ? "autorisé" : "non autorisé"}` : ""}`}
          onClick={() => open("streak")}
        />
      </Group>

      <Group title="Mon compte">
        {(email || isGuest) && <Line icon={PersonIcon} title="Compte" hint={email ?? "Compte d’essai"} onClick={() => open("account")} />}
        {paidSources.length > 0 && <Line icon={CardsIcon} title="Mes abonnements" hint="Sources payantes que tu lis" onClick={() => open("sources")} />}
        <Line icon={InfoIcon} title="Aide et application" hint="Installer, retour, confidentialité" onClick={() => open("help")} />
      </Group>

      {panel === "languages" && (
        <BottomSheet title="Langues et niveaux" onClose={close}>
          <LanguagesPanel
            goals={draft.goals}
            canAdd={languages.some((l) => !draft.goals.some((g) => g.language === l))}
            onPick={(language) => {
              setEditing(language);
              setPanel("language");
            }}
            onAdd={() => setPanel("add")}
          />
          {dirty && save}
        </BottomSheet>
      )}
      {panel === "language" && (
        <BottomSheet title={languageInfo(goal.language).nameFr} onClose={close}>
          <LanguagePanel goal={goal} hasSources={languages.includes(goal.language)} onChange={changeGoal} />
          {save}
          <div className="flex flex-wrap justify-center gap-x-4">
            <button type="button" onClick={() => setPanel("languages")} className={QUIET_LINK}>
              Voir mes langues
            </button>
            {draft.goals.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  // Followers take their values from the first language now, so removing it does not change them.
                  const goals = withSharedTastes(draft.goals, followers).filter((g) => g.language !== goal.language);
                  change({ goals });
                  setFollowers(followersOf(goals));
                  setEditing(goals[0].language);
                  setPanel("languages");
                }}
                className={`${QUIET_LINK} text-danger`}
              >
                Retirer cette langue
              </button>
            )}
          </div>
        </BottomSheet>
      )}
      {panel === "add" && (
        <BottomSheet title="Ajouter une langue" onClose={close}>
          <AddLanguagePanel
            languages={languages.filter((l) => !draft.goals.some((g) => g.language === l))}
            onAdd={(language) => {
              change({ goals: [...draft.goals, newGoal(language, draft.goals[0])] });
              setFollowers((f) => [...f, language]);
              setEditing(language);
              setPanel("language");
            }}
          />
          {dirty && save}
        </BottomSheet>
      )}
      {panel === "time" && (
        <BottomSheet title="Temps et jours" onClose={close}>
          <TimePanel goals={draft.goals} goal={goal} onPick={setEditing} onChange={changeGoal} onChangeAll={(goals) => change({ goals })} />
          {save}
        </BottomSheet>
      )}
      {panel === "tastes" && (
        <BottomSheet title="Sujets et formats" onClose={close}>
          <TastesPanel
            goals={draft.goals}
            goal={goal}
            follows={followers.includes(goal.language)}
            onPick={setEditing}
            onChange={changeGoal}
            onFollow={(follow) => {
              setFollowers((f) => (follow ? [...f, goal.language] : f.filter((l) => l !== goal.language)));
              // Unchecking starts from the first language's choices, which stay editable.
              changeGoal(follow ? {} : { topics: draft.goals[0].topics, contentTypes: draft.goals[0].contentTypes });
            }}
          />
          {save}
        </BottomSheet>
      )}
      {panel === "difficulty" && (
        <BottomSheet title="Difficulté" onClose={close}>
          <DifficultyPanel value={draft.difficulty} onChange={(difficulty) => change({ difficulty })} />
          {save}
        </BottomSheet>
      )}
      {panel === "quest" && (
        <BottomSheet title="Heure de la quête" onClose={close}>
          <QuestTimePanel
            time={draft.generationTime}
            timeZone={draft.timeZone}
            device={device}
            onTime={(generationTime) => change({ generationTime })}
            onTimeZone={(timeZone) => change({ timeZone })}
          />
          {save}
        </BottomSheet>
      )}
      {panel === "reminders" && reminder && (
        <BottomSheet title="Rappels" onClose={close}>
          <ReminderSettings initial={reminder.settings} publicKey={reminder.publicKey} />
          <SavedAtOnce />
        </BottomSheet>
      )}
      {panel === "streak" && (
        <BottomSheet title={persist ? "Série et voix" : "Série de jours"} onClose={close}>
          <div className="flex min-h-11 items-start gap-3">
            <input
              id="show-streak"
              type="checkbox"
              checked={saved.showStreak}
              onChange={(e) => void toggleStreak(e.target.checked)}
              aria-describedby="show-streak-hint"
              className="mt-0.5 size-6 shrink-0 accent-[var(--ink)]"
            />
            <div>
              <label htmlFor="show-streak" className="block font-semibold">
                Afficher ma série de jours
              </label>
              <p id="show-streak-hint" className="text-sm text-ink-soft">
                Le nombre de jours d’affilée, dans tes progrès. Aucun point, aucun classement.
              </p>
            </div>
          </div>
          {persist && <SpeechConsentToggle initial={initial.speechConsent} />}
          {errors}
          <SavedAtOnce />
        </BottomSheet>
      )}
      {panel === "account" && (
        <BottomSheet title="Compte" onClose={close}>
          {email ? (
            <>
              <p>
                <span className="block text-sm text-ink-soft">Ton adresse</span>
                <strong className="break-all">{email}</strong>
              </p>
              <form action={signOut}>
                <button type="submit" className={OUTLINE_BUTTON}>
                  Se déconnecter
                </button>
              </form>
            </>
          ) : (
            <>
              <p className="rounded-[20px] bg-surface-sunk p-4.5">Tu n’as pas encore de compte : ta progression n’existe que sur ce navigateur.</p>
              <Link href="/creer-mon-compte" className={ACCENT_BUTTON}>
                Créer mon compte
              </Link>
              <form action={signOut} className="space-y-1">
                <p className="text-sm text-ink-soft">
                  Si tu te déconnectes, tu perds ton essai et tout ce que tu as fait : il n’y a aucun moyen de le retrouver.
                </p>
                <button type="submit" className={QUIET_LINK}>
                  Se déconnecter et perdre l’essai
                </button>
              </form>
            </>
          )}
          <DeleteAccount email={email} />
        </BottomSheet>
      )}
      {panel === "sources" && (
        <BottomSheet title="Mes abonnements" onClose={close}>
          <p className="text-sm text-ink-soft">Coche les sources payantes que tu peux lire : leurs contenus pourront entrer dans tes quêtes.</p>
          <SourceAccessList sources={paidSources} readOnly={!persist} />
          {persist && <SavedAtOnce />}
        </BottomSheet>
      )}
      {panel === "help" && (
        <BottomSheet title="Aide et application" onClose={close}>
          <nav aria-label="Aide et application">
            <QuietRow href="/installer" icon={PhoneIcon} title="Installer sur l’écran d’accueil" />
            <QuietRow href="/retour?depuis=/preferences" icon={PenIcon} title="Envoyer un retour" />
            <QuietRow href="/confidentialite" icon={InfoIcon} title="Confidentialité" />
          </nav>
        </BottomSheet>
      )}
    </div>
  );
}

function SavedAtOnce() {
  return (
    <p className="flex items-center gap-2 text-sm text-ink-soft">
      <CheckIcon width={16} height={16} className="shrink-0" /> Chaque changement est enregistré tout de suite.
    </p>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 text-[13px] font-bold text-[var(--accent)]">{title}</h2>
      <div className="divide-y divide-line rounded-[20px] border border-line bg-surface px-3.5">{children}</div>
    </section>
  );
}

function Line(props: { icon: ComponentType<SVGProps<SVGSVGElement>>; title: string; hint: string; onClick: () => void }) {
  return <ActionRow {...props} />;
}
