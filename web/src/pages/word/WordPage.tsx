import { type SubmitEvent, useState } from "react";
import { Link, useFetcher, useLoaderData } from "react-router";
import {
  type Kind,
  kindLabels,
  kindPrefix,
  kindRoot,
  kindSuffix,
  langSource,
  otherLanguage,
} from "../../api/words.ts";
import { useSettings } from "../../settings.ts";
import { TranslationPicker } from "./components/TranslationPicker.tsx";
import { TranslationRow } from "./components/TranslationRow.tsx";
import type {
  deleteWordAction,
  kindAction,
  mergeAction,
  renameAction,
  wordLoader,
} from "./word.ts";

/** WordPage is the sheet of a word. */
export function WordPage() {
  const { word } = useLoaderData<typeof wordLoader>();
  // The page stays mounted between words: key resets its state
  return <WordSheet key={word.id} />;
}

function WordSheet() {
  const { gm, word, search, results } = useLoaderData<typeof wordLoader>();
  const rename = useFetcher<typeof renameAction>();
  const merge = useFetcher<typeof mergeAction>();
  const kindChange = useFetcher<typeof kindAction>();
  const deletion = useFetcher<typeof deleteWordAction>();
  const [renaming, setRenaming] = useState(false);
  const settings = useSettings();

  function changeKind(kind: Kind) {
    if (
      word.translations.length > 0 &&
      !window.confirm(
        `Passer en ${kindLabels[kind]} ? Ses ${word.translations.length} traductions seront supprimées.`,
      )
    ) {
      return;
    }
    kindChange.submit({ kind }, { method: "post", action: `/dictionary/${word.id}/kind` });
  }

  function confirmDelete(e: SubmitEvent) {
    if (!window.confirm("Supprimer ce mot ? Ses traductions seront aussi supprimées.")) {
      e.preventDefault();
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <title>{`${word.text} · hushtongue`}</title>
      <div className="flex flex-col gap-1">
        <Link
          to={`/dictionary?lang=${word.lang}`}
          className="rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100"
        >
          ← Dictionnaire
        </Link>
        {renaming ? (
          <rename.Form
            method="post"
            action={`/dictionary/${word.id}/text`}
            onSubmit={() => setRenaming(false)}
            className="flex flex-wrap gap-2"
          >
            <input
              name="text"
              defaultValue={word.text}
              onKeyDown={(e) => e.key === "Escape" && setRenaming(false)}
              aria-label="Texte du mot"
              required
              autoFocus
              className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-1 text-xl"
            />
            <button
              type="submit"
              className="rounded bg-blue-700 px-3 py-1 font-medium text-white hover:bg-blue-800"
            >
              Renommer
            </button>
            <button
              type="button"
              onClick={() => setRenaming(false)}
              className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-100"
            >
              Annuler
            </button>
          </rename.Form>
        ) : (
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-semibold">{word.text}</h1>
            <button
              type="button"
              onClick={() => setRenaming(true)}
              disabled={rename.state !== "idle"}
              className="rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100 disabled:opacity-50"
            >
              Renommer
            </button>
          </div>
        )}
        {rename.data?.existingID ? (
          <merge.Form
            method="post"
            action={`/dictionary/${word.id}/merge`}
            className="flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 p-3"
          >
            <input type="hidden" name="into" value={rename.data.existingID} />
            <span className="flex-1">
              {rename.data.error} Fusionner les deux mots ? Leurs traductions seront regroupées.
            </span>
            <button
              type="submit"
              disabled={merge.state !== "idle"}
              className="rounded bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Fusionner
            </button>
            <button
              type="button"
              onClick={() => rename.reset()}
              className="rounded border border-gray-300 px-3 py-2 text-sm hover:bg-white"
            >
              Annuler
            </button>
            {merge.data?.error && <p className="w-full text-red-700">{merge.data.error}</p>}
          </merge.Form>
        ) : (
          rename.data?.error && <p className="text-red-700">{rename.data.error}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-gray-600">
          <span>{settings.languages[word.lang]},</span>
          {gm ? (
            <div role="group" aria-label="Type du mot" className="flex">
              {[kindRoot, kindPrefix, kindSuffix].map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => changeKind(kind)}
                  disabled={kindChange.state !== "idle" || kind === word.kind}
                  aria-pressed={kind === word.kind}
                  className="border border-gray-300 px-3 py-2 text-sm not-first:-ml-px first:rounded-l last:rounded-r hover:bg-gray-100 disabled:hover:bg-transparent aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white"
                >
                  {kindLabels[kind]}
                </button>
              ))}
            </div>
          ) : (
            <span>{kindLabels[word.kind]}</span>
          )}
        </div>
        {kindChange.data?.error && (
          <p className="text-red-700">
            {kindChange.data.error}{" "}
            {kindChange.data.existingID && (
              <Link to={`/dictionary/${kindChange.data.existingID}`} className="underline">
                Voir le mot
              </Link>
            )}
          </p>
        )}
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-semibold">Traductions</h2>
          {results === null && (
            <Link
              to="?search="
              className="rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100"
            >
              Ajouter une traduction
            </Link>
          )}
          {gm && word.lang === langSource && (
            <Link
              to={`/dictionary/${word.id}/translation-proposals`}
              className="rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100"
            >
              Générer une traduction
            </Link>
          )}
        </div>

        {results !== null && (
          <TranslationPicker
            wordID={word.id}
            search={search ?? ""}
            results={results}
            language={settings.languages[otherLanguage(word.lang)]}
          />
        )}

        {word.translations.length === 0 ? (
          <p className="text-gray-600">Aucune traduction.</p>
        ) : (
          <ul className="divide-y divide-gray-200 border-y border-gray-200">
            {word.translations.map((translation) => (
              <TranslationRow key={translation.id} translation={translation} />
            ))}
          </ul>
        )}
      </section>

      <deletion.Form
        method="post"
        action={`/dictionary/${word.id}/delete`}
        onSubmit={confirmDelete}
        className="flex flex-col items-start gap-2"
      >
        <input type="hidden" name="lang" value={word.lang} />
        <button
          type="submit"
          disabled={deletion.state !== "idle"}
          className="rounded border border-red-300 px-3 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer le mot
        </button>
        {deletion.data?.error && <p className="text-red-700">{deletion.data.error}</p>}
      </deletion.Form>
    </div>
  );
}
