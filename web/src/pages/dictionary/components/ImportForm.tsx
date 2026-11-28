import { useEffect, useRef } from "react";
import { useFetcher } from "react-router";
import type { importAction } from "../dictionary.ts";

/** ImportForm imports the dictionary exported by hushtongue v1. */
export function ImportForm() {
  const importing = useFetcher<typeof importAction>();
  const form = useRef<HTMLFormElement>(null);
  const result = importing.data?.result;

  useEffect(() => {
    if (importing.data?.result) {
      form.current?.reset();
    }
  }, [importing.data]);

  return (
    <details className="rounded border border-gray-200 px-3 py-2">
      <summary className="cursor-pointer py-1">Importer un dictionnaire de la v1</summary>
      <importing.Form
        method="post"
        action="/dictionary/import"
        encType="multipart/form-data"
        ref={form}
        className="mt-2 flex flex-wrap items-center gap-2"
      >
        <input
          type="file"
          name="file"
          accept=".json,application/json"
          required
          aria-label="Fichier d'export"
          className="min-w-0 flex-1 file:mr-3 file:rounded file:border file:border-gray-300 file:bg-white file:px-3 file:py-2 hover:file:bg-gray-100"
        />
        <button
          type="submit"
          disabled={importing.state !== "idle"}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          {importing.state === "idle" ? "Importer" : "Import…"}
        </button>
      </importing.Form>
      <p className="mt-2 text-sm text-gray-600">
        Le fichier exporté depuis la v1. Les mots et traductions déjà présents sont gardés.
      </p>
      {result && (
        <p className="mt-2 text-green-700">
          {result.words_added} {result.words_added > 1 ? "mots" : "mot"} et{" "}
          {result.translations_added} {result.translations_added > 1 ? "traductions" : "traduction"}{" "}
          ajoutés.
        </p>
      )}
      {importing.data?.error && <p className="mt-2 text-red-700">{importing.data.error}</p>}
    </details>
  );
}
