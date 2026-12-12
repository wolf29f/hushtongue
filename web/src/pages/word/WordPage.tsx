import { type SubmitEvent, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import {
  changeWordKind,
  deleteWord,
  existingWordID,
  getWord,
  type Kind,
  kindPrefix,
  kindRoot,
  kindSuffix,
  langSource,
  mergeWords,
  renameWord,
} from "../../api/words.ts";
import { useAction } from "../../lib/useAction.ts";
import { useResource } from "../../lib/useResource.ts";
import { useMessages } from "../../locale.ts";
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
  const messages = useMessages();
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
      !window.confirm(messages.word.confirmKind(messages.kinds[kind], word.translations.length))
    ) {
      return;
    }
    if (await kindChange.run(id, kind)) {
      sheet.reload();
    }
  }

  function remove() {
    if (window.confirm(messages.word.confirmDelete)) {
      void deletion.run(word.lang);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <title>{`${word.text} · hushtongue`}</title>
      <div className="flex flex-col gap-1">
        <Link
          to={`/dictionary?lang=${word.lang}`}
          className="rounded px-2 py-2 text-sm text-link hover:bg-surface-hover"
        >
          ← {messages.menu.dictionary}
        </Link>
        {editingText ? (
          <form onSubmit={rename} className="flex flex-wrap gap-2">
            <input
              name="text"
              defaultValue={word.text}
              onKeyDown={(e) => e.key === "Escape" && setEditingText(false)}
              aria-label={messages.word.text}
              required
              autoFocus
              className="min-w-0 flex-1 rounded border border-edge px-3 py-1 text-xl"
            />
            <button
              type="submit"
              className="rounded bg-primary px-3 py-1 font-medium text-on-primary hover:bg-primary-hover"
            >
              {messages.word.rename}
            </button>
            <button
              type="button"
              onClick={() => setEditingText(false)}
              className="rounded border border-edge px-3 py-1 hover:bg-surface-hover"
            >
              {messages.common.cancel}
            </button>
          </form>
        ) : (
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-semibold">{word.text}</h1>
            <button
              type="button"
              onClick={() => setEditingText(true)}
              disabled={renaming.pending}
              className="rounded px-2 py-2 text-sm text-link hover:bg-surface-hover disabled:opacity-50"
            >
              {messages.word.rename}
            </button>
          </div>
        )}
        {mergeID ? (
          <div className="flex flex-wrap items-center gap-2 rounded border border-warning-edge bg-warning-soft p-3">
            <span className="flex-1">
              {renaming.error?.message} {messages.word.mergePrompt}
            </span>
            <button
              type="button"
              onClick={() => void merging.run(mergeID)}
              disabled={merging.pending}
              className="rounded bg-primary px-3 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
            >
              {messages.word.merge}
            </button>
            <button
              type="button"
              onClick={() => renaming.reset()}
              className="rounded border border-edge px-3 py-2 text-sm hover:bg-surface"
            >
              {messages.common.cancel}
            </button>
            {merging.error && <p className="w-full text-danger">{merging.error.message}</p>}
          </div>
        ) : (
          renaming.error && <p className="text-danger">{renaming.error.message}</p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-muted">
          <span>{settings.languages[word.lang]},</span>
          {gm ? (
            <div role="group" aria-label={messages.word.kind} className="flex">
              {[kindRoot, kindPrefix, kindSuffix].map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => void changeKind(kind)}
                  disabled={kindChange.pending || kind === word.kind}
                  aria-pressed={kind === word.kind}
                  className="border border-edge px-3 py-2 text-sm not-first:-ml-px first:rounded-l last:rounded-r hover:bg-surface-hover disabled:hover:bg-transparent aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
                >
                  {messages.kinds[kind]}
                </button>
              ))}
            </div>
          ) : (
            <span>{messages.kinds[word.kind]}</span>
          )}
        </div>
        {kindChange.error && (
          <p className="text-danger">
            {kindChange.error.message}{" "}
            {kindCollisionID && (
              <Link to={`/dictionary/${kindCollisionID}`} className="underline">
                {messages.word.seeWord}
              </Link>
            )}
          </p>
        )}
        {sheet.error && <p className="text-danger">{sheet.error}</p>}
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-semibold">{messages.word.translations}</h2>
          {search === null && (
            <Link
              to="?search="
              className="rounded px-2 py-2 text-sm text-link hover:bg-surface-hover"
            >
              {messages.word.addTranslation}
            </Link>
          )}
          {gm && word.lang === langSource && (
            <Link
              to={`/dictionary/${word.id}/translation-proposals`}
              className="rounded px-2 py-2 text-sm text-link hover:bg-surface-hover"
            >
              {messages.word.generateTranslation}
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
          <p className="text-muted">{messages.word.noTranslations}</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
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
          className="rounded border border-danger-edge px-3 py-2 text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          {messages.word.deleteWord}
        </button>
        {deletion.error && <p className="text-danger">{deletion.error.message}</p>}
      </div>
    </div>
  );
}
