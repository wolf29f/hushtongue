import { readPlayersVocabulary } from "../../../api/players.ts";
import { useResource } from "../../../lib/useResource.ts";
import { PlayerVocabularyRow } from "./PlayerVocabularyRow.tsx";

/** PlayersVocabulary shows the GM what each player knows of the con words of the text. */
export function PlayersVocabulary({ words }: { words: string[] }) {
  const vocabulary = useResource(
    (signal) => readPlayersVocabulary(words, signal),
    words.join("\n"),
  );
  const players = vocabulary.data?.players;

  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 font-medium">
        <span className="theme-icon" data-icon="players" aria-hidden="true" />
        Vocabulaire des joueurs
      </h2>
      {vocabulary.error && <p className="text-danger">{vocabulary.error}</p>}
      {players?.length === 0 && <p className="text-muted">Aucun joueur pour l'instant.</p>}
      {players && players.length > 0 && (
        <ul className="flex flex-col gap-2">
          {players.map((player) => (
            <PlayerVocabularyRow key={player.id} player={player} />
          ))}
        </ul>
      )}
    </section>
  );
}
