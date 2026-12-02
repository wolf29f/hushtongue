import { Route, Routes } from "react-router";
import { Layout } from "./components/Layout.tsx";
import { RequireGM } from "./components/RequireGM.tsx";
import { RequireSession } from "./components/RequireSession.tsx";
import { ComingSoonPage } from "./pages/coming-soon/ComingSoonPage.tsx";
import { DictionaryPage } from "./pages/dictionary/DictionaryPage.tsx";
import { LoginLinkPage } from "./pages/login/LoginLinkPage.tsx";
import { LoginPage } from "./pages/login/LoginPage.tsx";
import { NotFoundPage } from "./pages/not-found/NotFoundPage.tsx";
import { PlayersPage } from "./pages/players/PlayersPage.tsx";
import { TranslatePage } from "./pages/translate/TranslatePage.tsx";
import { TranslationProposalsPage } from "./pages/translation-proposals/TranslationProposalsPage.tsx";
import { WordPage } from "./pages/word/WordPage.tsx";

/** AppRoutes is the table of the pages: the routes only navigate, the pages read their data. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/login/:token" element={<LoginLinkPage />} />
      <Route element={<RequireSession />}>
        <Route element={<Layout />}>
          <Route path="/" element={<TranslatePage />} />
          <Route path="/dictionary" element={<DictionaryPage />} />
          <Route path="/dictionary/:id" element={<WordPage />} />
          <Route path="/texts" element={<ComingSoonPage title="Textes" />} />
          <Route element={<RequireGM />}>
            <Route path="/players" element={<PlayersPage />} />
            <Route
              path="/dictionary/:id/translation-proposals"
              element={<TranslationProposalsPage />}
            />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
