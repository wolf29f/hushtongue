import { afterEach, expect, test, vi } from "vitest";
import { addOrFindWord } from "./words.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("addOrFindWord adds the root", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        Response.json({ id: 4, lang: "con", text: "kasa", kind: "root" }, { status: 201 }),
      ),
  );

  expect(await addOrFindWord("con", "kasa")).toEqual({ id: 4, added: true });
});

test("addOrFindWord finds the root already there", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>().mockResolvedValue(
      Response.json(
        {
          error: "already_exists",
          message: "This word already exists.",
          details: { existing_id: 2 },
        },
        { status: 409 },
      ),
    ),
  );

  expect(await addOrFindWord("con", "kasa")).toEqual({ id: 2, added: false });
});
