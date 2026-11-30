// @vitest-environment jsdom
import { loadMessages } from "@dailylingua/i18n";
import type { SessionPacket } from "@dailylingua/schemas";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useEffect } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TodayPathModel } from "@/lib/today/path-model";

let packet: SessionPacket | null = null;
vi.mock("@/components/pwa/event-sync-provider", () => ({ useEventSync: () => ({ readProgress: async () => undefined }) }));
vi.mock("@/lib/offline/online-status", () => ({ useOnlineStatus: () => true }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));
vi.mock("./session-prefetch", () => ({
  SessionPrefetch: ({ onPacket }: { onPacket(next: SessionPacket, ready: boolean): void }) => {
    useEffect(() => { if (packet) onPacket(packet, false); }, [onPacket]);
    return null;
  },
}));
vi.mock("./writing-feedback", () => ({ WritingFeedback: () => null }));

const { TodaySession } = await import("./today-session");
const messages = await loadMessages("fr");

const path: TodayPathModel = {
  unitId: "ru-u1",
  unitTitle: "Les lettres familières",
  unitHref: "/parcours/ru/ru-u1",
  bilan: null,
  lessons: [{ number: 1, status: "current" }, { number: 2, status: "todo" }, { number: 3, status: "todo" }],
  lessonMinutes: 3,
  started: false,
  currentLesson: 1,
  upcoming: [],
  warmup: null,
};

function makePacket(overrides: Partial<SessionPacket> = {}): SessionPacket {
  return {
    session: { id: "00000000-0000-4000-8000-000000000001", language: "ru", day: "2026-11-30", format: 15, kind: "daily", status: "planned", servedAt: "2026-11-30T07:00:00.000Z" },
    steps: [{ step: "wake", minutes: 3, required: true }],
    text: null, items: [], cards: [], errorOfTheDay: null,
    quotas: { writingFeedback: { used: 0, limit: 3 }, rewriteCheck: { used: 0, limit: 6 } },
    serverDay: "2026-11-30", timeZone: "Europe/Paris",
    ...overrides,
  } as SessionPacket;
}

function show(props: { path?: TodayPathModel | null; goalMet?: boolean } = {}) {
  return render(
    <NextIntlClientProvider locale="fr" messages={messages} timeZone="Europe/Paris">
      <TodaySession language="ru" timeZone="Europe/Paris" languageName="Russe" goal={null} detail={null} accentTolerance="lenient" animateSummary={false} prepareText={false} path={path} {...props}>
        <h1>Aujourd’hui</h1>
      </TodaySession>
    </NextIntlClientProvider>,
  );
}

beforeEach(() => { packet = null; });

/** Everything but the one action lives under « Plus ». */
function openMore() {
  fireEvent.click(screen.getByText("Plus"));
}

describe("TodaySession as a path", () => {
  it("leads a beginner with an empty packet to the path, never to an empty session", async () => {
    packet = makePacket();
    show();
    const action = await screen.findByRole("link", { name: "Commencer le parcours" });
    expect(action.getAttribute("href")).toBe("/parcours/ru/ru-u1");
    expect(screen.getByText("S’ouvre après la leçon 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Commencer la séance" })).toBeNull();
    // The current station is the unit, with its lesson; the one primary action is the only « Commencer ».
    const stations = screen.getByRole("list", { name: "Ton parcours du jour" });
    expect(stations.querySelector("[aria-current=step]")?.textContent).toContain("Les lettres familières");
    expect(stations.textContent).toContain("Leçon 1 sur 3");
    expect(screen.getAllByRole("link", { name: /^Commencer/ })).toHaveLength(1);
    expect(screen.getByText("Environ 3 min")).toBeTruthy();
  });

  it("offers the lesson while the packet is still loading", () => {
    show();
    expect(screen.getByRole("link", { name: "Commencer le parcours" })).toBeTruthy();
  });

  it("offers the session once the goal is met", async () => {
    packet = makePacket({ text: { id: "t1", title: "Un texte" } as SessionPacket["text"], items: [] });
    show({ goalMet: true });
    expect(await screen.findByRole("button", { name: "Commencer la séance" })).toBeTruthy();
  });

  it("keeps the session reachable while a lesson comes first, with the ring off", async () => {
    packet = makePacket({ text: { id: "t1", title: "Un texte" } as SessionPacket["text"] });
    show({ goalMet: false });
    expect(await screen.findByRole("link", { name: "Commencer le parcours" })).toBeTruthy();
    openMore();
    const quiet = screen.getByRole("button", { name: /^Commencer la séance/ });
    expect((quiet as HTMLButtonElement).disabled).toBe(false);
  });

  it("leads with the reviews when they are due, the lesson staying reachable", async () => {
    packet = makePacket({ cards: [{ id: "c1", state: "review", dueAt: "2026-11-30T06:00:00.000Z" }] as unknown as SessionPacket["cards"] });
    show();
    expect(await screen.findByRole("button", { name: "Commencer les révisions" })).toBeTruthy();
    // The number of cards is said once, next to the step, not again on the button.
    expect(screen.getAllByText("1 carte")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Les lettres familières/ }).getAttribute("href")).toBe("/parcours/ru/ru-u1");
  });

  it("falls back to the session of the day without a path", async () => {
    packet = makePacket({ text: { id: "t1", title: "Un texte" } as SessionPacket["text"] });
    show({ path: null });
    expect(await screen.findByRole("button", { name: "Commencer la séance" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Ton parcours du jour" })).toBeNull();
  });

  it("is done when the session is finished and the goal met", async () => {
    packet = makePacket({ session: { ...makePacket().session, status: "completed" } });
    show({ goalMet: true });
    expect(await screen.findByText("Tout est fait pour aujourd’hui")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Aller plus loin · leçon 1" })).toBeTruthy();
  });
});
