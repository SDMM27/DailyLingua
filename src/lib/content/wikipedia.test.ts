import { afterEach, describe, expect, it, vi } from "vitest";
import { existingArticles } from "./wikipedia";

afterEach(() => vi.unstubAllGlobals());

describe("existingArticles", () => {
  it("follows renames and leaves out missing and short articles", async () => {
    const fetchMock = vi.fn(async (url: string) =>
      Response.json({
        url,
        query: {
          normalized: [{ from: "napoleone", to: "Napoleone" }],
          redirects: [{ from: "Napoleone", to: "Napoleone Bonaparte" }],
          pages: {
            "1": { title: "Napoleone Bonaparte", length: 90_000 },
            "2": { title: "Abbozzo", length: 300 },
            "-1": { title: "Inventato", missing: "" },
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const found = await existingArticles("it", ["napoleone", "Abbozzo", "Inventato", "a|b"]);
    expect([...found]).toEqual([["napoleone", "Napoleone Bonaparte"]]);
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get("titles")).toBe("napoleone|Abbozzo|Inventato");
  });
});
