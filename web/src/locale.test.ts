// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { localeToShow, saveLocale } from "./locale.ts";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

function browserLanguages(languages: string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
}

test("the browser's first known language shows until the user picks one", () => {
  browserLanguages(["de-DE", "en-GB", "fr"]);
  expect(localeToShow()).toBe("en");

  saveLocale("fr");
  expect(localeToShow()).toBe("fr");
});

test("a browser without a known language shows French", () => {
  browserLanguages(["de-DE"]);
  expect(localeToShow()).toBe("fr");
});

test("an unknown stored language falls back to the browser's", () => {
  browserLanguages(["en-US"]);
  localStorage.setItem("hushtongue.locale", "de");
  expect(localeToShow()).toBe("en");
});
