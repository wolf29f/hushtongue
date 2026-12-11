import { expect, test } from "vitest";
import type { Token } from "../../api/translate.ts";
import { buildTranslatedText, conWords, wordAt } from "./translation.ts";

// token builds a token translated by translations, a symbol when it has no letter
function token(space: string, text: string, ...translations: string[]): Token {
  return {
    space,
    text,
    symbol: !/\p{L}/u.test(text),
    status: translations.length > 0 ? "translated" : "unknown",
    translations: translations.map((translation, index) => ({
      id: index + 1,
      word: { id: 100 + index, text: translation },
      symbol: !/\p{L}/u.test(translation),
      origin: "manual",
      note: "",
    })),
  };
}

test("a symbol translated by a word is spaced like a word", () => {
  const tokens = [token("", "tu", "kaso"), token(" ", "viens", "va"), token("", "?", "na")];

  expect(buildTranslatedText(tokens, {})).toBe("kaso va na");
});

test("the word following a symbol translated by a word is spaced too", () => {
  expect(buildTranslatedText([token("", "?", "na"), token("", "oui", "ya")], {})).toBe("na ya");
});

test("a word translated by a symbol is glued to the previous token", () => {
  expect(buildTranslatedText([token("", "kaso", "viens"), token(" ", "na", "?")], {})).toBe(
    "viens?",
  );
});

test("an untranslated token is copied with its typed spacing", () => {
  const tokens = [token("", "«"), token("", "Mer", "ailo"), token("", "»"), token("\n", "ciel")];

  expect(buildTranslatedText(tokens, {})).toBe("«ailo»\nciel");
});

test("the chosen translation replaces the first one", () => {
  expect(buildTranslatedText([token("", "mer", "ailo", "vora")], { 0: 2 })).toBe("vora");
});

test("conWords keeps the typed words of a con text", () => {
  expect(
    conWords("con", [token("", "kaso"), token(" ", "va", "viens"), token("", "?")], {}),
  ).toEqual(["kaso", "va"]);
});

test("conWords reads the chosen translations of a source text, words only", () => {
  const tokens = [
    token("", "tu", "kaso"),
    token(" ", "mer", "ailo", "vora"),
    token(" ", "ciel"),
    token("", "?", "?"),
  ];

  expect(conWords("source", tokens, { 1: 2 })).toEqual(["kaso", "vora"]);
});

test("wordAt finds the word under the caret, not a symbol", () => {
  const text = "la mer?";
  const tokens = [token("", "la"), token(" ", "mer"), token("", "?")];

  expect(wordAt(tokens, text, 5)).toEqual({ index: 1, start: 3, end: 6 });
  expect(wordAt(tokens, text, 6)).toEqual({ index: 1, start: 3, end: 6 });
  expect(wordAt(tokens, text, 7)).toBeUndefined();
  expect(wordAt(tokens, text, 3)).toBeUndefined();
});

test("wordAt keeps the joiner typed right after the word", () => {
  const text = "pas_ x";
  const tokens = [token("", "pas"), token("", "_"), token(" ", "x")];

  expect(wordAt(tokens, text, 4)).toEqual({ index: 0, start: 0, end: 4 });
  expect(wordAt([token("", "mer"), token("", "?")], "mer?", 4)).toBeUndefined();
});

test("wordAt ignores tokens read for an older text", () => {
  expect(wordAt([token("", "la"), token(" ", "me")], "la mai", 6)).toBeUndefined();
});
