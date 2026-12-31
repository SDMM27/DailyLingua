import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import market from "@/components/voyage/covers/market.svg";
import ruin from "@/components/voyage/covers/ruin.svg";
import { PlaceArt, type Place } from "@/components/voyage/street-scene";
import type { ContentType } from "@/lib/schemas/common";
import type { WeekAct } from "@/lib/domain/week-plan";

/** The place where each act of the week happens. */
const ACT_SIGNS: Record<WeekAct, string> = {
  watch: "CINÉMA",
  listen: "RADIO",
  lesson: "LIBRAIRIE",
  rewatch: "THÉÂTRE",
  speak: "CAFÉ",
  free: "MARCHÉ",
  recall: "CHEZ TOI",
};

/** Without videos, there is no cinema on the street: the day is spent on what the learner reads or listens to. */
export function actSign(act: WeekAct, contentTypes: readonly ContentType[]): string {
  return (act === "watch" || act === "rewatch") && !contentTypes.includes("video") ? "KIOSQUE" : ACT_SIGNS[act];
}

export interface Stop extends Place {
  key: string;
  /** « Mardi », « Unité 3 ». */
  when: string;
  title: string;
  /** Opens under the title. */
  text?: string;
  href?: `/parcours/${string}`;
}

/** One place on each side of the road in turn. */
export function RoadStops({ stops }: { stops: readonly Stop[] }) {
  return (
    <ol className="mx-auto max-w-md px-4">
      {stops.map((stop) => {
        const done = stop.state === "done";
        const label = (
          <>
            <span className="block text-sm text-ink-soft">
              {stop.when}
              {done && " · fait"}
            </span>
            <span className="block font-serif text-[17px] leading-tight font-semibold">{stop.title}</span>
          </>
        );
        const card = "relative block w-full rounded-2xl border border-line bg-surface text-left";
        return (
          <li
            key={stop.key}
            className={`relative flex items-center gap-3.5 before:absolute before:inset-y-0 before:left-1/2 before:-ml-1 before:border-l-8 before:border-dotted before:border-[var(--road)] ${
              done ? "min-h-28" : "min-h-37"
            } ${stop.index % 2 ? "flex-row-reverse" : ""}`}
          >
            <div className="relative flex-1">
              <PlaceArt index={stop.index} sign={stop.sign} state={stop.state} className={`mx-auto ${done ? "h-22" : "h-30"}`} />
            </div>
            <div className="min-w-0 flex-1">
              {stop.href ? (
                <Link href={stop.href} className={`${card} px-4 py-3`}>
                  {label}
                </Link>
              ) : (
                <details className={card}>
                  <summary className="cursor-pointer list-none px-4 py-3 [&::-webkit-details-marker]:hidden">{label}</summary>
                  <p className="px-4 pb-3 text-sm leading-snug text-ink-soft">{stop.text}</p>
                </details>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function RoadHeading({ children }: { children: ReactNode }) {
  return <h2 className="pt-5 pb-3 text-center text-[15px] font-semibold text-ink-soft">{children}</h2>;
}

/** The week before or after this one: its subject only. */
export function WeekGate({ label, topic, side }: { label: string; topic: string; side: "past" | "next" }) {
  return (
    <div className="mx-auto max-w-md px-4 py-4">
      <div className="overflow-hidden rounded-3xl border border-line bg-surface">
        <div className="relative h-24">
          <Image src={side === "past" ? ruin : market} alt="" fill unoptimized className="object-cover" />
        </div>
        <p className="px-4 py-3">
          <span className="block text-sm text-ink-soft">{label}</span>
          <span className="block font-serif text-lg font-semibold">{topic}</span>
        </p>
      </div>
    </div>
  );
}
