import { ApiError, request } from "./client.ts";

export type Language = "source" | "con";
export const langSource: Language = "source";
export const langCon: Language = "con";

export type Kind = "root" | "prefix" | "suffix";
export const kindRoot: Kind = "root";
export const kindPrefix: Kind = "prefix";
export const kindSuffix: Kind = "suffix";

/** kindLabels names the kinds of words. */
export const kindLabels: Record<Kind, string> = {
  root: "racine",
  prefix: "préfixe",
  suffix: "suffixe",
};

export type Word = {
  id: number;
  lang: Language;
  text: string;
  kind: Kind;
};

/** WordRef cites a word by its id and text. */
export type WordRef = { id: number; text: string };

/** Translation links a word to a word of the other language, seen from the first one. */
export type Translation = {
  id: number;
  word: WordRef;
  /** symbol tells whether the word is a symbol, glued to the previous token. */
  symbol: boolean;
  origin: "manual" | "generated";
  note: string;
};

/** WordSheet is a word with its translations. */
export type WordSheet = Word & { translations: Translation[] };

/** otherLanguage returns the language a word of lang is translated to. */
export function otherLanguage(lang: Language): Language {
  return lang === langSource ? langCon : langSource;
}

/** existingWordID returns the id of the word err collides with. */
export function existingWordID(err: unknown): number | undefined {
  if (err instanceof ApiError && err.code === "already_exists") {
    return err.details.existing_id as number;
  }
  return undefined;
}

/** WordPage is a page of the words found, in alphabetical order. */
export type WordPage = {
  words: Word[];
  /** total counts the words found, on every page. */
  total: number;
  pages: number;
};

/** listWords returns a page of the words of lang containing search. */
export function listWords(
  lang: Language,
  search: string,
  page = 1,
  signal?: AbortSignal,
): Promise<WordPage> {
  const params = new URLSearchParams({ lang, search, page: String(page) });
  return request("GET", `/words?${params}`, undefined, signal);
}

/** addWord adds a root. */
export function addWord(lang: Language, text: string): Promise<Word> {
  return request("POST", "/words", { lang, text });
}

export function getWord(id: number, signal?: AbortSignal): Promise<WordSheet> {
  return request("GET", `/words/${id}`, undefined, signal);
}

export function renameWord(id: number, text: string): Promise<Word> {
  return request("PUT", `/words/${id}/text`, { text });
}

/** changeWordKind sets the word's kind, which deletes its translations. */
export function changeWordKind(id: number, kind: Kind): Promise<Word> {
  return request("PUT", `/words/${id}/kind`, { kind });
}

/** mergeWords moves the word's translations to the word into, then deletes it. */
export function mergeWords(id: number, into: number): Promise<void> {
  return request("POST", `/words/${id}/merge`, { into });
}

/** deleteWord deletes the word and its translations. */
export function deleteWord(id: number): Promise<void> {
  return request("DELETE", `/words/${id}`);
}

/** addTranslation links the word to the word wordID. */
export function addTranslation(id: number, wordID: number): Promise<void> {
  return request("POST", `/words/${id}/translations`, { word_id: wordID });
}

/** addTranslationText links the word to the root text, created if missing. */
export function addTranslationText(id: number, text: string): Promise<void> {
  return request("POST", `/words/${id}/translations`, { text });
}

/** setTranslationNote sets the note of the translation. An empty note removes it. */
export function setTranslationNote(id: number, note: string): Promise<void> {
  return request("PUT", `/translations/${id}/note`, { note });
}

/** deleteTranslation deletes the translation, not its words. */
export function deleteTranslation(id: number): Promise<void> {
  return request("DELETE", `/translations/${id}`);
}
