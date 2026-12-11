import { type ReactNode, useEffect, useState } from "react";
import { getSettings, type Settings } from "../api/settings.ts";
import { LoadingPage, PageError } from "../pages/error/ErrorPage.tsx";
import { SettingsContext } from "../settings.ts";
import { applyTheme, themeToShow } from "../theme.ts";

/** SettingsProvider loads the instance settings once, for useSettings. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    getSettings().then(
      (loaded) => {
        applyTheme(themeToShow(loaded.default_theme));
        setSettings(loaded);
      },
      (err: Error) => setError(err.message),
    );
  }, []);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center p-6">
        <PageError message={error} />
      </main>
    );
  }
  if (!settings) {
    return <LoadingPage />;
  }
  return <SettingsContext value={settings}>{children}</SettingsContext>;
}
