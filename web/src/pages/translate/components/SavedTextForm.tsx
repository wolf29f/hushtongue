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
import { useLocale, useMessages } from "../../../locale.ts";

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
  const { locale } = useLocale();
  const messages = useMessages();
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
      <h2 className="font-medium">{messages.savedText.title}</h2>
      {savedText && (
        <p className="text-sm text-muted">
          {messages.savedText.savedOn(formatDateTime(savedText.updated_at, locale))}
        </p>
      )}
      <form onSubmit={save} className="flex flex-wrap gap-2">
        <input
          name="note"
          defaultValue={savedText?.note}
          aria-label={messages.savedText.note}
          placeholder={messages.savedText.notePlaceholder}
          className="min-w-0 flex-1 rounded border border-edge px-3 py-2"
        />
        <button
          type="submit"
          disabled={saving.pending}
          className="rounded border border-edge px-3 py-2 hover:bg-surface-hover disabled:opacity-50"
        >
          {savedText ? messages.common.save : messages.savedText.save}
        </button>
        {savedText && (
          <button
            type="submit"
            value="new"
            disabled={saving.pending}
            className="rounded border border-edge px-3 py-2 hover:bg-surface-hover disabled:opacity-50"
          >
            {messages.savedText.saveAsNew}
          </button>
        )}
      </form>
      {saving.error && <p className="text-danger">{saving.error.message}</p>}
    </section>
  );
}
