/** formatDateTime shows an API date, like 2 déc. 2026, 20:30. */
export function formatDateTime(date: string): string {
  return new Date(date).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" });
}
