// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, expect, test } from "vitest";
import type { Me } from "../api/auth.ts";
import { sessionWrapper } from "../testSession.tsx";
import { RequireGM } from "./RequireGM.tsx";
import { RequireSession } from "./RequireSession.tsx";

afterEach(cleanup);

// open shows path to me, through the guards of the app, each page showing its name
function open(path: string, me: Me | null) {
  const { Wrapper } = sessionWrapper(me);
  render(
    <Wrapper>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<p>connexion</p>} />
          <Route element={<RequireSession />}>
            <Route path="/" element={<p>accueil</p>} />
            <Route element={<RequireGM />}>
              <Route path="/players" element={<p>joueurs</p>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </Wrapper>,
  );
}

test("without a session, a page sends to the login page", () => {
  open("/", null);

  expect(screen.getByText("connexion")).toBeDefined();
});

test("a player is sent home from a GM page, which never shows", () => {
  open("/players", { name: "Ana", role: "player" });

  expect(screen.getByText("accueil")).toBeDefined();
  expect(screen.queryByText("joueurs")).toBeNull();
});

test("the GM opens a GM page", () => {
  open("/players", { name: "mj", role: "gm" });

  expect(screen.getByText("joueurs")).toBeDefined();
});
