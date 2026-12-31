import type { ReactNode } from "react";
import { CheckIcon, PlusIcon } from "@/components/icons";
import { ActionRow, Chips, chipClass, FIELD, Fold, QUIET_LINK, SELECT } from "@/components/voyage/notebook";
import {
  CONTENT_TYPE_LABELS,
  DIFFICULTY_LABELS,
  LANGUAGE_PURPOSE_LABELS,
  WEEKDAY_INITIALS,
  WEEKDAY_NAMES,
  WEEKDAY_SHORT_NAMES,
} from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import { ALL_WEEKDAYS, busiestDayMinutes, minutesOnWeekday } from "@/lib/domain/schedule";
import {
  MAX_DAILY_MINUTES,
  MINUTES_STEP,
  MIN_LANGUAGE_MINUTES,
  presetMinutes,
  totalMinutes,
  type MinutesPreset,
} from "@/lib/domain/time-budget";
import { CEFR_LEVELS, CONTENT_TYPES, type CefrLevel, type Language } from "@/lib/schemas/common";
import {
  DIFFICULTY_MODES,
  LANGUAGE_PURPOSES,
  TOPICS,
  type DifficultyMode,
  type LanguageGoal,
  type LanguagePurpose,
} from "@/lib/schemas/preferences";

/** The content of the settings' small screens: each edits the draft held by `SettingsView`. */

const MAX_LANGUAGES = 4;
const ADDED_LANGUAGE_MINUTES = 15;

const name = (language: Language) => languageInfo(language).nameFr;

/** A language just added: a short session every day, the first language's tastes. */
export function newGoal(language: Language, first: LanguageGoal): LanguageGoal {
  return {
    language,
    level: "A2",
    targetLevel: "B1",
    focus: "",
    purpose: "general",
    weight: ADDED_LANGUAGE_MINUTES,
    days: [...ALL_WEEKDAYS],
    topics: first.topics,
    contentTypes: first.contentTypes,
  };
}

/** The followers with the first language's topics and formats. */
export function withSharedTastes(goals: LanguageGoal[], followers: readonly Language[]): LanguageGoal[] {
  const [first] = goals;
  return goals.map((g) => (g !== first && followers.includes(g.language) ? { ...g, topics: first.topics, contentTypes: first.contentTypes } : g));
}

function toggleIn<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-semibold">{label}</p>
      {children}
    </div>
  );
}

/** Which language the screen is about; hidden when there is only one. */
function LanguagePicker({ goals, value, onPick }: { goals: LanguageGoal[]; value: Language; onPick: (language: Language) => void }) {
  if (goals.length < 2) return null;
  return <Chips label="Langue réglée" options={goals.map((g) => ({ value: g.language, label: name(g.language) }))} value={value} onChange={onPick} />;
}

export function LanguagesPanel({
  goals,
  canAdd,
  onPick,
  onAdd,
}: {
  goals: LanguageGoal[];
  canAdd: boolean;
  onPick: (language: Language) => void;
  onAdd: () => void;
}) {
  return (
    <div className="divide-y divide-line">
      {goals.map((g) => (
        <ActionRow
          key={g.language}
          title={name(g.language)}
          hint={`${g.level}, objectif ${g.targetLevel}, ${LANGUAGE_PURPOSE_LABELS[g.purpose].title.toLowerCase()}`}
          onClick={() => onPick(g.language)}
        />
      ))}
      {canAdd && goals.length < MAX_LANGUAGES && <ActionRow icon={PlusIcon} title="Ajouter une langue" hint={`${MAX_LANGUAGES} au maximum`} onClick={onAdd} />}
    </div>
  );
}

export function LanguagePanel({
  goal,
  hasSources,
  onChange,
}: {
  goal: LanguageGoal;
  hasSources: boolean;
  onChange: (change: Partial<LanguageGoal>) => void;
}) {
  const level = (label: string, key: "level" | "targetLevel") => (
    <Field label={label}>
      <select value={goal[key]} onChange={(e) => onChange({ [key]: e.target.value as CefrLevel })} className={SELECT}>
        {CEFR_LEVELS.map((l) => (
          <option key={l} value={l}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
  return (
    <div className="space-y-4">
      {!hasSources && (
        <p className="rounded-2xl bg-surface-sunk px-4 py-3 text-sm">
          Plus aucune source de contenus n’est disponible pour cette langue : les quêtes ne pourront pas en proposer. Tu peux la garder ou la retirer.
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {level("Niveau actuel", "level")}
        {level("Objectif", "targetLevel")}
      </div>
      <Field label="Usage">
        <select value={goal.purpose} onChange={(e) => onChange({ purpose: e.target.value as LanguagePurpose })} className={SELECT}>
          {LANGUAGE_PURPOSES.map((purpose) => (
            <option key={purpose} value={purpose}>
              {LANGUAGE_PURPOSE_LABELS[purpose].title} : {LANGUAGE_PURPOSE_LABELS[purpose].hint}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Ce que je veux travailler">
        <input value={goal.focus} onChange={(e) => onChange({ focus: e.target.value })} className={FIELD} />
      </Field>
    </div>
  );
}

export function AddLanguagePanel({ languages, onAdd }: { languages: Language[]; onAdd: (language: Language) => void }) {
  const sorted = [...languages].sort((a, b) => name(a).localeCompare(name(b), "fr"));
  return (
    <div>
      <p className="text-sm text-ink-soft">
        Elle démarre au niveau A2, {ADDED_LANGUAGE_MINUTES} min par jour. Tu règles le reste juste après.
      </p>
      <div className="divide-y divide-line">
        {sorted.map((language) => (
          <ActionRow key={language} title={name(language)} onClick={() => onAdd(language)} trailing={<PlusIcon width={20} height={20} className="text-muted" />} />
        ))}
      </div>
    </div>
  );
}

export function TimePanel({
  goals,
  goal,
  onPick,
  onChange,
  onChangeAll,
}: {
  goals: LanguageGoal[];
  goal: LanguageGoal;
  onPick: (language: Language) => void;
  onChange: (change: Partial<LanguageGoal>) => void;
  onChangeAll: (goals: LanguageGoal[]) => void;
}) {
  const busiest = busiestDayMinutes(goals);
  const uniform = ALL_WEEKDAYS.every((d) => minutesOnWeekday(goals, d) === busiest);
  const applyPreset = (preset: MinutesPreset) => {
    const shares = presetMinutes(totalMinutes(goals), goals.map((g) => g.language), preset);
    onChangeAll(goals.map((g) => ({ ...g, weight: shares.find((s) => s.language === g.language)?.minutes ?? g.weight })));
  };
  const step = "grid size-13 place-items-center rounded-full border-2 border-line text-[22px] leading-none disabled:opacity-30";
  return (
    <>
      <LanguagePicker goals={goals} value={goal.language} onPick={onPick} />
      <Group label="Minutes par jour">
        <div role="group" aria-label={`Minutes par jour ${name(goal.language)}`} className="flex items-center justify-between gap-2">
          <button
            type="button"
            className={step}
            disabled={goal.weight <= MIN_LANGUAGE_MINUTES}
            onClick={() => onChange({ weight: Math.max(MIN_LANGUAGE_MINUTES, goal.weight - MINUTES_STEP) })}
            aria-label="Diminuer"
          >
            −
          </button>
          <span aria-live="polite" className="font-serif text-[28px] font-semibold tabular-nums">
            {goal.weight} min
          </span>
          <button
            type="button"
            className={step}
            disabled={goal.weight >= MAX_DAILY_MINUTES}
            onClick={() => onChange({ weight: Math.min(MAX_DAILY_MINUTES, goal.weight + MINUTES_STEP) })}
            aria-label="Augmenter"
          >
            +
          </button>
        </div>
      </Group>
      <Group label="Jours travaillés">
        <div role="group" aria-label={`Jours travaillés ${name(goal.language)}`} className="grid grid-cols-7 gap-1">
          {ALL_WEEKDAYS.map((day) => {
            const active = goal.days.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                aria-label={WEEKDAY_NAMES[day - 1]}
                // The last checked day cannot be removed: a language needs at least one day.
                disabled={active && goal.days.length === 1}
                onClick={() => onChange({ days: ALL_WEEKDAYS.filter((d) => (d === day ? !active : goal.days.includes(d))) })}
                className={`min-h-11 min-w-0 rounded-xl border text-[15px] disabled:opacity-60 ${active ? "border-ink bg-ink text-paper" : "border-line bg-surface"}`}
              >
                {WEEKDAY_INITIALS[day - 1]}
              </button>
            );
          })}
        </div>
      </Group>
      {goals.length > 1 && (
        <Group label="Répartir entre mes langues">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => applyPreset("balanced")} className={chipClass(false)}>
              Équilibré
            </button>
            <button type="button" onClick={() => applyPreset("focus-first")} className={chipClass(false)}>
              Surtout {name(goals[0].language).toLowerCase()}
            </button>
          </div>
        </Group>
      )}
      <Fold summary={`Voir ma semaine : ${uniform ? "" : "au plus "}${busiest} min par jour`}>
        <ul aria-label="Semaine" className="space-y-1 text-sm text-ink-soft">
          {ALL_WEEKDAYS.map((day) => {
            const worked = goals.filter((g) => g.days.includes(day));
            return (
              <li key={day}>
                {WEEKDAY_SHORT_NAMES[day - 1]} :{" "}
                {worked.length === 0
                  ? "repos"
                  : `${worked.map((g) => `${name(g.language).toLowerCase()} ${g.weight} min`).join(", ")}`}
              </li>
            );
          })}
        </ul>
      </Fold>
    </>
  );
}

export function TastesPanel({
  goals,
  goal,
  follows,
  onPick,
  onChange,
  onFollow,
}: {
  goals: LanguageGoal[];
  goal: LanguageGoal;
  /** Copies the first language: nothing to choose. */
  follows: boolean;
  onPick: (language: Language) => void;
  onChange: (change: Partial<LanguageGoal>) => void;
  onFollow: (follow: boolean) => void;
}) {
  const isFirst = goal === goals[0];
  const toggles = <T extends string>(label: string, options: readonly T[], text: (value: T) => string, selected: readonly T[], onToggle: (value: T) => void) => (
    <Group label={label}>
      <div role="group" aria-label={`${label} ${name(goal.language)}`} className="flex flex-wrap gap-2">
        {options.map((value) => (
          <button key={value} type="button" aria-pressed={selected.includes(value)} onClick={() => onToggle(value)} className={`${chipClass(selected.includes(value))} first-letter:uppercase`}>
            {text(value)}
          </button>
        ))}
      </div>
    </Group>
  );
  return (
    <>
      <LanguagePicker goals={goals} value={goal.language} onPick={onPick} />
      {!isFirst && (
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" checked={follows} onChange={(e) => onFollow(e.target.checked)} className="size-6 shrink-0 accent-[var(--ink)]" />
          Mêmes sujets et formats que {name(goals[0].language).toLowerCase()}
        </label>
      )}
      {(isFirst || !follows) && (
        <>
          {toggles("Sujets favoris", TOPICS, (t) => t, goal.topics, (t) => onChange({ topics: toggleIn(goal.topics, t) }))}
          {toggles("Types de contenus", CONTENT_TYPES, (t) => CONTENT_TYPE_LABELS[t], goal.contentTypes, (t) => onChange({ contentTypes: toggleIn(goal.contentTypes, t) }))}
        </>
      )}
    </>
  );
}

export function DifficultyPanel({ value, onChange }: { value: DifficultyMode; onChange: (value: DifficultyMode) => void }) {
  return (
    <div role="radiogroup" aria-label="Difficulté souhaitée" className="divide-y divide-line">
      {DIFFICULTY_MODES.map((mode) => (
        <button key={mode} type="button" role="radio" aria-checked={value === mode} onClick={() => onChange(mode)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left">
          <span className="flex-1">
            <span className="block font-semibold">{DIFFICULTY_LABELS[mode].title}</span>
            <span className="block text-sm text-ink-soft">{DIFFICULTY_LABELS[mode].hint}</span>
          </span>
          {value === mode && <CheckIcon width={22} height={22} className="shrink-0" />}
        </button>
      ))}
    </div>
  );
}

export function QuestTimePanel({
  time,
  timeZone,
  device,
  onTime,
  onTimeZone,
}: {
  time: string;
  timeZone: string;
  /** The time zone of this device, once known. */
  device: string | null;
  onTime: (time: string) => void;
  onTimeZone: (timeZone: string) => void;
}) {
  return (
    <>
      <Field label="Prête chaque jour à">
        <input type="time" value={time} onChange={(e) => onTime(e.target.value)} className={FIELD} />
      </Field>
      <div>
        <p className="text-sm text-ink-soft">Fuseau horaire : {timeZone}</p>
        {device && device !== timeZone && (
          <button type="button" onClick={() => onTimeZone(device)} className={`${QUIET_LINK} ml-0 px-0`}>
            Utiliser celui de cet appareil ({device})
          </button>
        )}
      </div>
    </>
  );
}
