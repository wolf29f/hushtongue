import { useEffect, useRef, useState } from "react";
import { Link, useFetcher, useLoaderData } from "react-router";
import { useDebounce } from "use-debounce";
import {
  statusTranslated,
  statusUnknown,
  statusUntranslated,
  type Token,
  readTokens,
} from "../../api/translate.ts";
import { otherLanguage } from "../../api/words.ts";
import { useSettings } from "../../settings.ts";
import { TranslationPicker } from "./components/TranslationPicker.tsx";
import { TextInput } from "./components/TextInput.tsx";
import { statusStyles } from "./status.ts";
import { TokenChoice } from "./components/TokenChoice.tsx";
import type { addWordsAction, translateLoader } from "./translate.ts";
import { type Choices, buildTranslatedText } from "./translation.ts";

/** TranslatePage translates a typed text, word by word. */
export function TranslatePage() {
  const page = useLoaderData<typeof translateLoader>();
  const { gm, lang } = page;
  const languages = useSettings().languages;
  const other = otherLanguage(lang);
  const [text, setText] = useState("");
  const [typedText] = useDebounce(text, 300);
  const [choices, setChoices] = useState<Choices>({});
  const [adding, setAdding] = useState<number | null>(null);
  const [copiedText, setCopiedText] = useState("");
  const output = useRef<HTMLTextAreaElement>(null);
  const [reading, setReading] = useState<{ tokens: Token[]; error?: string }>({ tokens: [] });
  const addWords = useFetcher<typeof addWordsAction>();

  const empty = text.trim() === "";
  const tokens = empty ? [] : reading.tokens;
  const translatedText = buildTranslatedText(tokens, choices);
  const addingToken = adding === null ? undefined : tokens[adding];
  const unknownWords = [
    ...new Set(
      tokens
        .filter((token) => !token.symbol && token.status === statusUnknown)
        .map((token) => token.text),
    ),
  ];

  // Reads the tokens after a pause in typing, and again after each action, which reloads page
  useEffect(() => {
    if (typedText.trim() === "") {
      return;
    }
    const controller = new AbortController();
    readTokens(lang, typedText, controller.signal).then(
      (tokens) => setReading({ tokens }),
      (err: unknown) => {
        if (!controller.signal.aborted) {
          setReading((previous) => ({ tokens: previous.tokens, error: (err as Error).message }));
        }
      },
    );
    return () => controller.abort();
  }, [page, lang, typedText]);

  // Clipboard refused: select the text instead
  function copy() {
    navigator.clipboard.writeText(translatedText).then(
      () => setCopiedText(translatedText),
      () => output.current?.select(),
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <title>Traduction · hushtongue</title>
      <h1 className="text-2xl font-semibold">Traduction</h1>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {languages[lang]} → {languages[other]}
        </span>
        <Link
          to={`?${new URLSearchParams({ lang: other })}`}
          className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-100"
        >
          Inverser
        </Link>
      </div>

      <TextInput
        lang={lang}
        label={`Texte en ${languages[lang]}`}
        text={text}
        tokens={tokens}
        onChange={(text) => {
          setText(text);
          // The picker's token may no longer be at its position
          setAdding(null);
        }}
      />
      {!empty && reading.error && <p className="text-red-700">{reading.error}</p>}

      {tokens.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="sr-only">Mots du texte</h2>
          <div className="flex flex-wrap gap-x-4 gap-y-3">
            {tokens.map((token, index) => (
              <TokenChoice
                // The position is the token's identity in the text
                key={index}
                token={token}
                index={index}
                chosenID={choices[index]}
                onChoose={(id) => setChoices({ ...choices, [index]: id })}
                onAdd={() => setAdding(index)}
              />
            ))}
          </div>
          <p className="flex flex-wrap gap-x-4 text-sm text-gray-600">
            <span className={statusStyles[statusTranslated]}>traduit</span>
            <span className={statusStyles[statusUntranslated]}>sans traduction</span>
            <span className={statusStyles[statusUnknown]}>inconnu</span>
            <span>
              Tab passe d'un mot à l'autre, ↑ ↓ change de traduction, + en ajoute une, Suppr la
              supprime.
            </span>
          </p>
          {addingToken && (
            <TranslationPicker
              key={adding}
              gm={gm}
              lang={lang}
              token={addingToken}
              onClose={() => setAdding(null)}
            />
          )}
          {unknownWords.length > 0 && (
            <addWords.Form method="post" action="/translate/words">
              <input type="hidden" name="lang" value={lang} />
              {unknownWords.map((word) => (
                <input key={word} type="hidden" name="word" value={word} />
              ))}
              <button
                type="submit"
                disabled={addWords.state !== "idle"}
                className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100 disabled:opacity-50"
              >
                Mémoriser les nouveaux mots ({unknownWords.length})
              </button>
            </addWords.Form>
          )}
          {addWords.data?.error && <p className="text-red-700">{addWords.data.error}</p>}
        </section>
      )}

      {tokens.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Texte en {languages[other]}</h2>
          <textarea
            ref={output}
            readOnly
            value={translatedText}
            rows={4}
            aria-label={`Texte en ${languages[other]}`}
            onFocus={(e) => e.target.select()}
            className="rounded border border-gray-300 bg-gray-50 px-3 py-2"
          />
          {/* No clipboard outside HTTPS and localhost */}
          {navigator.clipboard && (
            <button
              type="button"
              onClick={copy}
              className="self-start rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800"
            >
              {copiedText === translatedText ? "Copié" : "Copier"}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
