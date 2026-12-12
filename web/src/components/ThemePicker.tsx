import { useState } from "react";
import { useMessages } from "../locale.ts";
import { useSettings } from "../settings.ts";
import { applyTheme, saveTheme, type Theme, themes, themeToShow } from "../theme.ts";

/** ThemePicker lets the user pick the theme, remembered on this browser. */
export function ThemePicker() {
  const settings = useSettings();
  const messages = useMessages();
  const [theme, setTheme] = useState(() => themeToShow(settings.default_theme));

  function pick(picked: Theme) {
    saveTheme(picked);
    applyTheme(picked);
    setTheme(picked);
  }

  return (
    <select
      aria-label={messages.themes.label}
      value={theme}
      onChange={(e) => pick(e.target.value as Theme)}
      className="rounded border border-edge px-1 py-2"
    >
      {themes.map((option) => (
        <option key={option} value={option}>
          {messages.themes[option]}
        </option>
      ))}
    </select>
  );
}
