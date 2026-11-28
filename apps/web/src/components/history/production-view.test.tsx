// @vitest-environment jsdom
import { NextIntlClientProvider } from "next-intl";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { StoredWritingFeedback } from "@dailylingua/schemas";
import { describe, expect, it } from "vitest";
import fr from "../../../../../packages/i18n/messages/fr.json";
import { ProductionView } from "./production-view";

const criterion = { score: 3, comment: "Correct." };
const stored: StoredWritingFeedback = {
  feedback: {
    scores: { grammar: criterion, vocabulary: criterion, register: criterion, coherence: criterion },
    corrections: [{ original: "Ho andato", corrected: "Sono andato", explanation: "Andare prend essere.", category: "verb" }],
    strength: "Texte clair.",
    nativeVersion: "Sono andato a casa.",
  },
  detectedLanguage: "it",
  sentences: [],
};

const show = (value: StoredWritingFeedback | null) => render(
  <NextIntlClientProvider locale="fr" messages={fr}>
    <ProductionView text="Ho andato a casa." language="it" explanationLanguage="fr" stored={value} />
  </NextIntlClientProvider>,
);

describe("ProductionView", () => {
  it("shows « Corrigé » first on a phone and switches with aria-pressed", async () => {
    show(stored);
    const corrected = screen.getByRole("button", { name: "Corrigé" });
    const mine = screen.getByRole("button", { name: "Mon texte" });
    expect(corrected.getAttribute("aria-pressed")).toBe("true");
    expect(mine.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("region", { name: "Corrigé" }).className).toMatch(/\bblock\b/);
    expect(screen.getByRole("region", { name: "Mon texte" }).className).toMatch(/\bhidden\b/);

    await userEvent.click(mine);
    expect(mine.getAttribute("aria-pressed")).toBe("true");
    expect(corrected.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("region", { name: "Mon texte" }).className).toMatch(/\bblock\b/);
    expect(screen.getByRole("region", { name: "Corrigé" }).className).toMatch(/\bhidden\b/);
  });

  it("marks the corrections with del and ins, not colour alone, and lists the reasons", () => {
    const { container } = show(stored);
    expect(container.querySelector("section[aria-labelledby=production-mine] del")?.textContent).toBe("Ho andato");
    expect(container.querySelector("section[aria-labelledby=production-corrected] ins")?.textContent).toBe("Sono andato");
    expect(screen.getByRole("heading", { name: "Pourquoi" })).toBeTruthy();
    expect(screen.getByText("Andare prend essere.")).toBeTruthy();
  });

  it("shows only the text, with no toggle, when there is no correction yet", () => {
    const { container } = show(null);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText("Pas encore de correction pour ce texte.")).toBeTruthy();
    expect(container.querySelector("del, ins")).toBeNull();
    expect(screen.getByText("Ho andato a casa.")).toBeTruthy();
  });

  it("shows the correction of the old app, labelled, when it is the only one", () => {
    const { container } = render(
      <NextIntlClientProvider locale="fr" messages={fr}>
        <ProductionView text="Ho andato a casa." language="it" stored={null} legacy={{
          strength: "Texte clair.",
          nativeVersion: "Sono andato a casa.",
          remarks: [{ original: "Ho andato", corrected: "Sono andato", explanation: "<b>Andare</b> prend essere." }],
          scores: [{ criterion: "grammar", score: 3, comment: "Correct." }],
        }} />
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("heading", { name: "Correction de l’ancienne appli" })).toBeTruthy();
    expect(screen.getByText("Sono andato a casa.")).toBeTruthy();
    expect(container.querySelector("li del")?.textContent).toBe("Ho andato");
    expect(container.querySelector("li ins")?.textContent).toBe("Sono andato");
    expect(screen.getByText("<b>Andare</b> prend essere.")).toBeTruthy();
    expect(container.querySelector("b")).toBeNull();
    expect(screen.queryByText("Pas encore de correction pour ce texte.")).toBeNull();
  });
});
