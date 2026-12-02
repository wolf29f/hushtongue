import { expect, test } from "vitest";
import { readBase64 } from "./dictionary.ts";

test("the import file is read in base64", async () => {
  const file = new File(['{"format":"hushtongue-export","é":1}'], "export.json");

  const decoded = Uint8Array.from(atob(await readBase64(file)), (c) => c.charCodeAt(0));

  expect(new TextDecoder().decode(decoded)).toBe('{"format":"hushtongue-export","é":1}');
});
