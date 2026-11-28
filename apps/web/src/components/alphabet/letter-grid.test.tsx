// @vitest-environment jsdom
import { loadMessages } from "@dailylingua/i18n";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { LetterGrid, type GridLetter } from "./letter-grid";

const messages = await loadMessages("fr");
const letter = (patch: Partial<GridLetter> & { key: string }): GridLetter => ({
  upper: patch.key.toUpperCase(), lower: patch.key, shown: patch.key.toUpperCase(), name: "nom", latin: "zh", soundFr: "comme le j de « jour »",
  example: { word: "мотив", translation: "motif" }, seen: false, ...patch,
});
const show = (letters: GridLetter[]) => render(
  <NextIntlClientProvider locale="fr" messages={messages}>
    <LetterGrid letters={letters} language="ru" />
  </NextIntlClientProvider>,
);

describe("LetterGrid", () => {
  it("names every tile with its letter, its reading and whether it was seen", () => {
    show([letter({ key: "ж", upper: "Ж", seen: true }), letter({ key: "щ", upper: "Щ", latin: "shch" })]);
    expect(screen.getByRole("button", { name: "Lettre Ж, se prononce zh, vue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Lettre Щ, se prononce shch, pas encore vue" })).toBeTruthy();
  });

  it("is a 5-column grid on the phone and 8 from lg", () => {
    show([letter({ key: "a" })]);
    const grid = screen.getByRole("list", { name: "Lettres de l’alphabet" });
    expect(grid.className).toContain("grid-cols-5");
    expect(grid.className).toContain("lg:grid-cols-8");
  });

  it("shows the letter of a seen tile and « ? » on a new one", () => {
    show([letter({ key: "ж", upper: "Ж", seen: true }), letter({ key: "щ", upper: "Щ" })]);
    const [seen, unseen] = screen.getAllByRole("button");
    expect(within(seen!).getByText("Ж").getAttribute("lang")).toBe("ru");
    expect(within(unseen!).getByText("?")).toBeTruthy();
    expect(unseen!.className).toContain("border-dashed");
  });

  it("opens a dialog with the letter, its sound and an example, and gives the focus back to the tile on close", async () => {
    const user = userEvent.setup();
    show([letter({ key: "ж", upper: "Ж" })]);
    const tile = screen.getByRole("button", { name: /Lettre Ж/ });
    await user.click(tile);
    const dialog = screen.getByRole("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(within(dialog).getByText("мотив")).toBeTruthy();
    expect(within(dialog).getByText("comme le j de « jour »")).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(tile);
  });
});
