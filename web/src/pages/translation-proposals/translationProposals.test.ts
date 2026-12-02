import { RouterContextProvider } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { translationProposalsAction } from "./translationProposals.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("the proposal is sent back as listed, then the word's sheet opens", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);
  const parts = '[{"kind":"root","source":{"id":1,"text":"mer"},"con":{"text":"ailo"}}]';
  const form = new FormData();
  form.set("parts", parts);
  const request = new Request("http://localhost/dictionary/1/translation-proposals", {
    method: "POST",
    body: form,
  });

  const result = await translationProposalsAction({
    request,
    url: new URL(request.url),
    pattern: "/dictionary/:id/translation-proposals",
    params: { id: "1" },
    context: new RouterContextProvider(),
  });

  expect(fetchMock).toHaveBeenCalledWith(
    "/api/words/1/translation-proposals/apply",
    expect.objectContaining({ method: "POST", body: `{"parts":${parts}}` }),
  );
  expect(result).toBeInstanceOf(Response);
  expect((result as Response).headers.get("Location")).toBe("/dictionary/1");
});
