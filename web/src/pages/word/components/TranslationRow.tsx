import { type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { deleteTranslation, setTranslationNote, type Translation } from "../../../api/words.ts";
import { useAction } from "../../../lib/useAction.ts";
import { useMessages } from "../../../locale.ts";

/** TranslationRow shows a translation, its note and its actions. */
export function TranslationRow({
  translation,
  onChanged,
}: {
  translation: Translation;
  onChanged: () => void;
}) {
  const noting = useAction(setTranslationNote);
  const deletion = useAction(deleteTranslation);
  const [editingNote, setEditingNote] = useState(false);
  // The note saved, shown until the sheet is read again, null when it failed
  const [sentNote, setSentNote] = useState<string | null>(null);
  const shownNote = sentNote ?? translation.note;
  const messages = useMessages();

  async function saveNote(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get("note"));
    setSentNote(note);
    setEditingNote(false);
    if (await noting.run(translation.id, note)) {
      onChanged();
    } else {
      setSentNote(null);
    }
  }

  async function remove() {
    if (
      window.confirm(messages.translation.confirmDelete(translation.word.text)) &&
      (await deletion.run(translation.id))
    ) {
      onChanged();
    }
  }

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <Link
          to={`/dictionary/${translation.word.id}`}
          className="font-medium text-link hover:underline"
        >
          {translation.word.text}
        </Link>
        {translation.origin === "generated" && (
          <span className="text-sm text-faint">{messages.common.generated}</span>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setEditingNote(true)}
          className="rounded px-2 py-2 text-sm text-link hover:bg-surface-hover"
        >
          {shownNote ? messages.translation.editNote : messages.translation.addNote}
        </button>
        <button
          type="button"
          onClick={() => void remove()}
          disabled={deletion.pending}
          className="rounded px-2 py-2 text-sm text-danger hover:bg-danger-soft disabled:opacity-50"
        >
          {messages.common.delete}
        </button>
      </div>
      {editingNote ? (
        <form onSubmit={saveNote} className="flex gap-2">
          <input
            name="note"
            defaultValue={translation.note}
            onKeyDown={(e) => e.key === "Escape" && setEditingNote(false)}
            aria-label={messages.translation.noteOn(translation.word.text)}
            placeholder={messages.translation.notePlaceholder}
            autoFocus
            className="min-w-0 flex-1 rounded border border-edge px-3 py-2"
          />
          <button
            type="submit"
            className="rounded bg-primary px-3 py-2 text-sm font-medium text-on-primary hover:bg-primary-hover"
          >
            {messages.common.save}
          </button>
        </form>
      ) : (
        shownNote && <p className="text-sm text-muted italic">{shownNote}</p>
      )}
      {noting.error && <p className="text-sm text-danger">{noting.error.message}</p>}
      {deletion.error && <p className="text-sm text-danger">{deletion.error.message}</p>}
    </li>
  );
}
