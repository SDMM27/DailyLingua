import { describe, expect, it } from "vitest";
import { NAV_ITEMS, hidesNavigation, isActive } from "./nav-items";

const activeTabs = (pathname: string) => NAV_ITEMS.filter((item) => isActive(pathname, item)).map((item) => item.label);

describe("navigation", () => {
  it.each([
    ["/", "Aujourd'hui"],
    ["/mission", "Aujourd'hui"],
    ["/chemin", "Chemin"],
    ["/alphabet", "Chemin"],
    ["/niveau/it", "Chemin"],
    ["/lire/sources", "Explorer"],
    ["/lecon", "Explorer"],
    ["/passions", "Explorer"],
    ["/moi", "Moi"],
    ["/vocabulaire", "Moi"],
    ["/preferences", "Moi"],
  ])("lights exactly one tab on %s", (pathname, label) => {
    expect(activeTabs(pathname)).toEqual([label]);
  });

  it("does not mistake a longer name for a section", () => {
    expect(activeTabs("/missions")).toEqual([]);
  });

  it("hides the tabs before the app and in a lesson, not on the path", () => {
    for (const path of ["/connexion", "/bienvenue", "/decouvrir", "/parcours/it/it-a1-02-cafe"]) expect(hidesNavigation(path)).toBe(true);
    for (const path of ["/", "/chemin", "/moi"]) expect(hidesNavigation(path)).toBe(false);
  });
});
