import { type SubmitEvent, useEffect, useRef } from "react";
import { Link, useNavigate, useNavigationType, useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import {
  getWord,
  kindRoot,
  langCon,
  type Language,
  langSource,
  listWords,
} from "../../api/words.ts";
import { useAction } from "../../lib/useAction.ts";
import { useResource } from "../../lib/useResource.ts";
import { useMessages } from "../../locale.ts";
import { addOrFindWord } from "../../services/words.ts";
import { useSession } from "../../session.ts";
import { useSettings } from "../../settings.ts";
import { ImportForm } from "./components/ImportForm.tsx";
import { Pagination } from "./components/Pagination.tsx";

/**
 * DictionaryPage lists the words of a language, filtered by search, with the word just added or
 * found. lang defaults to source for the GM, con for a player.
 */
export function DictionaryPage() {
  const [params, setParams] = useSearchParams();
  const { me } = useSession();
  let lang = params.get("lang") as Language;
  if (lang !== langSource && lang !== langCon) {
    lang = me?.role === "gm" ? langSource : langCon;
  }
  const search = params.get("search") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const added = params.has("added");
  const shownID = Number(params.get("added") ?? params.get("existing"));

  const words = useResource(
    (signal) => listWords(lang, search, page, signal),
    `${lang}|${search}|${page}`,
  );
  // On any page, so read on its own
  const shown = useResource(
    (signal) => (shownID ? getWord(shownID, signal) : Promise.resolve(undefined)),
    String(shownID),
  );
  const navigate = useNavigate();
  const addition = useAction(async (text: string) => {
    const root = await addOrFindWord(lang, text);
    navigate(`?lang=${lang}&${root.added ? "added" : "existing"}=${root.id}`);
  });
  const filter = useDebouncedCallback((text: string) => {
    setParams({ lang, search: text }, { replace: true });
  }, 300);
  const settings = useSettings();
  const navigationType = useNavigationType();
  const field = useRef<HTMLInputElement>(null);
  const messages = useMessages();

  // Empties the field when the search is reset, without losing the focus, a pending filter would
  // undo it
  useEffect(() => {
    if (search === "" && field.current) {
      filter.cancel();
      field.current.value = "";
    }
  }, [search, words.data, filter]);

  // Focus for the next word, but not on history navigation (phone keyboard)
  useEffect(() => {
    if (shown.data && navigationType !== "POP") {
      field.current?.focus();
    }
  }, [shown.data, navigationType]);

  // A pending filter would undo the navigation to the added word
  async function add(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    filter.cancel();
    if (await addition.run(String(new FormData(e.currentTarget).get("text")))) {
      words.reload();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <title>{`${messages.menu.dictionary} · hushtongue`}</title>
      <header className="page-header" data-page="dictionary">
        <h1 className="text-2xl font-semibold">{messages.menu.dictionary}</h1>
      </header>
      <ImportForm onImported={words.reload} />

      <nav className="flex gap-2">
        {[langSource, langCon].map((language) => (
          <Link
            key={language}
            to={`?${new URLSearchParams({ lang: language, search })}`}
            className={
              language === lang
                ? "rounded bg-primary px-3 py-1 font-medium text-on-primary"
                : "rounded border border-edge px-3 py-1 hover:bg-surface-hover"
            }
          >
            {settings.languages[language]}
          </Link>
        ))}
      </nav>

      {/* Typing filters, Enter adds */}
      <form onSubmit={add} className="flex gap-2">
        <input
          type="search"
          ref={field}
          name="text"
          defaultValue={search}
          onChange={(e) => filter(e.target.value)}
          aria-label={messages.dictionary.searchOrAdd}
          placeholder={messages.dictionary.searchOrAdd}
          required
          className="min-w-0 flex-1 rounded border border-edge px-3 py-2"
        />
        <button
          type="submit"
          disabled={addition.pending}
          className="rounded bg-primary px-3 py-2 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {messages.common.add}
        </button>
      </form>
      {addition.error && <p className="text-danger">{addition.error.message}</p>}
      {shown.data && (
        <p className="rounded border border-success-edge bg-success-soft px-3 py-2">
          {messages.dictionary.shown(shown.data.text, added)}{" "}
          <Link to={`/dictionary/${shown.data.id}`} className="font-medium text-link underline">
            {messages.dictionary.openSheet}
          </Link>
        </p>
      )}

      {/* The field stays while the list is read, to keep the focus */}
      {words.error && <p className="text-danger">{words.error}</p>}
      {!words.data ? (
        !words.error && <p className="text-faint">{messages.common.loading}</p>
      ) : words.data.words.length === 0 ? (
        <p className="empty-state text-muted" data-empty={search ? "search" : "dictionary"}>
          {search ? messages.dictionary.noMatch(search) : messages.dictionary.noWords}
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {words.data.words.map((word) => (
            <li key={word.id}>
              <Link
                to={`/dictionary/${word.id}`}
                className={`flex items-baseline gap-2 px-1 py-2 hover:bg-surface-muted ${word.id === shown.data?.id ? "bg-success-soft" : ""}`}
              >
                {word.text}
                {word.kind !== kindRoot && (
                  <span className="text-sm text-faint">{messages.kinds[word.kind]}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {words.data && words.data.pages > 1 && (
        <Pagination
          page={page}
          pages={words.data.pages}
          total={words.data.total}
          href={(page) => `?${new URLSearchParams({ lang, search, page: String(page) })}`}
        />
      )}
    </div>
  );
}
