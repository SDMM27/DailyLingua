// @vitest-environment jsdom
import { createTranslator } from "next-intl";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import fr from "../../../../../packages/i18n/messages/fr.json";

vi.mock("next-intl/server", () => ({
  getTranslations: async (namespace: string) => createTranslator({ locale: "fr", messages: fr, namespace: namespace as "words" }),
}));
vi.mock("@/app/actions/words", () => ({ setListStateAction: async () => undefined }));

const { ListTiles } = await import("./list-tiles");

async function renderTiles(selected: string) {
  const lists = [
    { id: "a", name: "Voyage", active: true, count: 3 },
    { id: "b", name: "Cuisine", active: false, count: 2 },
  ];
  render(await ListTiles({ lists, selected, total: 5, hrefFor: (list) => `/library/words?list=${list}` }));
}

describe("ListTiles", () => {
  it("shows a paused list as a dashed tile labelled 'en pause' with a Réactiver button, not as a link", async () => {
    await renderTiles("all");
    expect(screen.getByText("en pause")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Réactiver" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Cuisine/ })).toBeNull();
    expect(screen.getByText("Cuisine").parentElement?.className).toContain("border-dashed");
  });

  it("links the active lists and marks the selected one", async () => {
    await renderTiles("a");
    expect(screen.getByRole("link", { name: /Voyage/ }).getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("link", { name: /Tous les mots/ }).getAttribute("href")).toBe("/library/words?list=all");
  });

  it("offers to pause the selected active list", async () => {
    await renderTiles("a");
    expect(screen.getByRole("button", { name: "Mettre en pause" })).toBeTruthy();
  });

  it("offers no pause button on the whole library", async () => {
    await renderTiles("all");
    expect(screen.queryByRole("button", { name: "Mettre en pause" })).toBeNull();
  });
});
