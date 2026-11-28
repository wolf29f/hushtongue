import type { SubmitEvent } from "react";
import { useFetcher } from "react-router";
import type { Player } from "../../../api/players.ts";
import { LoginLinkBox } from "./LoginLinkBox.tsx";
import type { deletePlayerAction, regenerateLoginLinkAction } from "../players.ts";

/** PlayerRow shows a player and its actions. */
export function PlayerRow({ player }: { player: Player }) {
  const regeneration = useFetcher<typeof regenerateLoginLinkAction>();
  const deletion = useFetcher<typeof deletePlayerAction>();

  function confirmLink(e: SubmitEvent) {
    if (
      !window.confirm(
        `Régénérer le lien de connexion de ${player.name} ? L'ancien lien ne marchera plus et ses sessions seront fermées.`,
      )
    ) {
      e.preventDefault();
    }
  }

  function confirmDelete(e: SubmitEvent) {
    if (
      !window.confirm(
        `Supprimer ${player.name} ? Son dictionnaire, ses textes et ses sessions seront supprimés.`,
      )
    ) {
      e.preventDefault();
    }
  }

  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex-1 font-medium">{player.name}</span>
        <regeneration.Form
          method="post"
          action={`/players/${player.id}/login-link`}
          onSubmit={confirmLink}
        >
          <button
            type="submit"
            disabled={regeneration.state !== "idle"}
            className="rounded border border-gray-300 px-2 py-2 text-sm hover:bg-gray-100 disabled:opacity-50"
          >
            Régénérer le lien de connexion
          </button>
        </regeneration.Form>
        <deletion.Form
          method="post"
          action={`/players/${player.id}/delete`}
          onSubmit={confirmDelete}
        >
          <button
            type="submit"
            disabled={deletion.state !== "idle"}
            className="rounded border border-red-300 px-2 py-2 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
          >
            Supprimer
          </button>
        </deletion.Form>
      </div>
      {regeneration.data?.loginLink && (
        <LoginLinkBox name={player.name} loginLink={regeneration.data.loginLink} />
      )}
      {regeneration.data?.error && <p className="text-red-700">{regeneration.data.error}</p>}
      {deletion.data?.error && <p className="text-red-700">{deletion.data.error}</p>}
    </li>
  );
}
