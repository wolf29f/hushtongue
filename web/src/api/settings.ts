import type { Theme } from "../theme.ts";
import { request } from "./client.ts";

/** Settings are the instance settings. */
export type Settings = {
  languages: {
    source: string;
    con: string;
  };
  default_theme: Theme;
};

export function getSettings(): Promise<Settings> {
  return request("GET", "/settings");
}
