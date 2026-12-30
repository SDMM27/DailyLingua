import type { ComponentType, SVGProps } from "react";
import { BookIcon, CardsIcon, NewspaperIcon, SlidersIcon, SunIcon } from "@/components/icons";

export interface NavItem {
  href: "/" | "/mission" | "/lire" | "/vocabulaire" | "/preferences";
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Aujourd'hui", icon: SunIcon },
  { href: "/mission", label: "Mission", icon: BookIcon },
  { href: "/lire", label: "Contenus", icon: NewspaperIcon },
  { href: "/vocabulaire", label: "Mots", icon: CardsIcon },
  { href: "/preferences", label: "Réglages", icon: SlidersIcon },
];

/** Screens shown before the app proper (sign-in, first run): no navigation. */
export function hidesNavigation(pathname: string): boolean {
  return pathname === "/connexion" || pathname === "/bienvenue" || pathname === "/decouvrir";
}

export function isActive(pathname: string, href: string): boolean {
  // The custom lessons are reached from the contents.
  if (href === "/lire" && (isActive(pathname, "/lecon") || isActive(pathname, "/passions"))) return true;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
