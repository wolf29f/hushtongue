import { RouterContextProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { addTranslationAction } from "./translate.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

// addTranslation runs the action with fields, the API answering with responses in turn, and returns the
// calls made to the API
async function addTranslation(fields: Record<string, string>, ...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) {
    fetchMock.mockResolvedValueOnce(response);
  }
  vi.stubGlobal("fetch", fetchMock);
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.set(name, value);
  }
  const request = new Request("http://localhost/translate/translations", {
    method: "POST",
    body: form,
  });
  const result = await addTranslationAction({
    request,
    url: new URL(request.url),
    pattern: "/translate/translations",
    params: {},
    context: new RouterContextProvider(),
  });
  return { result, calls: fetchMock.mock.calls.map(([path, init]) => [path, init?.body]) };
}

test("an unknown token is stored, then linked", async () => {
  const { result, calls } = await addTranslation(
    { lang: "source", token: "Mer", text: "ailo" },
    Response.json({ id: 4, lang: "source", text: "Mer", kind: "root" }, { status: 201 }),
    new Response(null, { status: 204 }),
  );

  expect(result).toEqual({});
  expect(calls).toEqual([
    ["/api/words", '{"lang":"source","text":"Mer"}'],
    ["/api/words/4/translations", '{"text":"ailo"}'],
  ]);
});

test("a token already stored meanwhile is linked through its existing root", async () => {
  const { calls } = await addTranslation(
    { lang: "source", token: "mer", target_id: "9" },
    Response.json(
      { error: "already_exists", message: "Le mot existe déjà.", details: { existing_id: 4 } },
      { status: 409 },
    ),
    new Response(null, { status: 204 }),
  );

  expect(calls[1]).toEqual(["/api/words/4/translations", '{"word_id":9}']);
});
