"use client";

import { useRouter } from "next/navigation";
import type { ReminderOffer } from "@/components/reminder/reminder-optin";
import { createContext, useContext, useMemo, type ReactNode } from "react";

/** What the unit page knows about the learner beyond the unit and its progress (the path map, the warm-up, the XP). */
export interface UnitExtras {
  /** Opens the path map (« Retour au parcours »); null without one. */
  openPath: (() => void) | null;
  /** The unit's station number on the map (rank among the visible units); null outside the unit page. */
  number: number | null;
  /** « Je connais déjà »: open straight on the test. */
  startAtTest: boolean;
  /** XP earned in this unit before this visit (server, `focus.*` lines of its attempts). */
  unitXp: number;
  /** Missed sentences of the last failed test to redo first; empty when there is no warm-up. */
  warmupItemIds: string[];
  /** Bilan only: the units its questions are drawn from, by id, with their station number and title. */
  sources: Record<string, { number: number; title: string }>;
  /** The goal and streak as the page read them, before this visit's XP; null when the ring and the streak are both off. */
  day: DayFacts | null;
  /** The reminder offered after a passed unit; null when it cannot be offered here. */
  reminder: ReminderOffer | null;
}

export interface DayFacts {
  /** XP of the day before this visit. */
  xp: number;
  /** XP of the daily goal; null when the ring is off. */
  target: number | null;
  /** Current streak; null when it is off. */
  streak: { current: number; mode: string } | null;
}

const NONE: UnitExtras = { openPath: null, number: null, startAtTest: false, unitXp: 0, warmupItemIds: [], sources: {}, day: null, reminder: null };
const NO_SOURCES: UnitExtras["sources"] = {};
const UnitExtrasContext = createContext<UnitExtras>(NONE);

export function UnitExtrasProvider({ value, children }: { value: Omit<UnitExtras, "openPath" | "sources" | "day" | "reminder"> & { pathHref: string; sources?: UnitExtras["sources"]; day?: DayFacts | null; reminder?: ReminderOffer | null }; children: ReactNode }) {
  const router = useRouter();
  const { pathHref, number, startAtTest, unitXp, warmupItemIds, sources = NO_SOURCES, day = null, reminder = null } = value;
  const extras = useMemo(() => ({ openPath: () => router.push(pathHref), number, startAtTest, unitXp, warmupItemIds, sources, day, reminder }), [router, pathHref, number, startAtTest, unitXp, warmupItemIds, sources, day, reminder]);
  return <UnitExtrasContext value={extras}>{children}</UnitExtrasContext>;
}

export function useUnitExtras(): UnitExtras {
  return useContext(UnitExtrasContext);
}
