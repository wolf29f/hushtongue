import { type SubmitEvent, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useDebounce } from "use-debounce";
import {
  readTokens,
  statusTranslated,
  statusUnknown,
  statusUntranslated,
  type Token,
} from "../../../api/translate.ts";
import type { SavedText } from "../../../api/texts.ts";
import type { Language } from "../../../api/words.ts";
import { addOrFindWord, otherLanguage } from "../../../services/words.ts";
import { useAction } from "../../../lib/useAction.ts";
import { useResource } from "../../../lib/useResource.ts";
import { useSession } from "../../../session.ts";
import { useSettings } from "../../../settings.ts";
import { SavedTextForm } from "./SavedTextForm.tsx";
import { TextInput } from "./TextInput.tsx";
import { TokenChoice } from "./TokenChoice.tsx";
import { TranslationPicker } from "./TranslationPicker.tsx";
import { statusStyles } from "../status.ts";
import { type Choices, buildTranslatedText } from "../translation.ts";

/** Translator translates a typed text of lang word by word, savedText being the text opened. */
export function Translator({ lang, savedText }: { lang: Language; savedText?: SavedText }) {
  const [params] = useSearchParams();
  const gm = useSession().me?.role === "gm";
  const languages = useSettings().languages;
  const other = otherLanguage(lang);
  // Keeps the text opened, as the other parameters
  const inverted = new URLSearchParams(params);
  inverted.set("lang", other);
  const [text, setText] = useState(savedText?.content ?? "");
  // The saved text the page saves to, set once the typed text is saved
  const [opened, setOpened] = useState(savedText);
  const [typedText] = useDebounce(text, 300);
  const [choices, setChoices] = useState<Choices>({});
  const [adding, setAdding] = useState<number | null>(null);
  const [copiedText, setCopiedText] = useState("");
  const output = useRef<HTMLTextAreaElement>(null);
  // Read after a pause in typing, and again after each write
  const reading = useResource(
    (signal): Promise<Token[]> =>
      typedText.trim() === "" ? Promise.resolve([]) : readTokens(lang, typedText, signal),
    `${lang}|${typedText}`,
  );
  const wordsAddition = useAction(async (words: string[]) => {
    for (const word of words) {
      await addOrFindWord(lang, word);
    }
  });

  const empty = text.trim() === "";
  const tokens = empty ? [] : (reading.data ?? []);
  const translatedText = buildTranslatedText(tokens, choices);
  const addingToken = adding === null ? undefined : tokens[adding];
  const unknownWords = [
    ...new Set(
      tokens
        .filter((token) => !token.symbol && token.status === statusUnknown)
        .map((token) => token.text),
    ),
  ];

  async function addWords(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (await wordsAddition.run(unknownWords)) {
      reading.reload();
    }
  }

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
          to={`?${inverted}`}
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
                onDeleted={reading.reload}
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
              onChanged={reading.reload}
              onClose={() => setAdding(null)}
            />
          )}
          {unknownWords.length > 0 && (
            <form onSubmit={addWords}>
              <button
                type="submit"
                disabled={wordsAddition.pending}
                className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100 disabled:opacity-50"
              >
                Mémoriser les nouveaux mots ({unknownWords.length})
              </button>
            </form>
          )}
          {wordsAddition.error && <p className="text-red-700">{wordsAddition.error.message}</p>}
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

      {!empty && (
        <SavedTextForm lang={lang} content={text} savedText={opened} onSaved={setOpened} />
      )}
    </div>
  );
}
