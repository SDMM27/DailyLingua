import type { ComponentType, SVGProps } from "react";
import { CompassIcon, PathIcon, PersonIcon, SunIcon } from "@/components/icons";

export interface NavItem {
  href: "/" | "/chemin" | "/lire" | "/moi";
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Other pages that belong to this tab: it stays lit there. */
  sections: readonly string[];
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Aujourd'hui", icon: SunIcon, sections: ["/mission", "/semaine"] },
  { href: "/chemin", label: "Chemin", icon: PathIcon, sections: ["/alphabet", "/pinyin", "/grammaire", "/niveau"] },
  { href: "/lire", label: "Explorer", icon: CompassIcon, sections: ["/lecon", "/passions"] },
  { href: "/moi", label: "Moi", icon: PersonIcon, sections: ["/progres", "/vocabulaire", "/productions", "/historique", "/preferences"] },
];

/** Screens shown before the app proper (sign-in, first run) and the full-screen lesson: no navigation. */
export function hidesNavigation(pathname: string): boolean {
  return ["/connexion", "/bienvenue", "/decouvrir"].includes(pathname) || pathname.startsWith("/parcours/");
}

const isUnder = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`);

export function isActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/" ? pathname === "/" : isUnder(pathname, item.href)) return true;
  return item.sections.some((section) => isUnder(pathname, section));
}
