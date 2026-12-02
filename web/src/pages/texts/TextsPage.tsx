import { Link } from "react-router";
import { listSavedTexts } from "../../api/texts.ts";
import { useResource } from "../../lib/useResource.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";
import { SavedTextRow } from "./components/SavedTextRow.tsx";

/** TextsPage lists the saved texts, the most recently saved first, to open or delete one. */
export function TextsPage() {
  const texts = useResource(listSavedTexts, "texts");

  if (!texts.data) {
    return texts.error ? <PageError message={texts.error} /> : <LoadingPage />;
  }
  return (
    <div className="flex flex-col gap-4">
      <title>Textes · hushtongue</title>
      <h1 className="text-2xl font-semibold">Textes</h1>
      {texts.error && <p className="text-red-700">{texts.error}</p>}
      {texts.data.length === 0 ? (
        <p className="text-gray-600">
          Aucun texte mémorisé. Mémorisez-en un depuis la page{" "}
          <Link to="/" className="text-blue-700 underline">
            Traduction
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {texts.data.map((text) => (
            <SavedTextRow key={text.id} savedText={text} onDeleted={texts.reload} />
          ))}
        </ul>
      )}
    </div>
  );
}
