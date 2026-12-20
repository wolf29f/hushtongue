import { Fragment } from "react";
import type { PlayerVocabulary } from "../../../api/players.ts";
import { useMessages } from "../../../locale.ts";
import type { TranslatedToken } from "../translation.ts";

// The gauge tells the statuses apart by their fill, whatever the theme's colors: full when
// translated, hatched without translation, empty when unknown
const translatedFill = "bg-success";
const untranslatedFill =
  "bg-[repeating-linear-gradient(135deg,var(--color-notice)_0_2px,transparent_2px_5px)]";
const untranslatedWord =
  "underline decoration-notice decoration-dotted decoration-2 underline-offset-4";
const unknownWord = "underline decoration-danger decoration-wavy underline-offset-4";

/**
 * PlayerVocabularyRow shows how many words of the text a player has translated, those to teach, and
 * the text as they translate it when tokens are given. The missing words, without translation in
 * the GM's dictionary, count as unknown.
 */
export function PlayerVocabularyRow({
  player,
  tokens,
  missingWords,
}: {
  player: PlayerVocabulary;
  tokens?: TranslatedToken[];
  missingWords: string[];
}) {
  const translated = player.translated.length;
  const untranslated = player.untranslated.length;
  const unknown = player.unknown.length + missingWords.length;
  const total = translated + untranslated + unknown;
  const messages = useMessages();

  return (
    <li className="flex flex-col gap-2 rounded border border-line bg-surface-muted px-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{player.name}</span>
        <span className="text-sm text-muted">
          {messages.vocabulary.translatedOf(translated, total)}
        </span>
      </div>
      <div
        role="img"
        aria-label={messages.vocabulary.gauge(translated, untranslated, unknown, total)}
        className="flex h-2.5 overflow-hidden rounded-full border border-faint bg-surface"
      >
        {translated > 0 && (
          <span className={translatedFill} style={{ width: `${(100 * translated) / total}%` }} />
        )}
        {untranslated > 0 && (
          <span
            className={untranslatedFill}
            style={{ width: `${(100 * untranslated) / total}%` }}
          />
        )}
      </div>
      {tokens && (
        <p className="whitespace-pre-wrap">
          {tokens.map((token, index) => (
            // The position is the token's identity in the text
            <Fragment key={index}>
              {/* Without the blank lines, which would stretch each player's row */}
              {token.space.replace(/\s*\n\s*/g, "\n")}
              <PlayerTranslation token={token} translations={player.translations[token.text]} />
            </Fragment>
          ))}
        </p>
      )}
      {total > 0 && translated === total ? (
        <p className="text-sm text-success">{messages.vocabulary.allTranslated}</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {untranslated > 0 && (
            <>
              <dt className="flex items-center gap-1.5 text-muted">
                <span className={`size-2.5 rounded-full border border-faint ${untranslatedFill}`} />
                {messages.vocabulary.untranslated}
              </dt>
              <dd className="flex flex-wrap gap-x-3">
                {player.untranslated.map((word) => (
                  <span key={word} className={untranslatedWord}>
                    {word}
                  </span>
                ))}
              </dd>
            </>
          )}
          {unknown > 0 && (
            <>
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="size-2.5 rounded-full border border-faint bg-surface" />
                {messages.vocabulary.unknown}
              </dt>
              <dd className="flex flex-wrap gap-x-3">
                {player.unknown.map((word) => (
                  <span key={word} className={unknownWord}>
                    {word}
                  </span>
                ))}
                {missingWords.map((word) => (
                  <span key={word} className="text-muted">
                    {word}
                  </span>
                ))}
              </dd>
            </>
          )}
        </dl>
      )}
    </li>
  );
}

/**
 * PlayerTranslation shows a token as the player translates it, from translations, their source
 * words of the token, missing when they don't know it.
 */
function PlayerTranslation({
  token,
  translations,
}: {
  token: TranslatedToken;
  translations?: string[];
}) {
  if (token.symbol) {
    return token.text;
  }
  if (token.missing) {
    return <span className="text-muted">{token.text}</span>;
  }
  if (translations === undefined) {
    return <span className={unknownWord}>{token.text}</span>;
  }
  if (translations.length === 0) {
    return <span className={untranslatedWord}>{token.text}</span>;
  }
  if (translations.length === 1) {
    return translations[0];
  }
  return (
    <span className="inline-flex flex-col border-l border-faint pl-1 align-middle leading-tight">
      {translations.map((translation) => (
        <span key={translation}>{translation}</span>
      ))}
    </span>
  );
}
