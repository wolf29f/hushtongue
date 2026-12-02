import { type SubmitEvent, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  changeWordKind,
  deleteWord,
  existingWordID,
  getWord,
  type Kind,
  kindLabels,
  kindPrefix,
  kindRoot,
  kindSuffix,
  langSource,
  mergeWords,
  renameWord,
} from "../../api/words.ts";
import { useAction } from "../../lib/useAction.ts";
import { useResource } from "../../lib/useResource.ts";
import { otherLanguage } from "../../services/words.ts";
import { useSession } from "../../session.ts";
import { useSettings } from "../../settings.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";
import { TranslationPicker } from "./components/TranslationPicker.tsx";
import { TranslationRow } from "./components/TranslationRow.tsx";

/** WordPage is the sheet of a word. */
export function WordPage() {
  const { id } = useParams();
  // The page stays mounted between words: key resets its state and its data
  return <WordSheet key={id} id={Number(id)} />;
}

function WordSheet({ id }: { id: number }) {
  const sheet = useResource((signal) => getWord(id, signal), String(id));
  const gm = useSession().me?.role === "gm";
  const [params] = useSearchParams();
  const search = params.get("search");
  const navigate = useNavigate();
  const renaming = useAction(renameWord);
  const merging = useAction(async (into: number) => {
    await mergeWords(id, into);
    navigate(`/dictionary/${into}`);
  });
  const kindChange = useAction(changeWordKind);
  const deletion = useAction(async (lang: string) => {
    await deleteWord(id);
    navigate(`/dictionary?lang=${lang}`);
  });
  const [editingText, setEditingText] = useState(false);
  const settings = useSettings();
  const mergeID = existingWordID(renaming.error);
  const kindCollisionID = existingWordID(kindChange.error);

  if (!sheet.data) {
    return sheet.error ? <PageError message={sheet.error} /> : <LoadingPage />;
  }
  const word = sheet.data;

  async function rename(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setEditingText(false);
    if (await renaming.run(id, String(new FormData(e.currentTarget).get("text")))) {
      sheet.reload();
    }
  }

  async function changeKind(kind: Kind) {
    if (
      word.translations.length > 0 &&
      !window.confirm(
        `Passer en ${kindLabels[kind]} ? Ses ${word.translations.length} traductions seront supprimées.`,
      )
    ) {
      return;
    }
    if (await kindChange.run(id, kind)) {
      sheet.reload();
    }
  }

  function remove() {
    if (window.confirm("Supprimer ce mot ? Ses traductions seront aussi supprimées.")) {
      void deletion.run(word.lang);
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
        {editingText ? (
          <form onSubmit={rename} className="flex flex-wrap gap-2">
            <input
              name="text"
              defaultValue={word.text}
              onKeyDown={(e) => e.key === "Escape" && setEditingText(false)}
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
              onClick={() => setEditingText(false)}
              className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-100"
            >
              Annuler
            </button>
          </form>
        ) : (
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-semibold">{word.text}</h1>
            <button
              type="button"
              onClick={() => setEditingText(true)}
              disabled={renaming.pending}
              className="rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100 disabled:opacity-50"
            >
              Renommer
            </button>
          </div>
        )}
        {mergeID ? (
          <div className="flex flex-wrap items-center gap-2 rounded border border-amber-300 bg-amber-50 p-3">
            <span className="flex-1">
              {renaming.error?.message} Fusionner les deux mots ? Leurs traductions seront
              regroupées.
            </span>
            <button
              type="button"
              onClick={() => void merging.run(mergeID)}
              disabled={merging.pending}
              className="rounded bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-50"
            >
              Fusionner
            </button>
            <button
              type="button"
              onClick={() => renaming.reset()}
              className="rounded border border-gray-300 px-3 py-2 text-sm hover:bg-white"
            >
              Annuler
            </button>
            {merging.error && <p className="w-full text-red-700">{merging.error.message}</p>}
          </div>
        ) : (
          renaming.error && <p className="text-red-700">{renaming.error.message}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-gray-600">
          <span>{settings.languages[word.lang]},</span>
          {gm ? (
            <div role="group" aria-label="Type du mot" className="flex">
              {[kindRoot, kindPrefix, kindSuffix].map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => void changeKind(kind)}
                  disabled={kindChange.pending || kind === word.kind}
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
        {kindChange.error && (
          <p className="text-red-700">
            {kindChange.error.message}{" "}
            {kindCollisionID && (
              <Link to={`/dictionary/${kindCollisionID}`} className="underline">
                Voir le mot
              </Link>
            )}
          </p>
        )}
        {sheet.error && <p className="text-red-700">{sheet.error}</p>}
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-semibold">Traductions</h2>
          {search === null && (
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

        {search !== null && (
          <TranslationPicker
            word={word}
            search={search}
            language={settings.languages[otherLanguage(word.lang)]}
            onAdded={sheet.reload}
          />
        )}

        {word.translations.length === 0 ? (
          <p className="text-gray-600">Aucune traduction.</p>
        ) : (
          <ul className="divide-y divide-gray-200 border-y border-gray-200">
            {word.translations.map((translation) => (
              <TranslationRow
                key={translation.id}
                translation={translation}
                onChanged={sheet.reload}
              />
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col items-start gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={deletion.pending}
          className="rounded border border-red-300 px-3 py-2 text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer le mot
        </button>
        {deletion.error && <p className="text-red-700">{deletion.error.message}</p>}
      </div>
    </div>
  );
}
