import { createClient } from "@supabase/supabase-js";
import { expect, test, type Page } from "@playwright/test";
import { episodeFor } from "../src/lib/episodes";
import { itA101Saluer as unit } from "../src/lib/units/it/01-saluer";
import { collectErrors, expectNoHorizontalOverflow, requireLocalSupabase, signIn } from "./helpers";

// An A1 learner of Italian plays unit 1 of the beginner path from the home page to « Mes mots ».
const EMAIL = `parcours-${Date.now()}@dailylingua.test`;
const PASSWORD = "parcours-password-123";

function admin() {
  const { url, serviceRoleKey } = requireLocalSupabase();
  return createClient(url, serviceRoleKey!, { auth: { persistSession: false, autoRefreshToken: false } });
}

test.beforeAll(async () => {
  const { data, error } = await admin().auth.admin.createUser({ email: EMAIL, password: PASSWORD, email_confirm: true });
  if (error) throw error;
  await admin().from("profiles").update({ time_zone: "Europe/Paris", daily_minutes: 20 }).eq("id", data.user.id);
  const added = await admin().from("user_languages").insert({ user_id: data.user.id, language: "it", level: "A1", target_level: "A2", days: [1, 2, 3, 4, 5, 6, 7] });
  if (added.error) throw added.error;
});

test.afterAll(async () => {
  const { data } = await admin().auth.admin.listUsers({ perPage: 1000 });
  const user = data.users.find((entry) => entry.email === EMAIL);
  if (user) await admin().auth.admin.deleteUser(user.id);
});

type Item = (typeof unit.items)[number];

async function answer(page: Page, item: Item) {
  switch (item.kind) {
    case "mcq":
    case "listen_mcq":
      await page.getByRole("radio", { name: item.options.find((option) => option.id === item.answer)!.text, exact: true }).click();
      break;
    case "order":
      for (const word of item.answer.split(" ")) {
        const tile = item.tokens.find((token) => token === word) ?? item.tokens.find((token) => token === word.replace(/\p{P}+$/u, ""))!;
        await page.getByRole("button", { name: tile, exact: true }).and(page.locator(":enabled")).first().click();
      }
      break;
    case "cloze":
      await page.getByLabel("Mot manquant").fill(item.accept[0]!);
      break;
    case "type":
      await page.getByLabel("Ta réponse").fill(item.accept[0]!);
      break;
    case "match":
      for (const pair of item.pairs) {
        await page.getByRole("button", { name: pair.left, exact: true }).click();
        await page.getByRole("button", { name: pair.right.fr, exact: true }).click();
      }
      break;
  }
}

/** Plays the episode of the unit without a mistake, from its first beat to « Voir la fin ». */
async function playEpisode(page: Page) {
  const phrases = new Map(unit.keyPhrases.map((phrase) => [phrase.id as string, phrase]));
  const { beats } = episodeFor(unit.id)!;
  for (const [index, beat] of beats.entries()) {
    await expect(page.getByRole("heading", { level: 1, name: beat.ask })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
    if (beat.kind === "choice") await press(beat.options.find((option) => option.bad === undefined)!.text);
    else if (beat.kind === "build") for (const token of beat.tokens) await press(token);
    else if (beat.kind === "say") await press("Je l’ai dit");
    else {
      for (const id of beat.clips) {
        await press(phrases.get(id)!.text);
        await press(phrases.get(id)!.translation.fr);
      }
    }
    await expect(page.getByRole("status").filter({ hasText: "Bravo" })).toBeVisible();
    await press(index + 1 < beats.length ? "Continuer" : "Voir la fin");
  }
}

test("an A1 learner plays unit 1 and its words reach « Mes mots »", async ({ page }) => {
  test.setTimeout(180_000);
  const { errors } = collectErrors(page);
  await signIn(page, EMAIL, PASSWORD);

  const start = page.getByRole("link", { name: "Faire la quête du jour" });
  await expect(start).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await start.click();

  await page.getByRole("button", { name: "Jouer l’épisode" }).click();
  await playEpisode(page);
  const byId = new Map(unit.items.map((item) => [item.id, item]));
  for (const [number, lesson] of unit.lessons.entries()) {
    // Each lesson ends on its own screen, where the learner may stop.
    if (number === 0) continue; // played as an episode
    const title = number === 1 ? episodeFor(unit.id)!.ending : `Leçon ${number} terminée !`;
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    if (number === 1) {
      // The whole scene can be read again, word by word.
      await page.getByText("Relire la scène, mot à mot").click();
      await page.getByRole("button", { name: /Réplique suivante/ }).click();
      await page.getByRole("button", { name: /^piacere$/i }).first().click();
      await expect(page.getByRole("dialog", { name: /Le mot piacere/i })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await page.getByRole("button", { name: "Fermer" }).click();
    }
    await page.getByRole("button", { name: "Leçon suivante" }).click();
    for (const step of lesson.steps) {
      if (step.step === "test") continue;
      if (step.step !== "exercises") await page.getByRole("button", { name: "Continuer", exact: true }).click();
      for (const id of step.itemIds) {
        await answer(page, byId.get(id)!);
        await page.getByRole("button", { name: "Vérifier" }).click();
        await expect(page.getByRole("status").filter({ hasText: "Bravo" })).toBeVisible();
        await page.getByRole("button", { name: "Continuer", exact: true }).click();
      }
    }
  }

  await expect(page.getByRole("heading", { name: "Test final" })).toBeVisible();
  for (const [index, id] of unit.test.itemIds.entries()) {
    await answer(page, byId.get(id)!);
    await page.getByRole("button", { name: index === unit.test.itemIds.length - 1 ? "Terminer le test" : "Valider" }).click();
  }
  await expect(page.getByRole("heading", { name: "Unité réussie !" })).toBeVisible();
  await expect(page.getByText("10 / 10 au test")).toBeVisible();
  await expect(page.getByText(/mots de l’unité sont entrés dans/)).toBeVisible();

  // Progress is stored: the home page offers the next unit, and the words are in « Mes mots ».
  // Saving the test refreshes the page data: a full page load during that request makes WebKit log
  // « Load failed ». Wait for it to end, so that `errors` only holds real ones.
  await page.waitForLoadState("networkidle");
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Au café");
  await page.waitForLoadState("networkidle");
  // The finished unit is behind on the street.
  await expect(page.getByRole("link", { name: /Unité 1 · fait.*Saluer/ })).toBeAttached();
  await expectNoHorizontalOverflow(page);
  await page.waitForLoadState("networkidle");
  await page.goto("/vocabulaire?langue=it&vue=mots");
  await expect(page.getByText("piacere", { exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
