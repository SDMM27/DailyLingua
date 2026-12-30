// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LessonIdea } from "@/lib/schemas/passion";
import { IdeaList } from "./idea-list";
import { PassionShelf } from "./passion-shelf";

const { push, refresh, addPassion, updatePassion, removePassion } = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  addPassion: vi.fn(),
  updatePassion: vi.fn(),
  removePassion: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }), unstable_isUnrecognizedActionError: () => false }));
vi.mock("@/app/actions/passions", () => ({ addPassion, updatePassion, removePassion }));

const LESSON = "5f0c1f0e-0000-4000-8000-000000000001";
const PASSIONS = [
  { id: "7a55109e-0000-4000-8000-000000000001", label: "Napoléon" },
  { id: "7a55109e-0000-4000-8000-000000000002", label: "Cuisine" },
];
const idea = (subject: string, surprise = false): LessonIdea => ({ title: `Titolo ${subject}`, subject, passion: "Napoléon", surprise });

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("PassionShelf", () => {
  it("adds a passion", async () => {
    addPassion.mockResolvedValue({ ok: true, data: { id: LESSON, label: "Les pieuvres" } });
    render(<PassionShelf initial={PASSIONS} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une passion" }));
    fireEvent.change(screen.getByLabelText(/Je pourrais regarder/), { target: { value: " Les pieuvres " } });
    fireEvent.click(screen.getByRole("button", { name: "Poser sur l’étagère" }));
    expect(await screen.findByRole("button", { name: "Les pieuvres" })).toBeTruthy();
    expect(addPassion).toHaveBeenCalledWith({ label: "Les pieuvres" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("turns a broad passion into a precise one", async () => {
    updatePassion.mockResolvedValue({ ok: true });
    render(<PassionShelf initial={PASSIONS} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: /Cuisine.*Préciser/ }));
    fireEvent.click(screen.getByRole("button", { name: "La cuisine de rue" }));
    expect(await screen.findByRole("button", { name: "La cuisine de rue" })).toBeTruthy();
    expect(updatePassion).toHaveBeenCalledWith({ id: PASSIONS[1].id, label: "La cuisine de rue" });
  });

  it("removes a passion and can put it back", async () => {
    removePassion.mockResolvedValue({ ok: true });
    addPassion.mockResolvedValue({ ok: true, data: PASSIONS[0] });
    render(<PassionShelf initial={PASSIONS} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Napoléon" }));
    fireEvent.click(screen.getByRole("button", { name: "Retirer de l’étagère" }));
    fireEvent.click(await screen.findByRole("button", { name: "Annuler" }));
    expect(await screen.findByRole("button", { name: "Napoléon" })).toBeTruthy();
  });

  it("keeps the sheet open with the message when saving fails", async () => {
    addPassion.mockResolvedValue({ ok: false, error: "Déjà là." });
    render(<PassionShelf initial={[]} canEdit />);
    fireEvent.click(screen.getByRole("button", { name: "Ajouter une passion" }));
    fireEvent.change(screen.getByLabelText(/Je pourrais regarder/), { target: { value: "Napoléon" } });
    fireEvent.click(screen.getByRole("button", { name: "Poser sur l’étagère" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Déjà là.");
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByText("Déjà là.")).toBeNull();
  });
});

describe("IdeaList", () => {
  it("looks for ideas once when there are none", async () => {
    const fetchMock = vi.fn(async () => Response.json({ status: "ready", ideas: [idea("Elbe"), idea("Balzac", true)] }));
    vi.stubGlobal("fetch", fetchMock);
    render(<IdeaList language="it" initial={null} lessons={{}} canCreate />);
    expect(screen.getByRole("status").textContent).toContain("Je feuillette ton étagère");
    expect(await screen.findByText("Titolo Elbe")).toBeTruthy();
    expect(screen.getByText(/^Surprise/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/lesson-ideas", expect.objectContaining({ body: JSON.stringify({ language: "it", more: false }) }));
    expect(refresh).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "D’autres histoires" }));
    expect(fetchMock).toHaveBeenLastCalledWith("/api/lesson-ideas", expect.objectContaining({ body: JSON.stringify({ language: "it", more: true }) }));
    await screen.findByText("Titolo Elbe");
  });

  it("starts the lesson of an idea, and links to one that exists", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ status: "started", id: LESSON })));
    render(<IdeaList language="it" initial={[idea("Elbe"), idea("Pompéi")]} lessons={{ Pompéi: "old" }} canCreate />);
    expect(screen.getByRole("link", { name: /Pompéi/ }).getAttribute("href")).toBe("/lecon/old");
    fireEvent.click(screen.getByRole("button", { name: /Elbe/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/lecon/${LESSON}`));
  });

  it("says why there is no idea and lets the learner retry", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ status: "unavailable" })));
    render(<IdeaList language="it" initial={null} lessons={{}} canCreate />);
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("Réessaie");
  });
});
