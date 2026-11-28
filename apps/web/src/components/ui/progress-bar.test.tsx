// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "./progress-bar";

describe("ProgressBar", () => {
  it("is a named progressbar with its value and bounds", () => {
    render(<ProgressBar label="Progression" value={2} max={5} valueText="Exercice 2 sur 5" />);
    const bar = screen.getByRole("progressbar", { name: "Progression" });
    expect(bar.getAttribute("aria-valuenow")).toBe("2");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("5");
    expect(bar.getAttribute("aria-valuetext")).toBe("Exercice 2 sur 5");
    expect((bar.firstElementChild as HTMLElement).style.inlineSize).toBe("40%");
  });

  it("keeps the value inside the bounds and survives an empty range", () => {
    const { rerender } = render(<ProgressBar label="p" value={9} max={5} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("5");
    rerender(<ProgressBar label="p" value={-1} max={5} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    rerender(<ProgressBar label="p" value={0} max={0} />);
    expect((screen.getByRole("progressbar").firstElementChild as HTMLElement).style.inlineSize).toBe("0%");
  });
});
