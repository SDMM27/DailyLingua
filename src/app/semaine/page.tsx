import { permanentRedirect } from "next/navigation";

/** The path is the home page now: old links and bookmarks lead there. */
export default async function OldPathPage({ searchParams }: { searchParams: Promise<{ langue?: string }> }) {
  const { langue } = await searchParams;
  permanentRedirect(langue ? `/?${new URLSearchParams({ langue })}` : "/");
}
