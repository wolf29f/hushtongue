import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { SessionProvider } from "./components/SessionProvider.tsx";
import { SettingsProvider } from "./components/SettingsProvider.tsx";
import "./index.css";
import { AppRoutes } from "./routes.tsx";
import { applyTheme, pickedTheme } from "./theme.ts";

// Before the settings load, so that a picked theme shows at once
const picked = pickedTheme();
if (picked) {
  applyTheme(picked);
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SettingsProvider>
      <SessionProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </SessionProvider>
    </SettingsProvider>
  </StrictMode>,
);
