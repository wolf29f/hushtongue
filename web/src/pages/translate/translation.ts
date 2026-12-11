import type { Token } from "../../api/translate.ts";
import { langCon, type Language, type Translation } from "../../api/words.ts";

/** Choices holds the translation id chosen for a token, by token position. */
export type Choices = Record<number, number>;

/** chosenTranslation returns the translation of the token in use: the chosen one, else the first. */
export function chosenTranslation(token: Token, chosenID?: number): Translation | undefined {
  return (
    token.translations.find((translation) => translation.id === chosenID) ?? token.translations[0]
  );
}

/**
 * buildTranslatedText rebuilds the text with the chosen translations, an untranslated token copied as
 * typed. The typed spacing is kept, except that a symbol translated by a word is spaced like a
 * word, and a word translated by a symbol is glued to the previous token.
 */
export function buildTranslatedText(tokens: Token[], choices: Choices): string {
  let text = "";
  let previousSpaced = false;
  tokens.forEach((token, index) => {
    const translation = chosenTranslation(token, choices[index]);
    const spaced = token.symbol && translation !== undefined && !translation.symbol;
    let space = token.space;
    if (translation?.symbol) {
      space = "";
    } else if (index > 0 && space === "" && (spaced || previousSpaced)) {
      space = " ";
    }
    text += space + (translation?.word.text ?? token.text);
    previousSpaced = spaced;
  });
  return text;
}

/**
 * conWords returns the con words the players would read: the typed words of a con text, else the
 * chosen translations of the words of a source text, without the untranslated ones.
 */
export function conWords(lang: Language, tokens: Token[], choices: Choices): string[] {
  if (lang === langCon) {
    return tokens.filter((token) => !token.symbol).map((token) => token.text);
  }
  return tokens.flatMap((token, index) => {
    const translation = chosenTranslation(token, choices[index]);
    return translation === undefined || translation.symbol ? [] : [translation.word.text];
  });
}

/** TokenRange is the position of a token in the text, end excluded. */
export type TokenRange = { index: number; start: number; end: number };

// joiners are the apostrophes, hyphens and underscore a word keeps between two letters
const joiners = ["'", "’", "‘", "-", "\u2010", "\u2011", "_"];

/**
 * wordAt returns the word under the caret, with the joiner typed right after it. It returns undefined when tokens, read for an older
 * text, no longer match text before the caret.
 */
export function wordAt(tokens: Token[], text: string, caret: number): TokenRange | undefined {
  let offset = 0;
  for (const [index, token] of tokens.entries()) {
    const start = offset + token.space.length;
    const end = start + token.text.length;
    if (start >= caret) {
      return undefined;
    }
    if (text.slice(offset, end) !== token.space + token.text) {
      return undefined;
    }
    if (!token.symbol && caret <= end) {
      return { index, start, end };
    }
    // A joiner typed after the word, like "pas_", starts a longer word
    const next = tokens[index + 1];
    if (
      !token.symbol &&
      next?.space === "" &&
      joiners.includes(next.text) &&
      caret === end + next.text.length &&
      text.slice(end, caret) === next.text
    ) {
      return { index, start, end: caret };
    }
    offset = end;
  }
  return undefined;
}
