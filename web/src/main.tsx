import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { LocaleProvider } from "./components/LocaleProvider.tsx";
import { SessionProvider } from "./components/SessionProvider.tsx";
import { SettingsProvider } from "./components/SettingsProvider.tsx";
import "./index.css";
import { applyLocale, localeToShow } from "./locale.ts";
import { AppRoutes } from "./routes.tsx";
import { applyTheme, pickedTheme } from "./theme.ts";

// Before the settings load, so that a picked theme shows at once
const picked = pickedTheme();
if (picked) {
  applyTheme(picked);
}
applyLocale(localeToShow());

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <LocaleProvider>
      <SettingsProvider>
        <SessionProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </SessionProvider>
      </SettingsProvider>
    </LocaleProvider>
  </StrictMode>,
);
