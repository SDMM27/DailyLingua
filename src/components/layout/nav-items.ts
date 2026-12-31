import type { ComponentType, SVGProps } from "react";
import { CompassIcon, PathIcon, PersonIcon } from "@/components/icons";

export interface NavItem {
  href: "/" | "/lire" | "/moi";
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Other pages that belong to this tab: it stays lit there. */
  sections: readonly string[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Chemin", icon: PathIcon, sections: ["/mission", "/alphabet", "/pinyin"] },
  { href: "/lire", label: "Explorer", icon: CompassIcon, sections: ["/lecon", "/passions"] },
  { href: "/moi", label: "Moi", icon: PersonIcon, sections: ["/progres", "/vocabulaire", "/productions", "/historique", "/preferences", "/grammaire", "/niveau"] },
];

/** Screens shown before the app proper (sign-in, first run) the full-screen lesson and quest: no navigation. */
export function hidesNavigation(pathname: string): boolean {
  return ["/connexion", "/bienvenue", "/decouvrir", "/mission", "/sujet"].includes(pathname) || pathname.startsWith("/parcours/");
}

const isUnder = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

export function isActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/" ? pathname === "/" : isUnder(pathname, item.href)) return true;
  return item.sections.some((section) => isUnder(pathname, section));
}
