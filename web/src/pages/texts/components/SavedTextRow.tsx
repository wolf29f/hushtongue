import { Link } from "react-router";
import { deleteSavedText, type SavedText } from "../../../api/texts.ts";
import { formatDateTime } from "../../../dates.ts";
import { useAction } from "../../../lib/useAction.ts";
import { useLocale, useMessages } from "../../../locale.ts";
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
  const { locale } = useLocale();
  const messages = useMessages();

  async function remove() {
    if (window.confirm(messages.texts.confirmDelete) && (await deletion.run(savedText.id))) {
      onDeleted();
    }
  }

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-baseline gap-2">
        <Link
          to={`/?${new URLSearchParams({ text: String(savedText.id), lang: savedText.lang })}`}
          className="min-w-0 flex-1 truncate font-medium text-link hover:underline"
        >
          {savedText.content}
        </Link>
        <button
          type="button"
          onClick={() => void remove()}
          disabled={deletion.pending}
          aria-label={messages.texts.delete}
          className="rounded px-2 py-2 text-sm text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          {messages.common.delete}
        </button>
      </div>
      {savedText.note && <p className="text-sm text-muted italic">{savedText.note}</p>}
      <p className="text-sm text-faint">
        {languages[savedText.lang]} · {formatDateTime(savedText.updated_at, locale)}
      </p>
      {deletion.error && <p className="text-sm text-danger">{deletion.error.message}</p>}
    </li>
  );
}
