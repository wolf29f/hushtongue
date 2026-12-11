import type { PlayerVocabulary } from "../../../api/players.ts";

// The gauge tells the statuses apart by their fill, whatever the theme's colors: full when
// translated, hatched without translation, empty when unknown
const translatedFill = "bg-success";
const untranslatedFill =
  "bg-[repeating-linear-gradient(135deg,var(--color-notice)_0_2px,transparent_2px_5px)]";

/** PlayerVocabularyRow shows how many words of the text a player has translated, and those to teach. */
export function PlayerVocabularyRow({ player }: { player: PlayerVocabulary }) {
  const translated = player.translated.length;
  const untranslated = player.untranslated.length;
  const total = translated + untranslated + player.unknown.length;

  return (
    <li className="flex flex-col gap-2 rounded border border-line bg-surface-muted px-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{player.name}</span>
        <span className="text-sm text-muted">
          {translated} {translated > 1 ? "mots traduits" : "mot traduit"} sur {total}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${translated} traduits, ${untranslated} sans traduction, ${player.unknown.length} inconnus, sur ${total}`}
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
      {total > 0 && translated === total ? (
        <p className="text-sm text-success">Tous les mots du texte sont traduits.</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {untranslated > 0 && (
            <>
              <dt className="flex items-center gap-1.5 text-muted">
                <span className={`size-2.5 rounded-full border border-faint ${untranslatedFill}`} />
                Sans traduction
              </dt>
              <dd className="flex flex-wrap gap-x-3">
                {player.untranslated.map((word) => (
                  <span
                    key={word}
                    className="underline decoration-notice decoration-dotted decoration-2 underline-offset-4"
                  >
                    {word}
                  </span>
                ))}
              </dd>
            </>
          )}
          {player.unknown.length > 0 && (
            <>
              <dt className="flex items-center gap-1.5 text-muted">
                <span className="size-2.5 rounded-full border border-faint bg-surface" />
                Inconnus
              </dt>
              <dd className="flex flex-wrap gap-x-3">
                {player.unknown.map((word) => (
                  <span
                    key={word}
                    className="underline decoration-danger decoration-wavy underline-offset-4"
                  >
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
