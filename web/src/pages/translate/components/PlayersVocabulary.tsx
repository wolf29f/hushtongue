import { useState } from "react";
import { readPlayersVocabulary } from "../../../api/players.ts";
import { useResource } from "../../../lib/useResource.ts";
import { useMessages } from "../../../locale.ts";
import type { TranslatedToken } from "../translation.ts";
import { PlayerVocabularyRow } from "./PlayerVocabularyRow.tsx";

// Above this many words, the players' translations are hidden until asked for
const longText = 20;

/** PlayersVocabulary shows the GM what each player knows of the con text, and how they translate it. */
export function PlayersVocabulary({ tokens }: { tokens: TranslatedToken[] }) {
  const words = tokens
    .filter((token) => !token.symbol && !token.missing)
    .map((token) => token.text);
  const missingWords = [
    ...new Set(tokens.filter((token) => token.missing).map((token) => token.text)),
  ];
  const long = tokens.filter((token) => !token.symbol).length > longText;
  const [shown, setShown] = useState(false);
  const vocabulary = useResource(
    (signal) => readPlayersVocabulary(words, signal),
    words.join("\n"),
  );
  const players = vocabulary.data?.players;
  const messages = useMessages();

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 font-medium">
          <span className="theme-icon" data-icon="players" aria-hidden="true" />
          {messages.vocabulary.title}
        </h2>
        {long && (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            className="ml-auto rounded border border-edge px-3 py-1 text-sm hover:bg-surface-hover"
          >
            {shown ? messages.vocabulary.hideTranslations : messages.vocabulary.showTranslations}
          </button>
        )}
      </div>
      {vocabulary.error && <p className="text-danger">{vocabulary.error}</p>}
      {players?.length === 0 && <p className="text-muted">{messages.players.none}</p>}
      {players && players.length > 0 && (
        <ul className="flex flex-col gap-2">
          {players.map((player) => (
            <PlayerVocabularyRow
              key={player.id}
              player={player}
              tokens={!long || shown ? tokens : undefined}
              missingWords={missingWords}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
