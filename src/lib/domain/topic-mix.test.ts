import { describe, expect, it } from "vitest";
import type { Topic } from "@/lib/schemas/preferences";
import { addDays } from "./dates";
import { balanceTopics, topicOfTheWeek } from "./topic-mix";

const item = (id: string, ...topics: Topic[]) => ({ id, topics });
const ids = (list: { id: string }[]) => list.map((i) => i.id);

describe("topicOfTheWeek", () => {
  it("gives each domain its turn, whatever the order they were chosen in", () => {
    const days = [0, 1, 2, 3].map((n) => addDays("2026-12-28", 7 * n));
    const turns = days.map((d) => topicOfTheWeek(["sport", "cinéma", "société"], d));
    expect(new Set(turns.slice(0, 3))).toEqual(new Set(["sport", "cinéma", "société"]));
    expect(turns[3]).toBe(turns[0]);
    expect(days.map((d) => topicOfTheWeek(["société", "sport", "cinéma"], d))).toEqual(turns);
  });

  it("stays on the same domain from Monday to Sunday", () => {
    const week = [0, 1, 2, 3, 4, 5, 6].map((n) => topicOfTheWeek(["sport", "cinéma", "société"], addDays("2026-12-28", n)));
    expect(new Set(week).size).toBe(1);
  });

  it("handles dates before the start and no domain", () => {
    expect(topicOfTheWeek(["sport", "cinéma"], "2025-12-31")).toBeDefined();
    expect(topicOfTheWeek([], "2026-12-26")).toBeUndefined();
  });
});

describe("balanceTopics", () => {
  const news = [1, 2, 3, 4].map((n) => item(`p${n}`, "société", "politique"));

  it("keeps the order and does not let one domain fill the list", () => {
    const list = [item("s1", "sport"), item("s2", "sport"), item("c1", "cinéma"), item("h1", "histoire")];
    expect(ids(balanceTopics(list, 3, ["sport"]))).toEqual(["s1", "c1", "h1"]);
  });

  it("leaves politics out when it was not chosen and something else is available", () => {
    const list = [...news, item("s1", "sport"), item("c1", "cinéma"), item("x")];
    expect(ids(balanceTopics(list, 3, ["société"]))).toEqual(["s1", "c1", "x"]);
    expect(ids(balanceTopics(list, 3, ["politique"]))).toEqual(["p1", "s1", "c1"]);
  });

  it("fills the list with what there is", () => {
    expect(ids(balanceTopics([...news, item("s1", "sport")], 3, []))).toEqual(["p1", "p2", "s1"]);
    expect(balanceTopics([], 3, [])).toEqual([]);
  });
});
