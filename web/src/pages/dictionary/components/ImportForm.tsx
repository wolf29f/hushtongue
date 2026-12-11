import type { SubmitEvent } from "react";
import { importDictionary } from "../../../api/dictimport.ts";
import { useAction } from "../../../lib/useAction.ts";
import { readBase64 } from "../dictionary.ts";

/** ImportForm imports the dictionary exported by hushtongue v1. */
export function ImportForm({ onImported }: { onImported: () => void }) {
  const importing = useAction(async (file: File) => importDictionary(await readBase64(file)));
  const result = importing.result;

  async function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await importing.run(new FormData(form).get("file") as File)) {
      form.reset();
      onImported();
    }
  }

  return (
    <details className="rounded border border-line px-3 py-2">
      <summary className="cursor-pointer py-1">Importer un dictionnaire de la v1</summary>
      <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2">
        <input
          type="file"
          name="file"
          accept=".json,application/json"
          required
          aria-label="Fichier d'export"
          className="min-w-0 flex-1 file:mr-3 file:rounded file:border file:border-edge file:bg-surface file:px-3 file:py-2 hover:file:bg-surface-hover"
        />
        <button
          type="submit"
          disabled={importing.pending}
          className="rounded bg-primary px-3 py-2 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {importing.pending ? "Import…" : "Importer"}
        </button>
      </form>
      <p className="mt-2 text-sm text-muted">
        Le fichier exporté depuis la v1. Les mots et traductions déjà présents sont gardés.
      </p>
      {result && (
        <p className="mt-2 text-success">
          {result.words_added} {result.words_added > 1 ? "mots" : "mot"} et{" "}
          {result.translations_added} {result.translations_added > 1 ? "traductions" : "traduction"}{" "}
          ajoutés.
        </p>
      )}
      {importing.error && <p className="mt-2 text-danger">{importing.error.message}</p>}
    </details>
  );
}
