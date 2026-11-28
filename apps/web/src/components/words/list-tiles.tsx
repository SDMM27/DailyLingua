import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { setListStateAction } from "@/app/actions/words";

export interface ListTile {
  id: string;
  name: string;
  active: boolean;
  count: number;
}

const TILE = "flex min-h-20 flex-col justify-center rounded-card border p-3";

/**
 * The lists as tiles (2 columns on a phone, 4 from 1024 px) after an "all words" tile. A paused list is a dashed tile
 * labelled "en pause" with a "Réactiver" button; the selected list gets "Mettre en pause".
 */
export async function ListTiles({ lists, selected, total, hrefFor }: {
  lists: readonly ListTile[];
  selected: string;
  total: number;
  hrefFor: (list: string) => string;
}) {
  const t = await getTranslations("words");
  const current = lists.find((list) => list.id === selected);
  return (
    <section aria-label={t("lists")} className="mb-6">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <li>
          <Link href={hrefFor("all")} aria-current={selected === "all" ? "true" : undefined}
            className={`${TILE} h-full ${selected === "all" ? "border-lang bg-lang-soft" : "border-line bg-surface"}`}>
            <span className="font-semibold">{t("allWords")}</span>
            <span className="meta">{t("count", { count: total })}</span>
          </Link>
        </li>
        {lists.map((list) => (
          <li key={list.id}>
            {list.active ? (
              <Link href={hrefFor(list.id)} aria-current={selected === list.id ? "true" : undefined}
                className={`${TILE} h-full ${selected === list.id ? "border-lang bg-lang-soft" : "border-line bg-surface"}`}>
                <span className="break-words font-semibold">{list.name}</span>
                <span className="meta">{t("count", { count: list.count })}</span>
              </Link>
            ) : (
              <div className={`${TILE} h-full border-dashed border-border-strong`}>
                <span className="break-words font-semibold text-muted">{list.name}</span>
                <span className="meta">{t("paused")}</span>
                <form action={setListStateAction}>
                  <input type="hidden" name="listId" value={list.id} />
                  <input type="hidden" name="active" value="true" />
                  <input type="hidden" name="list" value={selected} />
                  <button type="submit" className="min-h-11 text-start text-sm font-semibold text-accent-strong">{t("resume")}</button>
                </form>
              </div>
            )}
          </li>
        ))}
      </ul>
      {current?.active && (
        <form action={setListStateAction} className="mt-2">
          <input type="hidden" name="listId" value={current.id} />
          <input type="hidden" name="active" value="false" />
          <input type="hidden" name="list" value={selected} />
          <button type="submit" className="min-h-11 text-sm font-semibold text-accent-strong">{t("pause")}</button>
        </form>
      )}
    </section>
  );
}
