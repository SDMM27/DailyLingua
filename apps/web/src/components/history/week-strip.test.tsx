// @vitest-environment jsdom
import { NextIntlClientProvider } from "next-intl";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import fr from "../../../../../packages/i18n/messages/fr.json";
import { WeekStrip } from "./week-strip";

const days = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"];

function show(overrides: { nextHref?: string | null; selected?: string } = {}) {
  return render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <WeekStrip
        days={days}
        selected={overrides.selected ?? "2026-11-27"}
        today="2026-11-28"
        active={new Set(["2026-11-27"])}
        hrefFor={(day) => `/history?day=${day}`}
        previousHref="/history?day=2026-11-22"
        nextHref={overrides.nextHref === undefined ? null : overrides.nextHref}
      />
    </NextIntlClientProvider>,
  );
}

describe("WeekStrip", () => {
  it("names each day with its weekday and whether it has activity, and marks the selected one", () => {
    show();
    const selected = screen.getByRole("link", { name: "vendredi 27, activité" });
    expect(selected.getAttribute("aria-current")).toBe("date");
    expect(selected.getAttribute("href")).toBe("/history?day=2026-11-27");
    const quiet = screen.getByRole("link", { name: "samedi 28, pas d’activité" });
    expect(quiet.getAttribute("aria-current")).toBeNull();
  });

  it("does not link a day after today", () => {
    show();
    expect(screen.queryByRole("link", { name: /dimanche 29/ })).toBeNull();
    expect(screen.getByLabelText("dimanche 29, pas d’activité")).toBeTruthy();
  });

  it("has a previous-week link, and a next-week link only when the week exists", () => {
    const view = show();
    expect(screen.getByRole("link", { name: "Semaine précédente" }).getAttribute("href")).toBe("/history?day=2026-11-22");
    expect(screen.queryByRole("link", { name: "Semaine suivante" })).toBeNull();
    view.unmount();
    show({ nextHref: "/history?day=2026-11-30" });
    expect(screen.getByRole("link", { name: "Semaine suivante" }).getAttribute("href")).toBe("/history?day=2026-11-30");
  });
});
