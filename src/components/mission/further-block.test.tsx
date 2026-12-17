// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { MusicTrack } from "@/lib/schemas/music";
import { FurtherBlock } from "./further-block";

const saveMusicStyles = vi.hoisted(() => vi.fn());
vi.mock("@/app/actions/music", () => ({ saveMusicStyles }));

const catalog = vi.hoisted(() => ({ tracks: [] as MusicTrack[] }));
vi.mock("@/lib/content/music-catalog", () => ({
  get MUSIC_CATALOG() {
    return catalog.tracks;
  },
}));

const CHANNEL_ID = "UCabcdefghijklmnopqrstuv";
const ruTrack = (n: number): MusicTrack => ({
  language: "ru",
  style: "rock",
  artist: `Группа ${n}`,
  title: `Песня ${n}`,
  videoId: `rurockvid${String(n).padStart(2, "0")}`,
  channel: `Группа ${n}`,
  channelId: CHANNEL_ID,
});

const base = {
  languages: ["ru", "it"] as const,
  contents: { ru: <p>Contenus russes</p>, it: <p>Contenus italiens</p> },
  reviewsLeft: { ru: 4, it: 0 },
  today: "2026-12-17",
  persist: true,
};

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  catalog.tracks = [ruTrack(1), ruTrack(2), ruTrack(3)];
  saveMusicStyles.mockResolvedValue({ ok: true, data: undefined });
});

function details() {
  return screen.getByText("Pour aller plus loin").closest("details")!;
}

describe("FurtherBlock", () => {
  it("stays folded while the mission is not finished", () => {
    render(<FurtherBlock {...base} languages={[...base.languages]} finished={false} musicStyles={["rock"]} />);
    expect(details().open).toBe(false);
    expect(screen.queryByText("Mission terminée")).toBeNull();
  });

  it("opens once the mission is finished", () => {
    render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={["rock"]} />);
    expect(details().open).toBe(true);
    expect(screen.getByText("Mission terminée")).toBeTruthy();
  });

  it("shows each language's contents and the words still due", () => {
    render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={["rock"]} />);
    expect(screen.getByText("Contenus russes")).toBeTruthy();
    expect(screen.getByText("Contenus italiens")).toBeTruthy();
    const link = screen.getByRole("link", { name: /4 mots encore à revoir/ });
    expect(link.getAttribute("href")).toBe("/vocabulaire");
    expect(screen.getAllByRole("link", { name: /mots? encore à revoir/ })).toHaveLength(1);
  });

  it("shows the song of the day without loading YouTube before the tap", () => {
    const { container } = render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={["rock"]} />);
    expect(screen.getByText(/Chanson du jour/)).toBeTruthy();
    expect(container.querySelector("iframe")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Écouter la playlist/ }));
    const src = container.querySelector("iframe")!.getAttribute("src")!;
    expect(src).toContain("youtube-nocookie.com/embed/");
    expect(src).toMatch(/playlist=rurockvid\d\d,rurockvid\d\d/);
  });

  it("has no music card for a language without songs", () => {
    render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={["rock"]} />);
    expect(screen.getAllByText(/Musique ·/)).toHaveLength(1);
  });

  it("asks for styles when none is chosen and saves them once", async () => {
    render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Rock" }));
    fireEvent.click(screen.getByRole("button", { name: "Pop" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer mes styles" }));
    await waitFor(() => expect(saveMusicStyles).toHaveBeenCalledTimes(1));
    expect(saveMusicStyles).toHaveBeenCalledWith(["pop", "rock"]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Changer mes styles" })).toBeTruthy());
  });

  it("goes back to the previous styles when saving fails", async () => {
    saveMusicStyles.mockResolvedValue({ ok: false, error: "Une erreur est survenue." });
    render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={["rock"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Changer mes styles" }));
    fireEvent.click(screen.getByRole("button", { name: "Pop" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer mes styles" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText(/Musique · Rock/)).toBeTruthy();
  });

  it("never saves in the demo", async () => {
    render(<FurtherBlock {...base} languages={[...base.languages]} finished musicStyles={[]} persist={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Rap / hip-hop" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer mes styles" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Changer mes styles" })).toBeTruthy());
    expect(saveMusicStyles).not.toHaveBeenCalled();
  });
});
