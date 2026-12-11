/** Theme is the id of a look of the app; white is the plain one, without a theme. */
export type Theme = "white" | "grimoire" | "druidic" | "arcane";

/** themes are the themes offered in the menu, in their order; config.Themes on the server lists the same ids. */
export const themes: { id: Theme; label: string }[] = [
  { id: "white", label: "Blanc" },
  { id: "grimoire", label: "Grimoire" },
  { id: "druidic", label: "Druidique" },
  { id: "arcane", label: "Arcane" },
];

const storageKey = "hushtongue.theme";

function isTheme(value: string | null | undefined): value is Theme {
  return themes.some((theme) => theme.id === value);
}

/** pickedTheme returns the theme the user picked on this browser, if any. */
export function pickedTheme(): Theme | null {
  try {
    const picked = localStorage.getItem(storageKey);
    return isTheme(picked) ? picked : null;
  } catch {
    // The browser blocks the site's storage
    return null;
  }
}

/**
 * themeToShow returns the theme the user picked on this browser, else
 * defaultTheme, the instance's, else white when the front doesn't know it.
 * Only a pick is stored, so that a change of the instance's default reaches
 * whoever hasn't picked.
 */
export function themeToShow(defaultTheme: string): Theme {
  return pickedTheme() ?? (isTheme(defaultTheme) ? defaultTheme : "white");
}

/**
 * saveTheme remembers the theme the user picked, on this browser. When the
 * browser blocks the site's storage, the pick only lasts until the page reloads.
 */
export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // Kept on the page alone, by the caller
  }
}

/** applyTheme shows the page in theme, through the data-theme attribute of <html>. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
}
