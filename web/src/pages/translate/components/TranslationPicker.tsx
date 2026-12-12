import { type SubmitEvent, useState } from "react";
import { useDebounce } from "use-debounce";
import type { Token } from "../../../api/translate.ts";
import { kindRoot, type Language, langSource, listWords } from "../../../api/words.ts";
import { useAction } from "../../../lib/useAction.ts";
import { useResource } from "../../../lib/useResource.ts";
import { useMessages } from "../../../locale.ts";
import { otherLanguage } from "../../../services/words.ts";
import { useSettings } from "../../../settings.ts";
import { addTokenTranslation, type TranslationTarget } from "../translate.ts";
import { TranslationGenerator } from "./TranslationGenerator.tsx";

/** TranslationPicker links the token to an existing word, or with Enter to the typed one. */
export function TranslationPicker({
  gm,
  lang,
  token,
  onChanged,
  onClose,
}: {
  gm: boolean;
  lang: Language;
  token: Token;
  /** onChanged reads the tokens again after a write. */
  onChanged: () => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState("");
  const [typedSearch] = useDebounce(search, 300);
  const other = otherLanguage(lang);
  const results = useResource(
    (signal) => listWords(other, typedSearch.trim(), 1, signal),
    `${other}|${typedSearch}`,
  );
  const addition = useAction((target: TranslationTarget) =>
    addTokenTranslation(lang, token, target),
  );
  const language = useSettings().languages[other];
  const messages = useMessages();
  const linked = new Set(token.translations.map((translation) => translation.word.id));
  const words = (results.data?.words ?? []).filter((word) => !linked.has(word.id));

  async function add(target: TranslationTarget) {
    if (await addition.run(target)) {
      onChanged();
      onClose();
    }
  }

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    void add({ text: search });
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-edge p-3">
      <h2 className="font-medium">{messages.translation.of(token.text)}</h2>
      <form onSubmit={submit} className="flex gap-2">
        <input
          type="search"
          name="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
          aria-label={messages.translation.in(language)}
          placeholder={messages.translation.searchOrAddIn(language)}
          required
          autoFocus
          className="min-w-0 flex-1 rounded border border-edge px-3 py-2"
        />
        <button
          type="submit"
          disabled={addition.pending}
          className="rounded bg-primary px-3 py-2 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {messages.common.add}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-edge px-3 py-2 hover:bg-surface-hover"
        >
          {messages.common.cancel}
        </button>
      </form>
      {gm && lang === langSource && (
        <TranslationGenerator lang={lang} token={token} onChanged={onChanged} onClose={onClose} />
      )}
      {addition.error && <p className="text-danger">{addition.error.message}</p>}
      {results.error && <p className="text-danger">{results.error}</p>}
      {results.data && words.length === 0 ? (
        <p className="text-sm text-muted">{messages.translation.noExisting}</p>
      ) : (
        <ul className="max-h-64 overflow-y-auto">
          {words.map((word) => (
            <li key={word.id}>
              <button
                type="button"
                onClick={() => void add({ wordID: word.id })}
                disabled={addition.pending}
                className="flex w-full items-baseline gap-2 rounded px-2 py-1 text-left hover:bg-surface-hover disabled:opacity-50"
              >
                {word.text}
                {word.kind !== kindRoot && (
                  <span className="text-sm text-faint">{messages.kinds[word.kind]}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
