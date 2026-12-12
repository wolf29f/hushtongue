import { createContext, useContext } from "react";
import { en } from "./i18n/en.tsx";
import { fr, type Messages } from "./i18n/fr.tsx";

/** Locale is the id of a language of the interface. */
export type Locale = "fr" | "en";

/** locales are the languages offered in the menu, each named in itself. */
export const locales: { id: Locale; name: string }[] = [
  { id: "fr", name: "Français" },
  { id: "en", name: "English" },
];

const messagesByLocale: Record<Locale, Messages> = { fr, en };

const storageKey = "hushtongue.locale";

function isLocale(value: string | null | undefined): value is Locale {
  return value === "fr" || value === "en";
}

/** pickedLocale returns the language the user picked on this browser, if any. */
export function pickedLocale(): Locale | null {
  try {
    const picked = localStorage.getItem(storageKey);
    return isLocale(picked) ? picked : null;
  } catch {
    // The browser blocks the site's storage
    return null;
  }
}

/**
 * localeToShow returns the language the user picked on this browser, else the first of the
 * browser's languages the interface speaks, else French.
 */
export function localeToShow(): Locale {
  const browserLocale = navigator.languages
    .map((language) => language.split("-")[0])
    .find((language) => isLocale(language));
  return pickedLocale() ?? browserLocale ?? "fr";
}

/**
 * saveLocale remembers the language the user picked, on this browser. When the browser blocks the
 * site's storage, the pick only lasts until the page reloads.
 */
export function saveLocale(locale: Locale) {
  try {
    localStorage.setItem(storageKey, locale);
  } catch {
    // Kept on the page alone, by the caller
  }
}

let shown: Locale = "fr";

/** applyLocale shows the page in locale: its lang attribute, and the texts made outside React. */
export function applyLocale(locale: Locale) {
  shown = locale;
  document.documentElement.lang = locale;
}

/** shownLocale returns the language applied last, French until then. */
export function shownLocale(): Locale {
  return shown;
}

/** shownMessages returns the texts of the language shown, for code outside React. */
export function shownMessages(): Messages {
  return messagesByLocale[shown];
}

/** LocaleContext holds the language shown and its setter, set by LocaleProvider. */
export const LocaleContext = createContext<{
  locale: Locale;
  setLocale: (locale: Locale) => void;
} | null>(null);

/** useLocale returns the language shown and its setter. It throws outside LocaleProvider. */
export function useLocale() {
  const context = useContext(LocaleContext);
  if (!context) {
    throw new Error("useLocale called outside LocaleProvider");
  }
  return context;
}

/** useMessages returns the texts of the language shown. It throws outside LocaleProvider. */
export function useMessages(): Messages {
  return messagesByLocale[useLocale().locale];
}
