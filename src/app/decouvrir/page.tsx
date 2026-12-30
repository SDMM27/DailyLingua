import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FirstContact } from "@/components/discover/first-contact";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Découvrir Daily Lingua" };

export default async function DiscoverPage() {
  // Without Supabase the app is the public demo: there is nothing to try.
  const env = getSupabaseEnv();
  if (!env) redirect("/");

  // Already signed in (validated with Supabase Auth, not just the cookie): the app is the home page.
  const supabase = await createSupabaseServerClient();
  const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (data.user) redirect("/");

  return (
    <>
      <FirstContact
        supabaseUrl={env.NEXT_PUBLIC_SUPABASE_URL}
        supabaseKey={env.NEXT_PUBLIC_SUPABASE_ANON_KEY}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || undefined}
      />
      <p className="mt-8 text-center text-sm text-ink-soft">
        <Link href="/confidentialite" className="inline-flex min-h-11 items-center underline underline-offset-4">
          Politique de confidentialité
        </Link>
      </p>
    </>
  );
}
