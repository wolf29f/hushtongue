import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { type Suggestions, suggest, type Token } from "../../../api/translate.ts";
import type { Language } from "../../../api/words.ts";
import { useMessages } from "../../../locale.ts";
import { type CaretPosition, caretPosition } from "../caret.ts";
import { wordAt } from "../translation.ts";

/** TextInput is the typed text, with suggestions listed under the word being typed. */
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
  const [anchor, setAnchor] = useState<CaretPosition>({ top: 0, left: 0, height: 0 });
  const [suggesting, setSuggesting] = useState(false);
  const [highlight, setHighlight] = useState({ search: "", index: 0 });
  const [pasteRefused, setPasteRefused] = useState(false);
  const [suggested, setSuggested] = useState<{ search: string; found: Suggestions }>();
  const messages = useMessages();

  const word = suggesting ? wordAt(tokens, text, caret) : undefined;
  const search = word ? text.slice(word.start, caret) : "";
  const current = search && suggested?.search === search ? suggested.found : undefined;
  const suggestions = current?.suggestions ?? [];
  // The first suggestion is taken by default, like any completion
  const highlighted = highlight.search === search ? highlight.index : 0;

  // A failed request only shows no suggestion
  useEffect(() => {
    if (!search) {
      return;
    }
    const controller = new AbortController();
    suggest(lang, search, controller.signal).then(
      (found) => setSuggested({ search, found }),
      () => {},
    );
    return () => controller.abort();
  }, [lang, search]);

  // Remembers the caret, and where the suggestions open under it, kept inside the field
  function moveCaret(area: HTMLTextAreaElement) {
    const position = caretPosition(area, area.selectionStart);
    setCaret(area.selectionStart);
    setAnchor({ ...position, left: Math.max(0, Math.min(position.left, area.clientWidth - 160)) });
  }

  // Replaces the word under the caret
  function accept(suggestion: string) {
    const area = field.current;
    if (!area || !word) {
      return;
    }
    area.setRangeText(suggestion, word.start, word.end, "end");
    setSuggesting(false);
    moveCaret(area);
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
      const index = Math.min(Math.max(highlighted + step, 0), suggestions.length - 1);
      setHighlight({ search, index });
    } else if ((e.key === "Enter" || e.key === "Tab") && suggestions[highlighted]) {
      e.preventDefault();
      accept(suggestions[highlighted].text);
    } else if (e.key === "Escape") {
      setSuggesting(false);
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
      <div className="relative">
        <textarea
          ref={field}
          value={text}
          onChange={(e) => {
            onChange(e.target.value);
            moveCaret(e.target);
            setSuggesting(true);
          }}
          onSelect={(e) => moveCaret(e.currentTarget)}
          onScroll={(e) => moveCaret(e.currentTarget)}
          onKeyDown={onKeyDown}
          onBlur={() => setSuggesting(false)}
          aria-label={label}
          aria-autocomplete="list"
          aria-controls="suggestions"
          aria-activedescendant={suggestions.length > 0 ? `suggestion-${highlighted}` : undefined}
          placeholder={label}
          rows={4}
          className="w-full rounded border border-edge px-3 py-2"
        />
        {suggestions.length > 0 && (
          <div
            style={{ top: anchor.top + anchor.height, left: anchor.left }}
            // min-w-40 is the 160 px kept inside the field
            className="absolute z-10 flex max-w-64 min-w-40 flex-col rounded border border-edge bg-surface py-1 shadow-lg"
          >
            <ul id="suggestions" role="listbox" aria-label={messages.translator.suggestions}>
              {suggestions.map((suggestion, index) => (
                <li
                  key={suggestion.parts.join("·")}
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
                    className={`w-full px-3 py-2 text-left ${index === highlighted ? "bg-primary text-on-primary" : "hover:bg-surface-hover"}`}
                  >
                    {suggestion.parts.join("·")}
                  </button>
                </li>
              ))}
              {current?.more && (
                <li aria-label={messages.translator.moreSuggestions} className="px-3 text-faint">
                  …
                </li>
              )}
            </ul>
            <p className="border-t border-line px-3 pt-1 text-xs text-faint">
              {messages.translator.suggestionsHint}
            </p>
          </div>
        )}
      </div>
      {/* No clipboard outside HTTPS and localhost */}
      {navigator.clipboard && (
        <button
          type="button"
          onClick={paste}
          className="self-start rounded border border-edge px-3 py-2 hover:bg-surface-hover"
        >
          {messages.translator.paste}
        </button>
      )}
      {pasteRefused && <p className="text-sm text-danger">{messages.translator.pasteRefused}</p>}
    </div>
  );
}
