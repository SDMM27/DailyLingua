// @vitest-environment jsdom
import { StrictMode } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prepareTodayMission } from "@/app/actions/mission";
import { MissionPreparing } from "./mission-preparing";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/actions/mission", () => ({ prepareTodayMission: vi.fn() }));

const prepare = vi.mocked(prepareTodayMission);

beforeEach(() => {
  refresh.mockReset();
  prepare.mockReset();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("MissionPreparing", () => {
  it("asks the server once, even in StrictMode, then refreshes the page", async () => {
    prepare.mockResolvedValue({ ok: true, data: { status: "ready" } });
    render(
      <StrictMode>
        <MissionPreparing language="it" />
      </StrictMode>,
    );
    expect(screen.getByRole("status").textContent).toContain("Ta quête se prépare…");
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(prepare).toHaveBeenCalledOnce();
    expect(prepare).toHaveBeenCalledWith({});
  });

  it("asks again while another request is writing the mission", async () => {
    vi.useFakeTimers();
    prepare
      .mockResolvedValueOnce({ ok: true, data: { status: "pending" } })
      .mockResolvedValueOnce({ ok: true, data: { status: "ready" } });
    render(<MissionPreparing language="it" />);
    await act(() => vi.advanceTimersByTimeAsync(4000));
    expect(prepare).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("offers to try again after a failure", async () => {
    const user = userEvent.setup();
    prepare
      .mockResolvedValueOnce({ ok: true, data: { status: "failed" } })
      .mockResolvedValueOnce({ ok: true, data: { status: "ready" } });
    render(<MissionPreparing language="it" />);
    await user.click(await screen.findByRole("button", { name: "Réessayer" }));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(prepare).toHaveBeenCalledTimes(2);
  });

  it("shows the server's message when the action is refused", async () => {
    prepare.mockResolvedValue({ ok: false, error: "Choisis d’abord tes langues." });
    render(<MissionPreparing language="it" />);
    expect(await screen.findByText("Choisis d’abord tes langues.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
  });

  it("points to the reading list when there is no content yet", async () => {
    prepare.mockResolvedValue({ ok: true, data: { status: "no-content" } });
    render(<MissionPreparing language="it" />);
    const link = await screen.findByRole("link", { name: "Explorer en attendant" });
    expect(link.getAttribute("href")).toBe("/lire");
  });

  it("shows the rest day message with a link home when no language is worked today", async () => {
    prepare.mockResolvedValue({ ok: true, data: { status: "rest-day" } });
    render(<MissionPreparing language="it" />);
    expect(await screen.findByText(/c’est un jour de repos/)).toBeTruthy();
    expect(screen.getByText(/Les révisions restent disponibles/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir mon chemin" }).getAttribute("href")).toBe("/?langue=it");
    expect(prepare).toHaveBeenCalledTimes(1);
  });

  it("never writes the mission by itself when the picked content could not be loaded", () => {
    render(<MissionPreparing language="it" pickMissing />);
    expect(screen.getByText("Le contenu que tu as choisi n’a pas pu être chargé.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continuer sans ce contenu" }).getAttribute("href")).toBe("/mission?langue=it");
    expect(prepare).not.toHaveBeenCalled();
  });

  describe("with contents to choose from", () => {
    const proposals = [
      {
        language: "it" as const,
        act: "watch" as const,
        options: [
          { id: "c1", type: "article" as const, title: "La pausa caffè", sourceName: "Il Post", difficulty: "B1" as const, durationMinutes: 5, topics: [] },
          { id: "c2", type: "podcast" as const, title: "Buongiorno, come stai ?", sourceName: "Slow Italian", difficulty: "A2" as const, durationMinutes: 3, topics: [] },
        ],
      },
    ];

    it("waits for the learner, the first content recommended and selected", () => {
      render(<MissionPreparing language="it" proposals={proposals} />);
      expect(prepare).not.toHaveBeenCalled();
      expect(screen.getByText("Recommandé")).toBeTruthy();
      expect((screen.getByRole("radio", { name: /La pausa caffè/ }) as HTMLInputElement).checked).toBe(true);
    });

    it("writes the mission at once, a single time, on the contents chosen on the home page", async () => {
      prepare.mockResolvedValue({ ok: true, data: { status: "ready" } });
      render(<StrictMode><MissionPreparing language="it" proposals={proposals} autoStart /></StrictMode>);
      await vi.waitFor(() => expect(prepare).toHaveBeenCalledWith({ choices: { it: "c1" } }));
      expect(prepare).toHaveBeenCalledTimes(1);
    });

    it("asks again instead of starting when the content chosen on the home page is gone", () => {
      render(<MissionPreparing language="it" proposals={proposals} autoStart pickMissing />);
      expect(prepare).not.toHaveBeenCalled();
      expect(screen.getByText("Recommandé")).toBeTruthy();
    });

    it("says which content comes from the reading list", () => {
      render(<MissionPreparing language="it" proposals={[{ ...proposals[0], picked: true }]} />);
      expect(screen.getByText("Ton choix")).toBeTruthy();
      expect(screen.queryByText("Recommandé")).toBeNull();
    });

    it("says when the content picked in the reading list cannot be used", () => {
      render(<MissionPreparing language="it" proposals={proposals} pickMissing />);
      expect(screen.getByRole("status").textContent).toContain("Ce contenu ne peut pas servir aujourd’hui");
    });

    it("asks one language per screen, that of the quest first, and keeps the choices of the others for the reading list", async () => {
      prepare.mockResolvedValue({ ok: true, data: { status: "ready" } });
      const user = userEvent.setup();
      const es = { language: "es" as const, act: "watch" as const, options: proposals[0].options.map((o) => ({ ...o, id: `es-${o.id}`, title: `ES ${o.title}` })) };
      render(<MissionPreparing language="es" proposals={[proposals[0], es]} />);
      const more = () => screen.getByRole("link", { name: "Voir d’autres contenus" }).getAttribute("href");
      expect(more()).toBe("/lire?langue=es");
      await user.click(screen.getByRole("radio", { name: /ES Buongiorno/ }));
      await user.click(screen.getByRole("button", { name: "Continuer" }));
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Et pour ta quête en italien ?");
      expect(more()).toBe("/lire?langue=it&contenu=es-c2");
      await user.click(screen.getByRole("button", { name: "Étape précédente" }));
      expect((screen.getByRole("radio", { name: /ES Buongiorno/ }) as HTMLInputElement).checked).toBe(true);
      await user.click(screen.getByRole("button", { name: "Continuer" }));
      await user.click(screen.getByRole("button", { name: "Préparer ma quête" }));
      expect(prepare).toHaveBeenCalledWith({ choices: { it: "c1", es: "es-c2" } });
    });

    it("offers to choose again when the picked content is no longer available", async () => {
      const user = userEvent.setup();
      prepare.mockResolvedValue({ ok: true, data: { status: "choice-unavailable" } });
      render(<MissionPreparing language="it" proposals={proposals} />);
      await user.click(screen.getByRole("button", { name: /Préparer ma quête/ }));
      expect(await screen.findByText("Un contenu choisi n’est plus disponible.")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Choisir un autre contenu" })).toBeTruthy();
      expect(prepare).toHaveBeenCalledOnce();
    });

    it("prepares the mission on the picked content", async () => {
      const user = userEvent.setup();
      prepare.mockResolvedValue({ ok: true, data: { status: "ready" } });
      render(<MissionPreparing language="it" proposals={proposals} />);
      await user.click(screen.getByRole("radio", { name: /Buongiorno/ }));
      await user.click(screen.getByRole("button", { name: /Préparer ma quête/ }));
      expect(prepare).toHaveBeenCalledWith({ choices: { it: "c2" } });
      await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    });
  });
});
