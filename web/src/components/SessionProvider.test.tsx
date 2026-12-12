// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useSession } from "../session.ts";
import { LocaleProvider } from "./LocaleProvider.tsx";
import { SessionProvider } from "./SessionProvider.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function Name() {
  return <p>{useSession().me?.name}</p>;
}

test("the user is asked to the API once, for every page under the provider", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ name: "mj", role: "gm" }));
  vi.stubGlobal("fetch", fetchMock);

  render(
    <LocaleProvider>
      <SessionProvider>
        <Name />
        <Name />
      </SessionProvider>
    </LocaleProvider>,
  );

  expect(await screen.findAllByText("mj")).toHaveLength(2);
  expect(fetchMock).toHaveBeenCalledOnce();
});
