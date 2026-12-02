import type { SubmitEvent } from "react";
import {
  addSavedText,
  type SavedText,
  type SavedTextFields,
  updateSavedText,
} from "../../../api/texts.ts";
import type { Language } from "../../../api/words.ts";
import { formatDateTime } from "../../../dates.ts";
import { useAction } from "../../../lib/useAction.ts";

/**
 * SavedTextForm saves the typed content with a note: over savedText, the text opened, or as a new
 * text.
 */
export function SavedTextForm({
  lang,
  content,
  savedText,
  onSaved,
}: {
  lang: Language;
  content: string;
  savedText?: SavedText;
  onSaved: (savedText: SavedText) => void;
}) {
  const saving = useAction(async (fields: SavedTextFields, asNew: boolean) => {
    onSaved(
      savedText && !asNew
        ? await updateSavedText(savedText.id, fields)
        : await addSavedText(fields),
    );
  });

  function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    // Enter in the note uses the first button
    const asNew = (e.nativeEvent.submitter as HTMLButtonElement | null)?.value === "new";
    const note = String(new FormData(e.currentTarget).get("note"));
    void saving.run({ lang, content, note }, asNew);
  }

  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium">Texte mémorisé</h2>
      {savedText && (
        <p className="text-sm text-gray-600">
          Enregistré le {formatDateTime(savedText.updated_at)}.
        </p>
      )}
      <form onSubmit={save} className="flex flex-wrap gap-2">
        <input
          name="note"
          defaultValue={savedText?.note}
          aria-label="Note sur le texte"
          placeholder="Note sur le texte (facultative)"
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={saving.pending}
          className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100 disabled:opacity-50"
        >
          {savedText ? "Enregistrer" : "Mémoriser le texte"}
        </button>
        {savedText && (
          <button
            type="submit"
            value="new"
            disabled={saving.pending}
            className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100 disabled:opacity-50"
          >
            Mémoriser comme nouveau
          </button>
        )}
      </form>
      {saving.error && <p className="text-red-700">{saving.error.message}</p>}
    </section>
  );
}
