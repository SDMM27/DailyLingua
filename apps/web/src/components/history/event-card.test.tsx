// @vitest-environment jsdom
import { NextIntlClientProvider } from "next-intl";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import fr from "../../../../../packages/i18n/messages/fr.json";
import { EventCard } from "./event-card";
import type { HistoryEvent } from "@/lib/history";

const show = (event: HistoryEvent) => render(
  <NextIntlClientProvider locale="fr" messages={fr}><EventCard event={event} unitTitle="Se présenter" meta="italien" /></NextIntlClientProvider>,
);

describe("EventCard", () => {
  it("links only a production, to its detail", () => {
    const view = show({ kind: "production", id: "p1", language: "it", text: "Ho andato a casa." });
    expect(screen.getByRole("link").getAttribute("href")).toBe("/history/productions/p1");
    expect(screen.getByText("Production")).toBeTruthy();
    view.unmount();
    show({ kind: "review", count: 3 });
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Révision")).toBeTruthy();
    expect(screen.getByText("3 mots révisés")).toBeTruthy();
  });

  it("titles a unit with its name", () => {
    show({ kind: "unit", unitId: "it-a1-01", language: "it" });
    expect(screen.getByText("Unité réussie : Se présenter")).toBeTruthy();
  });
});
