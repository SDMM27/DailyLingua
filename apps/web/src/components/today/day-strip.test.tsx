// @vitest-environment jsdom
import { loadMessages } from "@dailylingua/i18n";
import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DayStrip } from "./day-strip";

const messages = await loadMessages("fr");

function show(props: Partial<Parameters<typeof DayStrip>[0]> = {}) {
  return render(
    <NextIntlClientProvider locale="fr" messages={messages} timeZone="Europe/Paris">
      <DayStrip userId="u1" day="2026-11-30" xp={40} target={100} showValue ring streak={{ current: 3, mode: "daily" }} animate={false} {...props} />
    </NextIntlClientProvider>,
  );
}

// Node ships its own `localStorage` global, which hides the one of jsdom: a plain one is the same for the code.
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) });
});

describe("DayStrip", () => {
  it("shows the goal and the streak at the top", () => {
    show();
    expect(screen.getByRole("progressbar", { name: "Objectif du jour : 40 sur 100 XP" })).toBeTruthy();
    expect(screen.getByText("40 / 100 XP")).toBeTruthy();
    expect(screen.getByText("Série")).toBeTruthy();
    expect(screen.getByText(/jours$/)).toBeTruthy();
  });

  it("says something positive at a streak of zero", () => {
    show({ streak: { current: 0, mode: "daily" } });
    expect(screen.getByText("Commence ta série aujourd’hui")).toBeTruthy();
  });

  it("shows no streak when it is off, and no ring when it is off", () => {
    show({ streak: null, ring: false });
    expect(screen.queryByText("Série")).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("remembers what it showed", () => {
    show();
    expect(JSON.parse(store.get("dl.seen.u1.goal")!)).toEqual({ day: "2026-11-30", xp: 40 });
    expect(JSON.parse(store.get("dl.seen.u1.streak")!)).toBe(3);
  });
});
