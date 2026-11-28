// @vitest-environment jsdom
import { NextIntlClientProvider } from "next-intl";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import fr from "../../../../../packages/i18n/messages/fr.json";
import { WordCard, type WordCardState } from "./word-card";

function renderCard(overrides: { state?: WordCardState; paused?: boolean } = {}) {
  return render(
    <NextIntlClientProvider locale="fr" messages={fr}>
      <ul>
        <WordCard
          id="w1"
          term="la stazione"
          translation="la gare"
          example="Dov’è la stazione ?"
          state={overrides.state ?? "learning"}
          language="it"
          paused={overrides.paused ?? false}
          editHref="/library/words?edit=w1"
        />
      </ul>
    </NextIntlClientProvider>,
  );
}

describe("WordCard", () => {
  it("hides the translation and the example until the face is pressed, and says so with aria-expanded", async () => {
    renderCard();
    const face = screen.getByRole("button", { name: /la stazione/ });
    expect(face.getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("la gare").closest("[hidden]")).not.toBeNull();

    await userEvent.click(face);
    expect(face.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("la gare").closest("[hidden]")).toBeNull();
    expect(screen.getByText("Dov’è la stazione ?")).toBeTruthy();

    await userEvent.click(face);
    expect(face.getAttribute("aria-expanded")).toBe("false");
  });

  it("names the status of the word for a screen reader, never by colour alone", () => {
    for (const [state, label] of [["new", "Nouveau"], ["review", "En cours"], ["known", "Connu"]] as const) {
      const { unmount } = renderCard({ state });
      expect(screen.getByRole("img", { name: label })).toBeTruthy();
      unmount();
    }
  });

  it("has a separate edit link below the face", () => {
    renderCard();
    const edit = screen.getByRole("link", { name: "Modifier le mot la stazione" });
    expect(edit.getAttribute("href")).toBe("/library/words?edit=w1");
  });

  it("dims a word of a paused list and says so", () => {
    renderCard({ paused: true });
    expect(screen.getByText("Liste en pause")).toBeTruthy();
    expect(screen.getByRole("listitem").className).toContain("opacity-60");
  });

  it("shows no paused label for a word of an active list", () => {
    renderCard();
    expect(screen.queryByText("Liste en pause")).toBeNull();
  });
});
