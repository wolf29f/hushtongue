import type { Role } from "./api/auth.ts";

export type MenuEntry = {
  /** page names the entry's label in the messages and its picture in a theme's icons. */
  page: "translation" | "dictionary" | "texts" | "players";
  path: string;
  gmOnly?: boolean;
};

const entries: MenuEntry[] = [
  { page: "translation", path: "/" },
  { page: "dictionary", path: "/dictionary" },
  { page: "texts", path: "/texts" },
  { page: "players", path: "/players", gmOnly: true },
];

/** menuFor returns the entries of the menu shown to a user of role. */
export function menuFor(role: Role): MenuEntry[] {
  return entries.filter((entry) => !entry.gmOnly || role === "gm");
}
