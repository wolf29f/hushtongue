import { RouterContextProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { dictionaryAction, importAction } from "./dictionary.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

// add runs the action, the API answering with answer
async function add(answer: Response) {
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(answer));
  const form = new FormData();
  form.set("lang", "con");
  form.set("text", "kasa");
  const request = new Request("http://localhost/dictionary", { method: "POST", body: form });
  const response = await dictionaryAction({
    request,
    url: new URL(request.url),
    pattern: "/dictionary",
    params: {},
    context: new RouterContextProvider(),
  });
  return response as Response;
}

test("an added word shows the whole list with the word", async () => {
  const response = await add(
    Response.json({ id: 4, lang: "con", text: "kasa", kind: "root" }, { status: 201 }),
  );

  expect(response.headers.get("Location")).toBe("/dictionary?lang=con&added=4");
});

test("a word already there shows the whole list with that word", async () => {
  const response = await add(
    Response.json(
      { error: "already_exists", message: "Ce mot existe déjà.", details: { existing_id: 2 } },
      { status: 409 },
    ),
  );

  expect(response.headers.get("Location")).toBe("/dictionary?lang=con&existing=2");
});

test("the import sends the file in base64", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ words_added: 1, translations_added: 0 }));
  vi.stubGlobal("fetch", fetchMock);
  const form = new FormData();
  form.set("file", new File(['{"format":"hushtongue-export","é":1}'], "export.json"));
  const request = new Request("http://localhost/dictionary/import", { method: "POST", body: form });

  await importAction({
    request,
    url: new URL(request.url),
    pattern: "/dictionary/import",
    params: {},
    context: new RouterContextProvider(),
  });

  const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
  expect(new TextDecoder().decode(Uint8Array.from(atob(body.file), (c) => c.charCodeAt(0)))).toBe(
    '{"format":"hushtongue-export","é":1}',
  );
});
