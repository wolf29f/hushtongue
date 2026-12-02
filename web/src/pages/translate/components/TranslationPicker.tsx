import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { useDebounce } from "use-debounce";
import type { Token } from "../../../api/translate.ts";
import {
  kindLabels,
  kindRoot,
  type Language,
  langSource,
  listWords,
  otherLanguage,
  type Word,
} from "../../../api/words.ts";
import { useSettings } from "../../../settings.ts";
import type { addTranslationAction } from "../translate.ts";
import { TranslationGenerator } from "./TranslationGenerator.tsx";

/** TranslationPicker links the token to an existing word, or with Enter to the typed one. */
export function TranslationPicker({
  gm,
  lang,
  token,
  onClose,
}: {
  gm: boolean;
  lang: Language;
  token: Token;
  onClose: () => void;
}) {
  const add = useFetcher<typeof addTranslationAction>();
  const [search, setSearch] = useState("");
  const [typedSearch] = useDebounce(search, 300);
  const [results, setResults] = useState<{ words: Word[]; error?: string }>();
  const other = otherLanguage(lang);
  const language = useSettings().languages[other];
  const busy = add.state !== "idle";
  const linked = new Set(token.translations.map((translation) => translation.word.id));
  const words = (results?.words ?? []).filter((word) => !linked.has(word.id));

  // Lists the words containing search, after a pause in typing
  useEffect(() => {
    const controller = new AbortController();
    listWords(other, typedSearch.trim(), 1, controller.signal).then(
      ({ words }) => setResults({ words }),
      (err: unknown) => {
        if (!controller.signal.aborted) {
          setResults({ words: [], error: (err as Error).message });
        }
      },
    );
    return () => controller.abort();
  }, [other, typedSearch]);

  useEffect(() => {
    if (add.state === "idle" && add.data && !add.data.error) {
      onClose();
    }
  }, [add.state, add.data, onClose]);

  // The token's root, stored first when unknown
  const root = (
    <>
      <input type="hidden" name="lang" value={lang} />
      <input type="hidden" name="token" value={token.text} />
      {token.root_id && <input type="hidden" name="root_id" value={token.root_id} />}
    </>
  );

  return (
    <div className="flex flex-col gap-2 rounded border border-gray-300 p-3">
      <h2 className="font-medium">Traduction de « {token.text} »</h2>
      <add.Form
        method="post"
        action="/translate/translations"

        className="flex gap-2"
      >
        {root}
        <input
          type="search"
          name="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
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
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100"
        >
          Annuler
        </button>
      </add.Form>
      {gm && lang === langSource && (
        <TranslationGenerator lang={lang} token={token} onApplied={onClose} />
      )}
      {add.data?.error && <p className="text-red-700">{add.data.error}</p>}
      {results?.error && <p className="text-red-700">{results.error}</p>}
      {results && !results.error && words.length === 0 ? (
        <p className="text-sm text-gray-600">Aucun mot existant : Ajouter le crée.</p>
      ) : (
        <ul className="max-h-64 overflow-y-auto">
          {words.map((word) => (
            <li key={word.id}>
              <add.Form method="post" action="/translate/translations">
                {root}
                <input type="hidden" name="target_id" value={word.id} />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex w-full items-baseline gap-2 rounded px-2 py-1 text-left hover:bg-gray-100 disabled:opacity-50"
                >
                  {word.text}
                  {word.kind !== kindRoot && (
                    <span className="text-sm text-gray-500">{kindLabels[word.kind]}</span>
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
