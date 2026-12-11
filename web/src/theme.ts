/** Theme is the id of a look of the app; white is the plain one, without a theme. */
export type Theme = "white" | "grimoire" | "druidic" | "arcane";

/** themes are the themes offered in the menu, in their order. */
export const themes: { id: Theme; label: string }[] = [
  { id: "white", label: "Blanc" },
  { id: "grimoire", label: "Grimoire" },
  { id: "druidic", label: "Druidique" },
  { id: "arcane", label: "Arcane" },
];

const storageKey = "hushtongue.theme";

function isTheme(value: string | null): value is Theme {
  return themes.some((theme) => theme.id === value);
}

/** pickedTheme returns the theme the user picked on this browser, if any. */
export function pickedTheme(): Theme | null {
  const picked = localStorage.getItem(storageKey);
  return isTheme(picked) ? picked : null;
}

/**
 * themeToShow returns the theme the user picked on this browser, else
 * defaultTheme, the instance's. Only a pick is stored, so that a change of the
 * instance's default reaches whoever hasn't picked.
 */
export function themeToShow(defaultTheme: Theme): Theme {
  return pickedTheme() ?? defaultTheme;
}

/** saveTheme remembers the theme the user picked, on this browser. */
export function saveTheme(theme: Theme) {
  localStorage.setItem(storageKey, theme);
}

/** applyTheme shows the page in theme, through the data-theme attribute of <html>. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
