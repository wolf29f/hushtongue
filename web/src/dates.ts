import type { Locale } from "./locale.ts";

/** formatDateTime shows an API date in locale, like 2 déc. 2026, 20:30. */
export function formatDateTime(date: string, locale: Locale): string {
  return new Date(date).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}
