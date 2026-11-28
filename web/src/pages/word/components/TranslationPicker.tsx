import { useEffect, useRef } from "react";
import { Link, useFetcher, useSubmit } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import { kindLabels, kindRoot, type Word } from "../../../api/words.ts";
import type { addWordTranslationAction } from "../word.ts";

/** TranslationPicker links the word to an existing word, or with Enter to the typed one. */
export function TranslationPicker({
  wordID,
  search,
  results,
  language,
}: {
  wordID: number;
  search: string;
  results: Word[];
  language: string;
}) {
  const add = useFetcher<typeof addWordTranslationAction>();
  const busy = add.state !== "idle";
  const action = `/dictionary/${wordID}/translations`;
  const submit = useSubmit();
  const filter = useDebouncedCallback((text: string) => {
    submit({ search: text }, { method: "get", replace: true });
  }, 300);
  const field = useRef<HTMLInputElement>(null);

  // Empties the field when the search is reset, without losing the focus
  useEffect(() => {
    if (search === "" && field.current) {
      field.current.value = "";
    }
  }, [search, results]);

  return (
    <div className="flex flex-col gap-2 rounded border border-gray-300 p-3">
      {/* A pending filter would undo the redirect */}
      <add.Form
        method="post"
        action={action}
        onSubmit={() => filter.cancel()}
        className="flex gap-2"
      >
        <input
          type="search"
          ref={field}
          name="text"
          defaultValue={search}
          onChange={(e) => filter(e.target.value)}
          aria-label={`Traduction en ${language}`}
          placeholder={`Chercher ou ajouter un mot en ${language}`}
          required
          autoFocus
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Ajouter
        </button>
        <Link to="." className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100">
          Annuler
        </Link>
      </add.Form>
      {add.data?.error && <p className="text-red-700">{add.data.error}</p>}
      {results.length === 0 ? (
        <p className="text-sm text-gray-600">Aucun mot existant : Ajouter le crée.</p>
      ) : (
        <ul className="max-h-64 overflow-y-auto">
          {results.map((result) => (
            <li key={result.id}>
              <add.Form method="post" action={action} onSubmit={() => filter.cancel()}>
                <input type="hidden" name="word_id" value={result.id} />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-baseline gap-2 rounded px-2 py-1 text-left hover:bg-gray-100 disabled:opacity-50"
                >
                  {result.text}
                  {result.kind !== kindRoot && (
                    <span className="text-sm text-gray-500">{kindLabels[result.kind]}</span>
                  )}
                </button>
              </add.Form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
