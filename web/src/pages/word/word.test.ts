import { RouterContextProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { addWordTranslationAction } from "./word.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

// addTranslation runs the action with fields and returns the body sent to the API
async function addTranslation(fields: Record<string, string>) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.set(name, value);
  }
  const request = new Request("http://localhost/dictionary/1/translations", {
    method: "POST",
    body: form,
  });
  await addWordTranslationAction({
    request,
    url: new URL(request.url),
    pattern: "/dictionary/:id/translations",
    params: { id: "1" },
    context: new RouterContextProvider(),
  });
  return fetchMock.mock.calls[0]?.[1]?.body;
}

test("a chosen word is linked by its id", async () => {
  expect(await addTranslation({ word_id: "3" })).toBe('{"word_id":3}');
});

test("a typed word is linked by its text", async () => {
  expect(await addTranslation({ text: "kasa" })).toBe('{"text":"kasa"}');
});
