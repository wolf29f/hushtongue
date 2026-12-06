import { request } from "./client.ts";
import type { Language } from "./words.ts";

/** SavedText is a typed text saved to come back to it. */
export type SavedText = {
  id: number;
  lang: Language;
  content: string;
  /** note is empty without one. */
  note: string;
  created_at: string;
  updated_at: string;
};

/** SavedTextFields are the fields of a saved text its user writes, all at once. */
export type SavedTextFields = Pick<SavedText, "lang" | "content" | "note">;

/**
 * listSavedTexts returns the saved texts whose content or note contains search, ignoring case and
 * accents, the most recently saved first.
 */
export async function listSavedTexts(search: string, signal?: AbortSignal): Promise<SavedText[]> {
  const params = new URLSearchParams({ search });
  const { texts } = await request<{ texts: SavedText[] }>(
    "GET",
    `/texts?${params}`,
    undefined,
    signal,
  );
  return texts;
}

export function getSavedText(id: number, signal?: AbortSignal): Promise<SavedText> {
  return request("GET", `/texts/${id}`, undefined, signal);
}

export function addSavedText(fields: SavedTextFields): Promise<SavedText> {
  return request("POST", "/texts", fields);
}

/** updateSavedText replaces the whole text. An empty note removes it. */
export function updateSavedText(id: number, fields: SavedTextFields): Promise<SavedText> {
  return request("PUT", `/texts/${id}`, fields);
}

export function deleteSavedText(id: number): Promise<void> {
  return request("DELETE", `/texts/${id}`);
}
