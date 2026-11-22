import {
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  type MiddlewareFunction,
  type RouteObject,
  redirect,
  replace,
} from "react-router";
import { getMe, isUnauthenticated, login, loginWithLink, logout } from "./api/auth.ts";
import { createPlayer, deletePlayer, listPlayers, regenerateLink } from "./api/players.ts";
import { Layout } from "./components/Layout.tsx";
import { ComingSoonPage } from "./pages/ComingSoonPage.tsx";
import { ErrorPage, LoadingPage } from "./pages/ErrorPage.tsx";
import { LinkLoginPage } from "./pages/LinkLoginPage.tsx";
import { LoginPage } from "./pages/LoginPage.tsx";
import { NotFoundPage } from "./pages/NotFoundPage.tsx";
import { PlayersPage } from "./pages/PlayersPage.tsx";
import { currentUser, setCurrentUser } from "./session.ts";

/** sessionMiddleware sends to the login page without a session. */
const sessionMiddleware: MiddlewareFunction = async () => {
  if (!(await currentUser())) {
    throw redirect("/login");
  }
};

/** gmMiddleware sends a player home, before the loaders of the GM's pages call the API. */
const gmMiddleware: MiddlewareFunction = async () => {
  if ((await currentUser())?.role !== "gm") {
    throw redirect("/");
  }
};

// The table of the pages. A route runs its middlewares, from the root down,
// then its loader before it shows, and its action when one of its forms is
// sent; after an action, the loaders of the page run again. A page reads what
// they return with useLoaderData and useActionData. What they throw is shown
// by ErrorPage.
export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorPage,
    HydrateFallback: LoadingPage,
    children: [
      { path: "/login", loader: loginLoader, action: loginAction, Component: LoginPage },
      { path: "/login/:token", loader: linkLoginLoader, Component: LinkLoginPage },
      { path: "/logout", action: logoutAction },
      {
        middleware: [sessionMiddleware],
        loader: layoutLoader,
        Component: Layout,
        children: [
          { index: true, element: <ComingSoonPage title="Traduction" /> },
          { path: "dictionary", element: <ComingSoonPage title="Dictionnaire" /> },
          { path: "texts", element: <ComingSoonPage title="Textes" /> },
          {
            // The pages of the GM
            middleware: [gmMiddleware],
            children: [
              {
                path: "players",
                loader: playersLoader,
                action: playersAction,
                Component: PlayersPage,
              },
            ],
          },
          { path: "*", Component: NotFoundPage },
        ],
      },
    ],
  },
];

/**
 * loginLoader sends a logged in user home. It asks the API rather than
 * currentUser: a session that ended while the app was open leads here.
 */
export async function loginLoader() {
  const me = await getMe();
  setCurrentUser(me);
  if (me) {
    return redirect("/");
  }
  return null;
}

/** loginAction logs the GM in with the form, then goes home. */
export async function loginAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    setCurrentUser(await login(String(form.get("name")), String(form.get("password"))));
  } catch (err) {
    return { error: (err as Error).message };
  }
  return redirect("/");
}

/**
 * linkLoginLoader logs the player in with the token of their magic link, then
 * goes home. replace, unlike redirect, swaps the history entry, which takes the
 * token out of the history.
 */
export async function linkLoginLoader({ params }: LoaderFunctionArgs) {
  try {
    setCurrentUser(await loginWithLink(params.token ?? ""));
  } catch (err) {
    return { error: (err as Error).message };
  }
  return replace("/");
}

/** logoutAction closes the session, then goes to the login page. */
export async function logoutAction() {
  await logout();
  setCurrentUser(null);
  return redirect("/login");
}

/** layoutLoader returns the logged in user, for the menu. sessionMiddleware made sure there is one. */
export async function layoutLoader() {
  return (await currentUser())!;
}

export function playersLoader() {
  return listPlayers();
}

/**
 * PlayersResult is what playersAction returns: the error of the form, or the
 * magic link of the player it created or regenerated.
 */
export type PlayersResult = {
  error?: string;
  created?: boolean;
  name?: string;
  link?: string;
};

/** playersAction creates a player, regenerates their link or deletes them, as the intent field of the form says. */
export async function playersAction({ request }: ActionFunctionArgs): Promise<PlayersResult> {
  const form = await request.formData();
  const id = Number(form.get("id"));
  const name = String(form.get("name"));
  try {
    switch (form.get("intent")) {
      case "create": {
        const player = await createPlayer(name);
        return { created: true, name: player.name, link: player.link };
      }
      case "link": {
        const { link } = await regenerateLink(id);
        return { name, link };
      }
      case "delete":
        await deletePlayer(id);
        return {};
      default:
        return { error: "Action inconnue." };
    }
  } catch (err) {
    // An ended session goes to ErrorPage, which sends to the login page
    if (isUnauthenticated(err)) {
      throw err;
    }
    return { error: (err as Error).message };
  }
}
