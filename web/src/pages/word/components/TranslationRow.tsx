import { type SubmitEvent, useState } from "react";
import { Link } from "react-router";
import { deleteTranslation, setTranslationNote, type Translation } from "../../../api/words.ts";
import { useAction } from "../../../lib/useAction.ts";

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

  async function remove(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (
      window.confirm(`Supprimer la traduction « ${translation.word.text} » ?`) &&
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
          className="font-medium text-blue-700 hover:underline"
        >
          {translation.word.text}
        </Link>
        {translation.origin === "generated" && (
          <span className="text-sm text-gray-500">générée</span>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => setEditingNote(true)}
          className="rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100"
        >
          {shownNote ? "Modifier la note" : "Ajouter une note"}
        </button>
        <form onSubmit={remove}>
          <button
            type="submit"
            disabled={deletion.pending}
            className="rounded px-2 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Supprimer
          </button>
        </form>
      </div>
      {editingNote ? (
        <form onSubmit={saveNote} className="flex gap-2">
          <input
            name="note"
            defaultValue={translation.note}
            onKeyDown={(e) => e.key === "Escape" && setEditingNote(false)}
            aria-label={`Note sur « ${translation.word.text} »`}
            placeholder="Note (vide pour la retirer)"
            autoFocus
            className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
          />
          <button
            type="submit"
            className="rounded bg-blue-700 px-3 py-2 text-sm font-medium text-white hover:bg-blue-800"
          >
            Enregistrer
          </button>
        </form>
      ) : (
        shownNote && <p className="text-sm text-gray-600 italic">{shownNote}</p>
      )}
      {noting.error && <p className="text-sm text-red-700">{noting.error.message}</p>}
      {deletion.error && <p className="text-sm text-red-700">{deletion.error.message}</p>}
    </li>
  );
}
