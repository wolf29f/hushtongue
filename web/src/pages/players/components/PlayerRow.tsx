import { deletePlayer, type Player, regenerateLoginLink } from "../../../api/players.ts";
import { useAction } from "../../../lib/useAction.ts";
import { LoginLinkBox } from "./LoginLinkBox.tsx";

/** PlayerRow shows a player and its actions. */
export function PlayerRow({ player, onDeleted }: { player: Player; onDeleted: () => void }) {
  const regeneration = useAction(regenerateLoginLink);
  const deletion = useAction(deletePlayer);

  function regenerate() {
    if (
      window.confirm(
        `Régénérer le lien de connexion de ${player.name} ? L'ancien lien ne marchera plus et ses sessions seront fermées.`,
      )
    ) {
      void regeneration.run(player.id);
    }
  }

  async function remove() {
    if (
      window.confirm(
        `Supprimer ${player.name} ? Son dictionnaire, ses textes et ses sessions seront supprimés.`,
      ) &&
      (await deletion.run(player.id))
    ) {
      onDeleted();
    }
  }

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 font-medium">{player.name}</span>
        <button
          type="button"
          onClick={regenerate}
          disabled={regeneration.pending}
          className="rounded border border-gray-300 px-2 py-2 text-sm hover:bg-gray-100 disabled:opacity-50"
        >
          Régénérer le lien de connexion
        </button>
        <button
          type="button"
          onClick={() => void remove()}
          disabled={deletion.pending}
          className="rounded border border-red-300 px-2 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer
        </button>
      </div>
      {regeneration.result && (
        <LoginLinkBox name={player.name} loginLink={regeneration.result.login_link} />
      )}
      {regeneration.error && <p className="text-red-700">{regeneration.error.message}</p>}
      {deletion.error && <p className="text-red-700">{deletion.error.message}</p>}
    </li>
  );
}
