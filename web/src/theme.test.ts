// @vitest-environment happy-dom
import { beforeEach, expect, test } from "vitest";
import { saveTheme, themeToShow } from "./theme.ts";

beforeEach(() => localStorage.clear());

test("the instance's default shows until the user picks a theme", () => {
  expect(themeToShow("druidic")).toBe("druidic");

  saveTheme("ivoire");
  expect(themeToShow("druidic")).toBe("ivoire");
});

test("an unknown stored theme falls back to the instance's default", () => {
  localStorage.setItem("hushtongue.theme", "pink");
  expect(themeToShow("arcane")).toBe("arcane");
});

test("an unknown default shows ivoire", () => {
  expect(themeToShow("pink")).toBe("ivoire");
});
