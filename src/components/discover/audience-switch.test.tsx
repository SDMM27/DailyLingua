// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { AudienceSwitch } from "./audience-switch";

afterEach(cleanup);

const panelOf = (text: string) => screen.getByText(text).closest<HTMLElement>("[role=tabpanel]")!;

describe("AudienceSwitch", () => {
  it("shows the beginner panel first and switches to the advanced one", async () => {
    const user = userEvent.setup();
    render(<AudienceSwitch beginner={<p>Pour débuter</p>} advanced={<p>Pour avancer</p>} />);
    expect(screen.getByRole("tab", { name: "Je débute" }).getAttribute("aria-selected")).toBe("true");
    expect(panelOf("Pour débuter").hidden).toBe(false);
    expect(panelOf("Pour avancer").hidden).toBe(true);
    await user.click(screen.getByRole("tab", { name: "Je suis avancé" }));
    expect(screen.getByRole("tab", { name: "Je suis avancé" }).getAttribute("aria-selected")).toBe("true");
    expect(panelOf("Pour avancer").hidden).toBe(false);
    expect(panelOf("Pour débuter").hidden).toBe(true);
  });

  it("moves between the tabs with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<AudienceSwitch beginner={<p>Pour débuter</p>} advanced={<p>Pour avancer</p>} />);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Je débute" }));
    await user.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Je suis avancé" }));
    expect(panelOf("Pour avancer").hidden).toBe(false);
  });
});
