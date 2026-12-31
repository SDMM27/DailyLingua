// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WeekTopicChoice } from "./week-topic-choice";

const { setWeekTopic, router } = vi.hoisted(() => ({ setWeekTopic: vi.fn(), router: { push: vi.fn(), refresh: vi.fn() } }));
vi.mock("@/app/actions/week-topic", () => ({ setWeekTopic }));
vi.mock("next/navigation", async (original) => ({ ...(await original<object>()), useRouter: () => router }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const show = (props: Partial<Parameters<typeof WeekTopicChoice>[0]> = {}) =>
  render(<WeekTopicChoice language="ru" interests={["sport", "cinéma"]} current="sport" next="/mission?langue=ru" skip="/mission?langue=ru&sujet=plus-tard" questReady={false} {...props} />);

describe("WeekTopicChoice", () => {
  it("saves the subject, then goes on", async () => {
    setWeekTopic.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    show();
    expect((screen.getByRole("radio", { name: "Sport" }) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole("radio", { name: "Cinéma" }));
    await user.click(screen.getByRole("button", { name: "C’est parti" }));
    expect(setWeekTopic).toHaveBeenCalledWith({ language: "ru", topic: "cinéma" });
    expect(router.push).toHaveBeenCalledWith("/mission?langue=ru");
  });

  it("goes back to the language asked before", async () => {
    show({ language: "it", back: "/sujet?langue=ru&pour=ru" });
    await userEvent.setup().click(screen.getByRole("button", { name: "Étape précédente" }));
    expect(router.push).toHaveBeenCalledWith("/sujet?langue=ru&pour=ru");
  });

  it("offers a surprise", async () => {
    setWeekTopic.mockResolvedValue({ ok: true });
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("radio", { name: /Surprends-moi/ }));
    await user.click(screen.getByRole("button", { name: "C’est parti" }));
    expect(setWeekTopic).toHaveBeenCalledWith({ language: "ru", topic: null });
  });

  it("stays, and lets the learner go on without a subject, when the choice is not saved", async () => {
    setWeekTopic.mockResolvedValue({ ok: false, error: "Réessaie." });
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole("button", { name: "C’est parti" }));
    expect(screen.getByRole("alert").textContent).toContain("Réessaie.");
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Continuer sans choisir" }).getAttribute("href")).toBe("/mission?langue=ru&sujet=plus-tard");
  });
});
