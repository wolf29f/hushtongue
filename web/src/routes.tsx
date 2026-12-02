import { type MiddlewareFunction, type RouteObject, redirect } from "react-router";
import { layoutLoader } from "./components/layout.ts";
import { Layout } from "./components/Layout.tsx";
import { ComingSoonPage } from "./pages/coming-soon/ComingSoonPage.tsx";
import { dictionaryAction, dictionaryLoader, importAction } from "./pages/dictionary/dictionary.ts";
import { DictionaryPage } from "./pages/dictionary/DictionaryPage.tsx";
import { ErrorPage, LoadingPage, PageError } from "./pages/error/ErrorPage.tsx";
import { LoginLinkPage } from "./pages/login/LoginLinkPage.tsx";
import { loginLinkLoader, loginAction, loginLoader, logoutAction } from "./pages/login/login.ts";
import { LoginPage } from "./pages/login/LoginPage.tsx";
import { NotFoundPage } from "./pages/not-found/NotFoundPage.tsx";
import {
  createPlayerAction,
  deletePlayerAction,
  playersLoader,
  regenerateLoginLinkAction,
} from "./pages/players/players.ts";
import { PlayersPage } from "./pages/players/PlayersPage.tsx";
import {
  addTranslationAction,
  addWordsAction,
  translateLoader,
} from "./pages/translate/translate.ts";
import { TranslatePage } from "./pages/translate/TranslatePage.tsx";
import {
  applyProposalAction,
  translationProposalsAction,
  translationProposalsLoader,
} from "./pages/translation-proposals/translationProposals.ts";
import { TranslationProposalsPage } from "./pages/translation-proposals/TranslationProposalsPage.tsx";
import {
  addWordTranslationAction,
  deleteWordAction,
  kindAction,
  mergeAction,
  noteAction,
  renameAction,
  deleteTranslationAction,
  wordLoader,
} from "./pages/word/word.ts";
import { WordPage } from "./pages/word/WordPage.tsx";
import { currentUser } from "./session.ts";

/** sessionMiddleware sends to the login page without a session. */
const sessionMiddleware: MiddlewareFunction = async () => {
  if (!(await currentUser())) {
    throw redirect("/login");
  }
};

/** gmMiddleware sends a player home. */
const gmMiddleware: MiddlewareFunction = async () => {
  if ((await currentUser())?.role !== "gm") {
    throw redirect("/");
  }
};

// The routes of the app: middlewares run first, then loaders; after an
// action, the loaders run again.
export const routes: RouteObject[] = [
  {
    ErrorBoundary: ErrorPage,
    HydrateFallback: LoadingPage,
    children: [
      { path: "/login", loader: loginLoader, action: loginAction, Component: LoginPage },
      { path: "/login/:token", loader: loginLinkLoader, Component: LoginLinkPage },
      { path: "/logout", action: logoutAction },
      {
        middleware: [sessionMiddleware],
        loader: layoutLoader,
        Component: Layout,
        // Keeps the menu when a page fails
        children: [
          {
            ErrorBoundary: PageError,
            children: [
              { index: true, loader: translateLoader, Component: TranslatePage },
              // Forms of the translation page: a token's root may not exist yet, hence no
              // dictionary/:id route
              { path: "translate/words", action: addWordsAction, Component: NotFoundPage },
              {
                path: "translate/translations",
                action: addTranslationAction,
                Component: NotFoundPage,
              },
              {
                path: "dictionary",
                loader: dictionaryLoader,
                action: dictionaryAction,
                Component: DictionaryPage,
              },
              { path: "dictionary/:id", loader: wordLoader, Component: WordPage },
              // Form actions, sent with fetchers
              { path: "dictionary/import", action: importAction, Component: NotFoundPage },
              { path: "dictionary/:id/text", action: renameAction, Component: NotFoundPage },
              { path: "dictionary/:id/merge", action: mergeAction, Component: NotFoundPage },
              { path: "dictionary/:id/delete", action: deleteWordAction, Component: NotFoundPage },
              {
                path: "dictionary/:id/translations",
                action: addWordTranslationAction,
                Component: NotFoundPage,
              },
              { path: "translations/:id/note", action: noteAction, Component: NotFoundPage },
              {
                path: "translations/:id/delete",
                action: deleteTranslationAction,
                Component: NotFoundPage,
              },
              { path: "texts", element: <ComingSoonPage title="Textes" /> },
              {
                middleware: [gmMiddleware],
                children: [
                  {
                    path: "players",
                    loader: playersLoader,
                    action: createPlayerAction,
                    Component: PlayersPage,
                  },
                  {
                    path: "players/:id/login-link",
                    action: regenerateLoginLinkAction,
                    Component: NotFoundPage,
                  },
                  {
                    path: "players/:id/delete",
                    action: deletePlayerAction,
                    Component: NotFoundPage,
                  },
                  { path: "dictionary/:id/kind", action: kindAction, Component: NotFoundPage },
                  {
                    path: "dictionary/:id/translation-proposals/apply",
                    action: applyProposalAction,
                    Component: NotFoundPage,
                  },
                  {
                    path: "dictionary/:id/translation-proposals",
                    loader: translationProposalsLoader,
                    action: translationProposalsAction,
                    Component: TranslationProposalsPage,
                  },
                ],
              },
              { path: "*", Component: NotFoundPage },
            ],
          },
        ],
      },
    ],
  },
];
