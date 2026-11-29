import { useEffect, useRef } from "react";
import {
  Form,
  Link,
  useActionData,
  useLoaderData,
  useNavigation,
  useNavigationType,
  useSubmit,
} from "react-router";
import { useDebouncedCallback } from "use-debounce";
import { kindLabels, kindRoot, langCon, langSource } from "../../api/words.ts";
import { useSettings } from "../../settings.ts";
import type { dictionaryAction, dictionaryLoader } from "./dictionary.ts";
import { ImportForm } from "./components/ImportForm.tsx";
import { Pagination } from "./components/Pagination.tsx";

/** DictionaryPage lists the words of a language. */
export function DictionaryPage() {
  const { lang, search, page, words, total, pages, shown, added } =
    useLoaderData<typeof dictionaryLoader>();
  const result = useActionData<typeof dictionaryAction>();
  const busy = useNavigation().state === "submitting";
  const submit = useSubmit();
  const filter = useDebouncedCallback((text: string) => {
    submit({ lang, search: text }, { method: "get", replace: true });
  }, 300);
  const settings = useSettings();
  const navigationType = useNavigationType();
  const field = useRef<HTMLInputElement>(null);

  // Empties the field when the search is reset, without losing the focus
  useEffect(() => {
    if (search === "" && field.current) {
      field.current.value = "";
    }
  }, [search, words]);

  // Focus for the next word, but not on history navigation (phone keyboard)
  useEffect(() => {
    if (shown && navigationType !== "POP") {
      field.current?.focus();
    }
  }, [shown, navigationType]);

  return (
    <div className="flex flex-col gap-4">
      <title>Dictionnaire · hushtongue</title>
      <h1 className="text-2xl font-semibold">Dictionnaire</h1>
      <ImportForm />

      <nav className="flex gap-2">
        {[langSource, langCon].map((language) => (
          <Link
            key={language}
            to={`?${new URLSearchParams({ lang: language, search })}`}
            className={
              language === lang
                ? "rounded bg-blue-700 px-3 py-1 font-medium text-white"
                : "rounded border border-gray-300 px-3 py-1 hover:bg-gray-100"
            }
          >
            {settings.languages[language]}
          </Link>
        ))}
      </nav>

      {/* Typing filters, Enter adds. A pending filter would undo the redirect */}
      <Form method="post" onSubmit={() => filter.cancel()} className="flex gap-2">
        <input type="hidden" name="lang" value={lang} />
        <input
          type="search"
          ref={field}
          name="text"
          defaultValue={search}
          onChange={(e) => filter(e.target.value)}
          aria-label="Chercher ou ajouter un mot"
          placeholder="Chercher ou ajouter un mot"
          required
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Ajouter
        </button>
      </Form>
      {result?.error && <p className="text-red-700">{result.error}</p>}
      {shown && (
        <p className="rounded border border-green-300 bg-green-50 px-3 py-2">
          « {shown.text} » {added ? "ajouté" : "existe déjà"}.{" "}
          <Link to={`/dictionary/${shown.id}`} className="font-medium text-blue-700 underline">
            Ouvrir la fiche
          </Link>
        </p>
      )}

      {words.length === 0 ? (
        <p className="text-gray-600">
          {search ? `Aucun mot ne contient « ${search} ». Entrée l'ajoute.` : "Aucun mot."}
        </p>
      ) : (
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {words.map((word) => (
            <li key={word.id}>
              <Link
                to={`/dictionary/${word.id}`}
                className={`flex items-baseline gap-2 px-1 py-2 hover:bg-gray-50 ${word.id === shown?.id ? "bg-green-50" : ""}`}
              >
                {word.text}
                {word.kind !== kindRoot && (
                  <span className="text-sm text-gray-500">{kindLabels[word.kind]}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <Pagination
          page={page}
          pages={pages}
          total={total}
          href={(page) => `?${new URLSearchParams({ lang, search, page: String(page) })}`}
        />
      )}
    </div>
  );
}
