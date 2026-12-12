import { type ReactNode, useState } from "react";
import { applyLocale, type Locale, LocaleContext, saveLocale, shownLocale } from "../locale.ts";

/** LocaleProvider shows the app in the language applied last, and switches it, for useLocale. */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setShownLocale] = useState(shownLocale);

  function setLocale(picked: Locale) {
    saveLocale(picked);
    applyLocale(picked);
    setShownLocale(picked);
  }

  return <LocaleContext value={{ locale, setLocale }}>{children}</LocaleContext>;
}
