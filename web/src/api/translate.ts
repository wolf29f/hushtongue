import { request } from "./client.ts";
import type { Language, Translation } from "./words.ts";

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

/** Suggestion completes the word being typed: a root, alone or with known affixes. */
export type Suggestion = {
  /** text is the completion, the parts glued together. */
  text: string;
  /** parts are the texts of the words of the completion. */
  parts: string[];
};

/** Suggestions are the completions of the word being typed, best first. */
export type Suggestions = {
  suggestions: Suggestion[];
  /** more tells whether completions were left out. */
  more: boolean;
};

/** readTokens splits text into tokens, with what the dictionary knows of each. */
export function readTokens(lang: Language, text: string, signal?: AbortSignal): Promise<Token[]> {
  return request("QUERY", "/tokens", { lang, text }, signal);
}

/** suggest returns the completions of search, the start of a word of lang. */
export function suggest(
  lang: Language,
  search: string,
  signal?: AbortSignal,
): Promise<Suggestions> {
  return request("GET", `/suggestions?${new URLSearchParams({ lang, search })}`, undefined, signal);
}
