import type { SupabaseClient } from "@supabase/supabase-js";
import { generateVAPIDKeys } from "web-push";
import { CRON_SECRET_MIN_LENGTH } from "@/lib/security/cron-secret";
import type { Database } from "@/lib/supabase/database.types";

/** VAPID identity of the app for the push services. */
export interface PushConfig {
  publicKey: string;
  privateKey: string;
  /** Contact given to the push services: an `https:` address (Apple refuses a missing or odd one). */
  subject: string;
}

type Env = Record<string, string | undefined>;

function productionUrl(env: Env): string | null {
  const host = env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return host ? `https://${host}` : null;
}

/**
 * The app's push keys, kept in `push_config` and created on first use: nothing to set up by hand.
 * They never change afterwards, new ones would disconnect every device.
 */
export async function loadPushConfig(admin: SupabaseClient<Database>, env: Env = process.env): Promise<PushConfig> {
  const read = async () => {
    const { data, error } = await admin.from("push_config").select("public_key, private_key").maybeSingle();
    if (error) throw new Error(`Supabase (clés de notification) : ${error.message}`);
    return data;
  };
  let row = await read();
  if (!row) {
    const keys = generateVAPIDKeys();
    // Two first uses at once: the first row wins, and both read it.
    const { error } = await admin
      .from("push_config")
      .upsert({ public_key: keys.publicKey, private_key: keys.privateKey }, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw new Error(`Supabase (clés de notification) : ${error.message}`);
    row = await read();
  }
  if (!row) throw new Error("Clés de notification introuvables.");
  return {
    publicKey: row.public_key,
    privateKey: row.private_key,
    subject: productionUrl(env) ?? "https://daily-lingua.invalid",
  };
}

/**
 * Tells the database where its hourly job must call, and with which secret. Only the production
 * deployment does it: a preview or a local server must not redirect the reminders to itself.
 */
export async function saveReminderTarget(admin: SupabaseClient<Database>, env: Env = process.env): Promise<void> {
  if (env.VERCEL_ENV !== "production") return;
  const appUrl = productionUrl(env);
  const cronSecret = env.CRON_SECRET?.trim() ?? "";
  if (!appUrl || cronSecret.length < CRON_SECRET_MIN_LENGTH) {
    throw new Error("Rappels : CRON_SECRET ou l’adresse de production manque, l’appel horaire est impossible.");
  }
  const { error } = await admin.from("push_config").update({ app_url: appUrl, cron_secret: cronSecret }).eq("id", true);
  if (error) throw new Error(`Supabase (appel des rappels) : ${error.message}`);
}
