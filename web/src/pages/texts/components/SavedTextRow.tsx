import { Link } from "react-router";
import { deleteSavedText, type SavedText } from "../../../api/texts.ts";
import { formatDateTime } from "../../../dates.ts";
import { useAction } from "../../../lib/useAction.ts";
import { useSettings } from "../../../settings.ts";

/** SavedTextRow shows the start of a saved text, its note and date, to open or delete it. */
export function SavedTextRow({
  savedText,
  onDeleted,
}: {
  savedText: SavedText;
  onDeleted: () => void;
}) {
  const deletion = useAction(deleteSavedText);
  const languages = useSettings().languages;

  async function remove() {
    if (
      window.confirm("Supprimer ce texte ? Il ne pourra pas être retrouvé.") &&
      (await deletion.run(savedText.id))
    ) {
      onDeleted();
    }
  }

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-baseline gap-2">
        <Link
          to={`/?${new URLSearchParams({ text: String(savedText.id), lang: savedText.lang })}`}
          className="min-w-0 flex-1 truncate font-medium text-blue-700 hover:underline"
        >
          {savedText.content}
        </Link>
        <button
          type="button"
          onClick={() => void remove()}
          disabled={deletion.pending}
          aria-label="Supprimer le texte"
          className="rounded px-2 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer
        </button>
      </div>
      {savedText.note && <p className="text-sm text-gray-600 italic">{savedText.note}</p>}
      <p className="text-sm text-gray-500">
        {languages[savedText.lang]} · {formatDateTime(savedText.updated_at)}
      </p>
      {deletion.error && <p className="text-sm text-red-700">{deletion.error.message}</p>}
    </li>
  );
}
