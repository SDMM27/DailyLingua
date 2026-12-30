// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FirstContact } from "./first-contact";

vi.mock("@/components/auth/guest-trial-form", () => ({ GuestTrialForm: ({ language }: { language?: string }) => <p>essai:{language}</p> }));

beforeEach(() => {
  window.scrollTo = vi.fn();
});
afterEach(cleanup);

const setup = () => {
  render(<FirstContact supabaseUrl="http://localhost" supabaseKey="key" />);
  return userEvent.setup();
};
const click = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getAllByRole("button", { name }).find((b) => !b.hasAttribute("disabled"))!);

describe("FirstContact", () => {
  it("asks for nothing before the first sentence, then carries the language to the trial", async () => {
    const user = setup();
    await click(user, "Espagnol");
    expect(screen.queryByText(/^essai:/)).toBeNull();
    await click(user, "Essayer en une minute");
    for (const word of ["Un", "café", "y", "un", "cruasán", "por", "favor"]) await click(user, word);
    await click(user, "Vérifier");
    await click(user, "Continuer");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Ta première commande !");
    expect(screen.getByText("essai:es")).toBeTruthy();
  });

  it("says so when the first scene is in another language", async () => {
    const user = setup();
    await click(user, "Voir les 19 langues");
    await click(user, "Suédois");
    await click(user, "Essayer en une minute");
    expect(screen.getByText(/Cette première scène est en italien/).textContent).toContain("suédois");
  });

  it("lets someone who knows the basics skip the sentence", async () => {
    const user = setup();
    await click(user, "J’ai déjà des bases");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Commence avec tes bases en italien");
    expect(screen.getByText("essai:it")).toBeTruthy();
  });
});
