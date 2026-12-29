// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeStorage } from "@/test/fake-storage";
import { backUpDraft, clearDraftBackup, readDraftBackup } from "./draft-backup";

beforeEach(() => vi.stubGlobal("localStorage", createFakeStorage()));

describe("draft backup", () => {
  it("gives back the unsaved text of the same session only", () => {
    backUpDraft("s1", "Привет, мир", "Привет");
    expect(readDraftBackup("s1", "Привет")).toBe("Привет, мир");
    expect(readDraftBackup("s2", "")).toBeNull();
  });

  it("gives it back when only its beginning was saved", () => {
    backUpDraft("s1", "Привет, мир", "");
    expect(readDraftBackup("s1", "Привет,")).toBe("Привет, мир");
  });

  it("never replaces a different text saved since, nor an identical one", () => {
    backUpDraft("s1", "Привет, мир", "Привет");
    expect(readDraftBackup("s1", "Другой текст")).toBeNull();
    expect(readDraftBackup("s1", "При")).toBeNull(); // shortened elsewhere
    expect(readDraftBackup("s1", "Привет, мир")).toBeNull();
  });

  it("forgets it, and survives an unreadable copy", () => {
    backUpDraft("s1", "a", "");
    clearDraftBackup("s1");
    expect(readDraftBackup("s1", "")).toBeNull();
    localStorage.setItem("dl-draft-s1", "{");
    expect(readDraftBackup("s1", "")).toBeNull();
  });
});
