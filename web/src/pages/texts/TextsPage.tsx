import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { useDebouncedCallback } from "use-debounce";
import { listSavedTexts } from "../../api/texts.ts";
import { useResource } from "../../lib/useResource.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";
import { SavedTextRow } from "./components/SavedTextRow.tsx";

/**
 * TextsPage lists the saved texts, filtered by search, the most recently saved first, to open or
 * delete one.
 */
export function TextsPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const texts = useResource((signal) => listSavedTexts(search, signal), search);
  const filter = useDebouncedCallback((text: string) => {
    const trimmed = text.trim();
    setParams(trimmed ? { search: trimmed } : {}, { replace: true });
  }, 300);
  const field = useRef<HTMLInputElement>(null);

  // Empties the field when the search is reset, by the menu, a pending filter would undo it
  useEffect(() => {
    if (search === "" && field.current) {
      filter.cancel();
      field.current.value = "";
    }
  }, [search, filter]);

  if (!texts.data) {
    return texts.error ? <PageError message={texts.error} /> : <LoadingPage />;
  }
  return (
    <div className="flex flex-col gap-4">
      <title>Textes · hushtongue</title>
      <header className="page-header" data-page="texts">
        <h1 className="text-2xl font-semibold">Textes</h1>
      </header>
      <input
        type="search"
        ref={field}
        defaultValue={search}
        onChange={(e) => filter(e.target.value)}
        aria-label="Chercher dans les textes et leurs notes"
        placeholder="Chercher dans les textes et leurs notes"
        className="rounded border border-edge px-3 py-2"
      />
      {texts.error && <p className="text-danger">{texts.error}</p>}
      {texts.data.length === 0 && search && (
        <p className="empty-state text-muted" data-empty="search">
          Aucun texte ni note ne contient « {search} ».
        </p>
      )}
      {texts.data.length === 0 && !search && (
        <p className="empty-state text-muted" data-empty="texts">
          Aucun texte mémorisé. Mémorisez-en un depuis la page{" "}
          <Link to="/" className="text-link underline">
            Traduction
          </Link>
          .
        </p>
      )}
      {texts.data.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {texts.data.map((text) => (
            <SavedTextRow key={text.id} savedText={text} onDeleted={texts.reload} />
          ))}
        </ul>
      )}
    </div>
  );
}
