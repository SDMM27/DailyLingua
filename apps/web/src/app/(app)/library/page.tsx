import { listEnrollments, listReaderTexts } from "@dailylingua/data";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SectionSwitch } from "@/components/ui/section-switch";
import { getRequestClient, getSessionUser } from "@/lib/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reader");
  return { title: t("library") };
}

export default async function LibraryPage() {
  if (!(await getSessionUser())) redirect("/sign-in");
  const client = await getRequestClient();
  const enrollments = await listEnrollments(client);
  const [t, tw, texts] = await Promise.all([
    getTranslations("reader"), getTranslations("words"), listReaderTexts(client, enrollments.map(({ language }) => language)),
  ]);
  return (
    <>
      <div className="mb-5">
        <SectionSwitch
          label={tw("switchLabel")}
          current="/library"
          items={[{ href: "/library", label: tw("texts") }, { href: "/library/words", label: tw("words") }]}
        />
      </div>
      <h1 className="sd-display mb-6 text-4xl">{t("library")}</h1>
      {texts.length === 0 ? <p className="text-muted">{t("empty")}</p> : (
        <ul className="space-y-3">
          {texts.map((text) => (
            <li key={text.id}>
              <Link href={`/library/${text.id}`} className="block rounded-card border border-line bg-surface p-4">
                <span className="meta">{text.level_band}</span>
                <span className="sd-display block break-words text-2xl" lang={text.language} dir="auto">{text.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
