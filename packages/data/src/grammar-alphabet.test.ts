import { describe, expect, it } from "vitest";
import { finishGrammarSheet, listFinishedGrammarIds, listScriptRefs, markLettersSeen } from "./grammar-alphabet";
import { tableFake } from "./table-fake";

const cards = [
  { language: "ru", kind: "grammar", ref: "ru-a1-gender", deleted_at: null },
  { language: "ru", kind: "grammar", ref: "ru-a1-plural", deleted_at: "2026-11-01T00:00:00Z" },
  { language: "ru", kind: "grammar", ref: null, deleted_at: null },
  { language: "it", kind: "grammar", ref: "it-a1-articles", deleted_at: null },
  { language: "ru", kind: "script", ref: "я", deleted_at: null },
  { language: "ru", kind: "script", ref: "ru-alphabet-1", deleted_at: null },
  { language: "ru", kind: "word", ref: null, deleted_at: null },
];

describe("grammar and alphabet reads", () => {
  it("lists the finished sheets of one language, without the deleted and ref-less cards", async () => {
    expect(await listFinishedGrammarIds(tableFake({ card: cards }).client, "ru")).toEqual(["ru-a1-gender"]);
  });

  it("lists the script refs of one language", async () => {
    expect((await listScriptRefs(tableFake({ card: cards }).client, "ru")).sort()).toEqual(["ru-alphabet-1", "я"]);
    expect(await listScriptRefs(tableFake({ card: cards }).client, "it")).toEqual([]);
  });
});

describe("grammar and alphabet writes", () => {
  it("sends the language and the point id, and returns whether the card was created", async () => {
    const calls: unknown[] = [];
    const client = tableFake({}, { rpc: (name, args) => (calls.push({ name, args }), { data: true, error: null }) }).client;
    expect(await finishGrammarSheet(client, "ru", "ru-a1-gender")).toBe(true);
    expect(calls).toEqual([{ name: "finish_grammar_sheet", args: { p_language: "ru", p_ref: "ru-a1-gender" } }]);
  });

  it("sends the letters and returns how many were new", async () => {
    const calls: unknown[] = [];
    const client = tableFake({}, { rpc: (name, args) => (calls.push({ name, args }), { data: 2, error: null }) }).client;
    expect(await markLettersSeen(client, "ru", ["я", "ж"])).toBe(2);
    expect(calls).toEqual([{ name: "mark_letters_seen", args: { p_language: "ru", p_letters: ["я", "ж"] } }]);
  });

  it("raises the data error of a refused call", async () => {
    const client = tableFake({}, { rpc: () => ({ data: null, error: { code: "22023", message: "invalid" } }) }).client;
    await expect(finishGrammarSheet(client, "ru", "x")).rejects.toMatchObject({ code: "invalid" });
  });
});
