import { afterEach, expect, test, vi } from "vitest";
import type { Token } from "../../api/translate.ts";
import { addTokenTranslation, type TranslationTarget } from "./translate.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

// addTranslation adds the translation, the API answering with responses in turn, and returns the
// calls made to the API
async function addTranslation(token: Token, target: TranslationTarget, ...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }
  vi.stubGlobal("fetch", fetchMock);
  await addTokenTranslation("source", token, target);
  return fetchMock.mock.calls.map(([path, init]) => [path, init?.body]);
}

const unknownMer: Token = {
  space: "",
  text: "Mer",
  symbol: false,
  status: "unknown",
  translations: [],
};

test("an unknown token is stored, then linked", async () => {
  const calls = await addTranslation(
    unknownMer,
    { text: "ailo" },
    Response.json({ id: 4, lang: "source", text: "Mer", kind: "root" }, { status: 201 }),
    new Response(null, { status: 204 }),
  );

  expect(calls).toEqual([
    ["/api/words", '{"lang":"source","text":"Mer"}'],
    ["/api/words/4/translations", '{"text":"ailo"}'],
  ]);
});

test("a token already stored meanwhile is linked through its existing root", async () => {
  const calls = await addTranslation(
    unknownMer,
    { wordID: 9 },
    Response.json(
      {
        error: "already_exists",
        message: "This word already exists.",
        details: { existing_id: 4 },
      },
      { status: 409 },
    ),
    new Response(null, { status: 204 }),
  );

  expect(calls[1]).toEqual(["/api/words/4/translations", '{"word_id":9}']);
});
