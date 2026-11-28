import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { type Completion, complete, type Token } from "../../../api/translate.ts";
import type { Language } from "../../../api/words.ts";
import { wordAt } from "../translation.ts";

/** TextInput is the typed text, the word under the caret completed from the dictionary. */
export function TextInput({
  lang,
  label,
  text,
  tokens,
  onChange,
}: {
  lang: Language;
  label: string;
  text: string;
  tokens: Token[];
  onChange: (text: string) => void;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const [caret, setCaret] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [highlight, setHighlight] = useState({ search: "", index: -1 });
  const [pasteRefused, setPasteRefused] = useState(false);
  const [completion, setCompletion] = useState<{ search: string; result: Completion }>();

  const word = completing ? wordAt(tokens, text, caret) : undefined;
  const search = word ? text.slice(word.start, caret) : "";
  const result = search && completion?.search === search ? completion.result : undefined;
  const suggestions = result?.words ?? [];
  const highlighted = highlight.search === search ? highlight.index : -1;

  // A failed completion only shows no suggestion
  useEffect(() => {
    if (!search) {
      return;
    }
    const controller = new AbortController();
    complete(lang, search, controller.signal).then(
      (result) => setCompletion({ search, result }),
      () => {},
    );
    return () => controller.abort();
  }, [lang, search]);

  // Replaces the word under the caret
  function accept(suggestion: string) {
    const area = field.current;
    if (!area || !word) {
      return;
    }
    area.setRangeText(suggestion, word.start, word.end, "end");
    setCompleting(false);
    setCaret(area.selectionStart);
    onChange(area.value);
    area.focus();
  }

  // The arrows, Enter and Tab are taken only while suggestions are shown
  function onKeyDown(e: KeyboardEvent) {
    if (suggestions.length === 0) {
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      const index = Math.min(Math.max(highlighted + step, -1), suggestions.length - 1);
      setHighlight({ search, index });
    } else if ((e.key === "Enter" || e.key === "Tab") && suggestions[highlighted]) {
      e.preventDefault();
      accept(suggestions[highlighted].text);
    } else if (e.key === "Escape") {
      setCompleting(false);
    }
  }

  function paste() {
    navigator.clipboard.readText().then(
      (pasted) => {
        const area = field.current;
        if (area) {
          area.setRangeText(pasted, area.selectionStart, area.selectionEnd, "end");
          setPasteRefused(false);
          onChange(area.value);
          area.focus();
        }
      },
      () => setPasteRefused(true),
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <textarea
        ref={field}
        value={text}
        onChange={(e) => {
          onChange(e.target.value);
          setCaret(e.target.selectionStart);
          setCompleting(true);
        }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onKeyDown={onKeyDown}
        onBlur={() => setCompleting(false)}
        aria-label={label}
        aria-autocomplete="list"
        aria-controls="suggestions"
        aria-activedescendant={highlighted >= 0 ? `suggestion-${highlighted}` : undefined}
        placeholder={label}
        rows={4}
        className="rounded border border-gray-300 px-3 py-2"
      />
      {suggestions.length > 0 && (
        <div className="flex flex-col gap-1">
          <ul
            id="suggestions"
            role="listbox"
            aria-label="Suggestions"
            className="flex flex-wrap gap-1"
          >
            {suggestions.map((suggestion, index) => (
              <li
                key={suggestion.id}
                id={`suggestion-${index}`}
                role="option"
                aria-selected={index === highlighted}
              >
                <button
                  type="button"
                  tabIndex={-1}
                  // Keeps the focus in the text
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => accept(suggestion.text)}
                  className={`rounded border px-3 py-2 ${index === highlighted ? "border-blue-700 bg-blue-700 text-white" : "border-gray-300 hover:bg-gray-100"}`}
                >
                  {suggestion.text}
                </button>
              </li>
            ))}
            {result?.more && (
              <li aria-label="Autres mots" className="px-2 py-2 text-gray-500">
                …
              </li>
            )}
          </ul>
          <p className="text-sm text-gray-600">
            ↑ ↓ puis Entrée ou Tab pour compléter, Échap pour fermer.
          </p>
        </div>
      )}
      {/* No clipboard outside HTTPS and localhost */}
      {navigator.clipboard && (
        <button
          type="button"
          onClick={paste}
          className="self-start rounded border border-gray-300 px-3 py-2 hover:bg-gray-100"
        >
          Coller
        </button>
      )}
      {pasteRefused && (
        <p className="text-sm text-red-700">
          Le presse-papiers n'est pas accessible : collez avec le clavier ou un appui long.
        </p>
      )}
    </div>
  );
}
