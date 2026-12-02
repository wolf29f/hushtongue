import type { Token } from "../../api/translate.ts";
import { addTranslation, addTranslationText, type Language } from "../../api/words.ts";
import { addOrFindWord } from "../../services/words.ts";

/** TranslationTarget names the word of the other language: an existing one, or a root by its text. */
export type TranslationTarget = { wordID: number } | { text: string };

/** addTokenTranslation links the token's root, stored first when unknown, to the target. */
export async function addTokenTranslation(
  lang: Language,
  token: Token,
  target: TranslationTarget,
): Promise<void> {
  const id = token.root_id ?? (await addOrFindWord(lang, token.text)).id;
  if ("wordID" in target) {
    await addTranslation(id, target.wordID);
  } else {
    await addTranslationText(id, target.text);
  }
}
