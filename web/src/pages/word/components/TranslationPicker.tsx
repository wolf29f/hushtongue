import { type SubmitEvent, useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import {
  addTranslation,
  addTranslationText,
  kindLabels,
  kindRoot,
  listWords,
  type WordSheet,
} from "../../../api/words.ts";
import { otherLanguage } from "../../../services/words.ts";
import { useAction } from "../../../lib/useAction.ts";
import { useResource } from "../../../lib/useResource.ts";

/**
 * TranslationPicker links the word to an existing word of the other language containing search,
 * or with Enter to the typed one.
 */
export function TranslationPicker({
  word,
  search,
  language,
  onAdded,
}: {
  word: WordSheet;
  search: string;
  language: string;
  onAdded: () => void;
}) {
  const [, setParams] = useSearchParams();
  const results = useResource(
    (signal) => listWords(otherLanguage(word.lang), search.trim(), 1, signal),
    search,
  );
  const linked = new Set(word.translations.map((translation) => translation.word.id));
  const words = (results.data?.words ?? []).filter((result) => !linked.has(result.id));
  const addition = useAction((target: { wordID: number } | { text: string }) =>
    "wordID" in target
      ? addTranslation(word.id, target.wordID)
      : addTranslationText(word.id, target.text),
  );
  const filter = useDebouncedCallback((text: string) => {
    setParams({ search: text }, { replace: true });
  }, 300);
  const field = useRef<HTMLInputElement>(null);

  // Empties the field when the search is reset, without losing the focus
  useEffect(() => {
    if (search === "" && field.current) {
      field.current.value = "";
    }
  }, [search, results.data]);

  // Keeps the picker open, with an empty search, for the next translation
  async function add(target: { wordID: number } | { text: string }) {
    filter.cancel();
    if (await addition.run(target)) {
      setParams({ search: "" }, { replace: true });
      if (field.current) {
        field.current.value = "";
      }
      onAdded();
    }
  }

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    void add({ text: String(new FormData(e.currentTarget).get("text")) });
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-gray-300 p-3">
      <form onSubmit={submit} className="flex gap-2">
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
          disabled={addition.pending}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Ajouter
        </button>
        <Link to="." className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100">
          Annuler
        </Link>
      </form>
      {addition.error && <p className="text-red-700">{addition.error.message}</p>}
      {results.error && <p className="text-red-700">{results.error}</p>}
      {results.data && words.length === 0 ? (
        <p className="text-sm text-gray-600">Aucun mot existant : Ajouter le crée.</p>
      ) : (
        <ul className="max-h-64 overflow-y-auto">
          {words.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                onClick={() => void add({ wordID: result.id })}
                disabled={addition.pending}
                className="flex w-full items-baseline gap-2 rounded px-2 py-1 text-left hover:bg-gray-100 disabled:opacity-50"
              >
                {result.text}
                {result.kind !== kindRoot && (
                  <span className="text-sm text-gray-500">{kindLabels[result.kind]}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
