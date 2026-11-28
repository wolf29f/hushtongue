import { afterEach, expect, test, vi } from "vitest";
import { createPlayer, deletePlayer, regenerateLoginLink } from "./players.ts";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("createPlayer sends the name", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ id: 2, name: "Ana", login_link: "http://h/login/t" }, { status: 201 }),
    );
  vi.stubGlobal("fetch", fetchMock);

  expect(await createPlayer("Ana")).toEqual({ id: 2, name: "Ana", login_link: "http://h/login/t" });
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/players",
    expect.objectContaining({ method: "POST", body: '{"name":"Ana"}' }),
  );
});

test("regenerateLoginLink calls the player's login link route", async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ login_link: "http://h/login/u" }));
  vi.stubGlobal("fetch", fetchMock);

  expect(await regenerateLoginLink(2)).toEqual({ login_link: "http://h/login/u" });
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/players/2/login-link",
    expect.objectContaining({ method: "POST" }),
  );
});

test("deletePlayer calls the player's route", async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", fetchMock);

  expect(await deletePlayer(2)).toBeUndefined();
  expect(fetchMock).toHaveBeenCalledWith(
    "/api/players/2",
    expect.objectContaining({ method: "DELETE" }),
  );
});
