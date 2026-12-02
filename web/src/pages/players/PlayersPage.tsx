import type { SubmitEvent } from "react";
import { createPlayer, listPlayers } from "../../api/players.ts";
import { useAction } from "../../lib/useAction.ts";
import { useResource } from "../../lib/useResource.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";
import { LoginLinkBox } from "./components/LoginLinkBox.tsx";
import { PlayerRow } from "./components/PlayerRow.tsx";

/** PlayersPage lists and creates the players. */
export function PlayersPage() {
  const players = useResource(listPlayers, "players");
  const creation = useAction(createPlayer);

  async function create(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await creation.run(String(new FormData(form).get("name")))) {
      form.reset();
      players.reload();
    }
  }

  if (!players.data) {
    return players.error ? <PageError message={players.error} /> : <LoadingPage />;
  }
  return (
    <div className="flex flex-col gap-6">
      <title>Joueurs · hushtongue</title>
      <h1 className="text-2xl font-semibold">Joueurs</h1>

      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input
          name="name"
          aria-label="Nom du joueur"
          placeholder="Nom du joueur"
          required
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={creation.pending}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Créer
        </button>
      </form>

      {creation.error && <p className="text-red-700">{creation.error.message}</p>}
      {creation.result && (
        <LoginLinkBox name={creation.result.name} loginLink={creation.result.login_link} />
      )}
      {players.error && <p className="text-red-700">{players.error}</p>}

      {players.data.length === 0 ? (
        <p className="text-gray-600">Aucun joueur pour l'instant.</p>
      ) : (
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {players.data.map((player) => (
            <PlayerRow key={player.id} player={player} onDeleted={players.reload} />
          ))}
        </ul>
      )}
    </div>
  );
}
