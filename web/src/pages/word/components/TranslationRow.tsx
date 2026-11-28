import { type SubmitEvent, useState } from "react";
import { Link, useFetcher } from "react-router";
import type { Translation } from "../../../api/words.ts";
import type { noteAction, unlinkAction } from "../word.ts";

/** TranslationRow shows a translation, its note and its actions. */
export function TranslationRow({ translation }: { translation: Translation }) {
  const note = useFetcher<typeof noteAction>();
  const unlink = useFetcher<typeof unlinkAction>();
  const [editingNote, setEditingNote] = useState(false);
  // Shows the note being saved
  const shownNote = note.formData ? String(note.formData.get("note")) : translation.note;

  function confirmUnlink(e: SubmitEvent) {
    if (!window.confirm(`Supprimer le lien avec « ${translation.word.text} » ?`)) {
      e.preventDefault();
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
        <unlink.Form
          method="post"
          action={`/translations/${translation.id}/delete`}
          onSubmit={confirmUnlink}
        >
          <button
            type="submit"
            disabled={unlink.state !== "idle"}
            className="rounded px-2 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Supprimer
          </button>
        </unlink.Form>
      </div>
      {editingNote ? (
        <note.Form
          method="post"
          action={`/translations/${translation.id}/note`}
          onSubmit={() => setEditingNote(false)}
          className="flex gap-2"
        >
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
        </note.Form>
      ) : (
        shownNote && <p className="text-sm text-gray-600 italic">{shownNote}</p>
      )}
      {note.data?.error && <p className="text-sm text-red-700">{note.data.error}</p>}
      {unlink.data?.error && <p className="text-sm text-red-700">{unlink.data.error}</p>}
    </li>
  );
}
