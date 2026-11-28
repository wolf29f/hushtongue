import { request } from "./client.ts";
import type { Language } from "./words.ts";

/** Status tells how well a token is known: no root, a root without translation, or translated. */
export type Status = "unknown" | "untranslated" | "translated";
export const statusUnknown: Status = "unknown";
export const statusUntranslated: Status = "untranslated";
export const statusTranslated: Status = "translated";

/** TokenTranslation is a translation of a token's root. */
export type TokenTranslation = {
  id: number;
  word: { id: number; text: string };
  /** symbol tells whether the word is a symbol, glued to the previous token. */
  symbol: boolean;
  note: string;
};

/** Token is a word or a symbol of the typed text. */
export type Token = {
  /** space is the whitespace before the token in the text. */
  space: string;
  text: string;
  symbol: boolean;
  status: Status;
  /** word_id is the token's root, when known. */
  word_id?: number;
  translations: TokenTranslation[];
};

/** Completion is the roots closest to the word being typed. */
export type Completion = {
  words: { id: number; text: string }[];
  /** more tells whether roots were left out. */
  more: boolean;
};

/** translate splits text into tokens, with what the dictionary knows of each. */
export function translate(lang: Language, text: string, signal?: AbortSignal): Promise<Token[]> {
  return request("QUERY", "/translate", { lang, text }, signal);
}

/** complete returns the roots of lang closest to search. */
export function complete(
  lang: Language,
  search: string,
  signal?: AbortSignal,
): Promise<Completion> {
  return request("GET", `/complete?${new URLSearchParams({ lang, search })}`, undefined, signal);
}
