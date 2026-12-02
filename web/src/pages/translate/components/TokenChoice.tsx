import type { KeyboardEvent } from "react";
import {
  statusTranslated,
  statusUnknown,
  statusUntranslated,
  type Token,
} from "../../../api/translate.ts";
import { deleteTranslation, type Translation } from "../../../api/words.ts";
import { useAction } from "../../../lib/useAction.ts";
import { statusStyles } from "../status.ts";
import { chosenTranslation } from "../translation.ts";

const statusLabels = {
  [statusTranslated]: "traduit",
  [statusUntranslated]: "sans traduction",
  [statusUnknown]: "inconnu",
};

/** TokenChoice shows a token and its translations, to choose one, add or delete one. */
export function TokenChoice({
  token,
  index,
  chosenID,
  onChoose,
  onAdd,
  onDeleted,
}: {
  token: Token;
  index: number;
  chosenID?: number;
  onChoose: (id: number) => void;
  onAdd: () => void;
  onDeleted: () => void;
}) {
  const deletion = useAction(deleteTranslation);
  const chosen = chosenTranslation(token, chosenID);
  // An unknown symbol is copied as is: neutral, not an error
  const style =
    token.symbol && token.status === statusUnknown ? "text-gray-500" : statusStyles[token.status];

  async function confirmDeletion(translation: Translation) {
    if (
      window.confirm(`Supprimer la traduction « ${translation.word.text} » ?`) &&
      (await deletion.run(translation.id))
    ) {
      onDeleted();
    }
  }

  function onKeyDown(e: KeyboardEvent, translation: Translation) {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      void confirmDeletion(translation);
    } else if (e.key === "+") {
      e.preventDefault();
      onAdd();
    }
  }

  return (
    <fieldset className="flex min-w-16 flex-col items-start gap-1">
      <legend className={`mb-1 font-medium ${style}`}>
        {token.text}
        <span className="sr-only">, {statusLabels[token.status]}</span>
      </legend>
      {token.translations.map((translation) => (
        <div key={translation.id} className="flex items-center">
          <label
            // The note on hover; the chosen one's also shows under the token
            title={translation.note || undefined}
            className="cursor-pointer rounded px-2 py-2 text-gray-600 hover:bg-gray-100 has-checked:bg-green-100 has-checked:font-medium has-checked:text-green-900 has-focus-visible:ring-2 has-focus-visible:ring-blue-600"
          >
            <input
              type="radio"
              name={`token-${index}`}
              checked={translation.id === chosen?.id}
              onChange={() => onChoose(translation.id)}
              onKeyDown={(e) => onKeyDown(e, translation)}
              className="sr-only"
            />
            {translation.word.text}
          </label>
          <button
            type="button"
            onClick={() => void confirmDeletion(translation)}
            disabled={deletion.pending}
            // Suppr on the translation does it from the keyboard
            tabIndex={-1}
            aria-label={`Supprimer la traduction « ${translation.word.text} »`}
            className="rounded px-3 py-2 text-gray-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
          >
            ×
          </button>
        </div>
      ))}
      {chosen?.note && <p className="max-w-48 px-2 text-sm text-gray-500 italic">{chosen.note}</p>}
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Ajouter une traduction à « ${token.text} »`}
        className="rounded border border-dashed border-gray-300 px-3 py-1 text-gray-600 hover:bg-gray-100"
      >
        +
      </button>
      {deletion.error && <p className="text-sm text-red-700">{deletion.error.message}</p>}
    </fieldset>
  );
}
