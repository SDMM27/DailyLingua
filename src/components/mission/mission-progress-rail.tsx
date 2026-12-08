import { Card, Eyebrow, ProgressBar } from "@/components/ui/primitives";
import { ACTIVITY_LABELS } from "@/lib/domain/labels";
import { languageInfo } from "@/lib/domain/languages";
import { completedMinutes, missionMinutes } from "@/lib/domain/time-budget";
import type { Mission } from "@/lib/schemas/mission";

/**
 * The day's progress for the desktop side column: minutes done, a thin bar, then every step with a
 * line on its left (green when done, ink for the next one to do, faint for the rest).
 */
export function MissionProgressRail({ mission, done }: { mission: Mission; done: ReadonlySet<string> }) {
  const total = missionMinutes(mission);
  const doneMinutes = completedMinutes(mission, done);
  const steps = mission.sessions.flatMap((session) =>
    session.activities.map((activity) => ({ ...activity, language: session.language })),
  );
  const nextId = steps.find((step) => !done.has(step.id))?.id;
  return (
    <Card>
      <Eyebrow>
        {doneMinutes} / {total} min
      </Eyebrow>
      <ProgressBar value={doneMinutes / total} label="Progression de la mission" className="mt-3" barClassName="bg-success" />
      <ol className="mt-5">
        {steps.map((step) => {
          const state = done.has(step.id) ? "done" : step.id === nextId ? "next" : "todo";
          return (
            <li
              key={step.id}
              aria-current={state === "next" ? "step" : undefined}
              className={`border-l-2 py-2 pl-4 text-sm ${
                state === "done"
                  ? "border-success text-ink-soft"
                  : state === "next"
                    ? "border-ink font-semibold text-ink"
                    : "border-line text-muted"
              }`}
            >
              {languageInfo(step.language).nameFr} · {ACTIVITY_LABELS[step.kind].toLocaleLowerCase("fr")}
              <span className="font-normal text-muted">, {step.estimatedMinutes} min</span>
              {state === "done" && <span className="sr-only"> (fait)</span>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
