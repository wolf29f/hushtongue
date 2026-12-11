import { request } from "./client.ts";

/** Settings are the instance settings. */
export type Settings = {
  languages: {
    source: string;
    con: string;
  };
  /** default_theme is the id of a theme, which the front may not know. */
  default_theme: string;
};

export function getSettings(): Promise<Settings> {
  return request("GET", "/settings");
}
