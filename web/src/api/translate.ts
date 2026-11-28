import { request } from "./client.ts";
import type { Language, Translation, WordRef } from "./words.ts";

/** Status tells how well a token is known: no root, a root without translation, or translated. */
export type Status = "unknown" | "untranslated" | "translated";
export const statusUnknown: Status = "unknown";
export const statusUntranslated: Status = "untranslated";
export const statusTranslated: Status = "translated";

/** Token is a word or a symbol of the typed text. */
export type Token = {
  /** space is the whitespace before the token in the text. */
  space: string;
  text: string;
  symbol: boolean;
  status: Status;
  /** root_id is the root of the token, when known. */
  root_id?: number;
  translations: Translation[];
};

/** Suggestions are the roots closest to the word being typed. */
export type Suggestions = {
  words: WordRef[];
  /** more tells whether roots were left out. */
  more: boolean;
};

/** readTokens splits text into tokens, with what the dictionary knows of each. */
export function readTokens(lang: Language, text: string, signal?: AbortSignal): Promise<Token[]> {
  return request("QUERY", "/tokens", { lang, text }, signal);
}

/** suggest returns the roots of lang closest to search. */
export function suggest(
  lang: Language,
  search: string,
  signal?: AbortSignal,
): Promise<Suggestions> {
  return request("GET", `/suggestions?${new URLSearchParams({ lang, search })}`, undefined, signal);
}
