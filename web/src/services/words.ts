import { addWord, existingWordID, langCon, type Language, langSource } from "../api/words.ts";

/** otherLanguage returns the language a word of lang is translated to. */
export function otherLanguage(lang: Language): Language {
  return lang === langSource ? langCon : langSource;
}

/** addOrFindWord adds a root, or finds the word already there with this text. */
export async function addOrFindWord(
  lang: Language,
  text: string,
): Promise<{ id: number; added: boolean }> {
  try {
    return { id: (await addWord(lang, text)).id, added: true };
  } catch (err) {
    const existingID = existingWordID(err);
    if (existingID) {
      return { id: existingID, added: false };
    }
    throw err;
  }
}
