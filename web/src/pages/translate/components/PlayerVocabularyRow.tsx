import type { PlayerVocabulary } from "../../../api/players.ts";
import { statusUnknown, statusUntranslated } from "../../../api/translate.ts";
import { statusStyles } from "../status.ts";

/** PlayerVocabularyRow shows how many words of the text a player knows, and those to teach. */
export function PlayerVocabularyRow({ player }: { player: PlayerVocabulary }) {
  const known = player.translated.length;
  const total = known + player.untranslated.length + player.unknown.length;
  const segments = [
    { count: known, color: "bg-success" },
    { count: player.untranslated.length, color: "bg-notice" },
    { count: player.unknown.length, color: "bg-danger" },
  ];

  return (
    <li className="flex flex-col gap-2 rounded border border-line bg-surface-muted px-3 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-medium">{player.name}</span>
        <span className="text-sm text-muted">
          {known} {known > 1 ? "mots connus" : "mot connu"} sur {total}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${known} sur ${total} connus, ${player.untranslated.length} sans traduction, ${player.unknown.length} inconnus`}
        className="flex h-2 gap-px overflow-hidden rounded-full bg-line"
      >
        {segments
          .filter((segment) => segment.count > 0)
          .map((segment) => (
            <span
              key={segment.color}
              className={segment.color}
              style={{ width: `${(100 * segment.count) / total}%` }}
            />
          ))}
      </div>
      {total > 0 && known === total ? (
        <p className="text-sm text-success">Tous les mots du texte sont connus.</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          {player.untranslated.length > 0 && (
            <>
              <dt className="text-muted">Sans traduction</dt>
              <dd className="flex flex-wrap gap-x-3">
                {player.untranslated.map((word) => (
                  <span key={word} className={statusStyles[statusUntranslated]}>
                    {word}
                  </span>
                ))}
              </dd>
            </>
          )}
          {player.unknown.length > 0 && (
            <>
              <dt className="text-muted">Inconnus</dt>
              <dd className="flex flex-wrap gap-x-3">
                {player.unknown.map((word) => (
                  <span key={word} className={statusStyles[statusUnknown]}>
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
