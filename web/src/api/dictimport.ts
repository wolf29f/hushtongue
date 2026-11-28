import { request } from "./client.ts";

/** ImportResult counts what an import added. */
export type ImportResult = {
  words_added: number;
  translations_added: number;
};

/** importDictionary imports the export file of hushtongue v1, encoded in base64. */
export function importDictionary(file: string): Promise<ImportResult> {
  return request("POST", "/import", { file });
}
