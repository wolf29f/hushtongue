import { afterEach, expect, test, vi } from "vitest";
import { createMemoryRouter } from "react-router";
import { routes } from "./routes.tsx";
import { forgetCurrentUser } from "./session.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  forgetCurrentUser();
});

// stubAPI answers /api/me with me, and every other path with an empty list
function stubAPI(me: object) {
  const fetchMock = vi.fn<typeof fetch>((input) =>
    Promise.resolve(Response.json(input === "/api/me" ? me : [])),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  await vi.waitFor(() => expect(router.state.initialized).toBe(true));
  return router;
}

test("a player is sent home from a GM page before its loader calls the API", async () => {
  const fetchMock = stubAPI({ name: "Ana", role: "player" });

  const router = await open("/players");

  expect(router.state.location.pathname).toBe("/");
  expect(fetchMock.mock.calls.map(([input]) => input)).not.toContain("/api/players");
});

test("the GM opens a GM page", async () => {
  const fetchMock = stubAPI({ name: "mj", role: "gm" });

  const router = await open("/players");

  expect(router.state.location.pathname).toBe("/players");
  expect(fetchMock.mock.calls.map(([input]) => input)).toContain("/api/players");
});

test("without a session, a page sends to the login page", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(() =>
      Promise.resolve(
        Response.json({ error: "unauthenticated", message: "Connexion requise." }, { status: 401 }),
      ),
    ),
  );

  const router = await open("/players");

  expect(router.state.location.pathname).toBe("/login");
});

test("the user is asked to the API once, not on each page", async () => {
  const fetchMock = stubAPI({ name: "mj", role: "gm" });

  const router = await open("/players");
  await router.navigate("/dictionary");
  await router.navigate("/players");

  expect(fetchMock.mock.calls.filter(([input]) => input === "/api/me")).toHaveLength(1);
});

test("the dictionary lists the language the user knows least", async () => {
  const fetchMock = stubAPI({ name: "Ana", role: "player" });

  await open("/dictionary");

  expect(fetchMock.mock.calls.map(([input]) => input)).toContain(
    "/api/words?lang=con&search=&page=1",
  );
});
