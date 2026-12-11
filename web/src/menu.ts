import type { Role } from "./api/auth.ts";

export type MenuEntry = {
  label: string;
  path: string;
  /** icon names the entry's picture in a theme's icons. */
  icon: string;
  gmOnly?: boolean;
};

const entries: MenuEntry[] = [
  { label: "Traduction", path: "/", icon: "translation" },
  { label: "Dictionnaire", path: "/dictionary", icon: "dictionary" },
  { label: "Textes", path: "/texts", icon: "texts" },
  { label: "Joueurs", path: "/players", icon: "players", gmOnly: true },
];

/** menuFor returns the entries of the menu shown to a user of role. */
export function menuFor(role: Role): MenuEntry[] {
  return entries.filter((entry) => !entry.gmOnly || role === "gm");
}
