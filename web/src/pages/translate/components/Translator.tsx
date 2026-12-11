import { useRef, useState } from "react";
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
import { useAction } from "../../../lib/useAction.ts";
import { useResource } from "../../../lib/useResource.ts";
import { addOrFindWord, otherLanguage } from "../../../services/words.ts";
import { useSession } from "../../../session.ts";
import { useSettings } from "../../../settings.ts";
import { statusStyles } from "../status.ts";
import { type Choices, buildTranslatedText, conWords } from "../translation.ts";
import { PlayersVocabulary } from "./PlayersVocabulary.tsx";
import { SavedTextForm } from "./SavedTextForm.tsx";
import { TextInput } from "./TextInput.tsx";
import { TokenChoice } from "./TokenChoice.tsx";
import { TranslationPicker } from "./TranslationPicker.tsx";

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
    async (signal): Promise<{ lang: Language; tokens: Token[] }> => ({
      lang,
      tokens: typedText.trim() === "" ? [] : await readTokens(lang, typedText, signal),
    }),
    `${lang}|${typedText}`,
  );
  const wordsAddition = useAction(async (words: string[]) => {
    for (const word of words) {
      await addOrFindWord(lang, word);
    }
  });

  const empty = text.trim() === "";
  const tokens = empty ? [] : (reading.data?.tokens ?? []);
  const translatedText = buildTranslatedText(tokens, choices);
  // Right after an inversion, the tokens are still those of the other language
  const playersWords = gm && reading.data?.lang === lang ? conWords(lang, tokens, choices) : [];
  const addingToken = adding === null ? undefined : tokens[adding];
  const unknownWords = [
    ...new Set(
      tokens
        .filter((token) => !token.symbol && token.status === statusUnknown)
        .map((token) => token.text),
    ),
  ];

  async function addWords() {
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
      <header className="page-header" data-page="translation">
        <h1 className="text-2xl font-semibold">Traduction</h1>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">
          {languages[lang]} → {languages[other]}
        </span>
        <Link
          to={`?${inverted}`}
          className="rounded border border-edge px-3 py-1 hover:bg-surface-hover"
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
      {!empty && reading.error && <p className="text-danger">{reading.error}</p>}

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
          <p className="flex flex-wrap gap-x-4 text-sm text-muted">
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
            <button
              type="button"
              onClick={() => void addWords()}
              disabled={wordsAddition.pending}
              className="self-start rounded border border-edge px-3 py-2 hover:bg-surface-hover disabled:opacity-50"
            >
              Mémoriser les nouveaux mots ({unknownWords.length})
            </button>
          )}
          {wordsAddition.error && <p className="text-danger">{wordsAddition.error.message}</p>}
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
            className="rounded border border-edge bg-surface-muted px-3 py-2"
          />
          {/* No clipboard outside HTTPS and localhost */}
          {navigator.clipboard && (
            <button
              type="button"
              onClick={copy}
              className="self-start rounded bg-primary px-3 py-2 font-medium text-on-primary hover:bg-primary-hover"
            >
              {copiedText === translatedText ? "Copié" : "Copier"}
            </button>
          )}
        </section>
      )}

      {playersWords.length > 0 && <PlayersVocabulary words={playersWords} />}

      {!empty && (
        <SavedTextForm lang={lang} content={text} savedText={opened} onSaved={setOpened} />
      )}
    </div>
  );
}
