import { useEffect, useRef } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { LoginLinkBox } from "./components/LoginLinkBox.tsx";
import { PlayerRow } from "./components/PlayerRow.tsx";
import type { createPlayerAction, playersLoader } from "./players.ts";

/** PlayersPage lists and creates the players. */
export function PlayersPage() {
  const players = useLoaderData<typeof playersLoader>();
  const create = useFetcher<typeof createPlayerAction>();
  const createForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (create.data?.player) {
      createForm.current?.reset();
    }
  }, [create.data]);

  return (
    <div className="flex flex-col gap-6">
      <title>Joueurs · hushtongue</title>
      <h1 className="text-2xl font-semibold">Joueurs</h1>

      <create.Form
        method="post"
        action="/players"
        ref={createForm}
        className="flex flex-wrap gap-2"
      >
        <input
          name="name"
          aria-label="Nom du joueur"
          placeholder="Nom du joueur"
          required
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={create.state !== "idle"}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Créer
        </button>
      </create.Form>

      {create.data?.error && <p className="text-red-700">{create.data.error}</p>}
      {create.data?.player && (
        <LoginLinkBox name={create.data.player.name} loginLink={create.data.player.login_link} />
      )}

      {players.length === 0 ? (
        <p className="text-gray-600">Aucun joueur pour l'instant.</p>
      ) : (
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {players.map((player) => (
            <PlayerRow key={player.id} player={player} />
          ))}
        </ul>
      )}
    </div>
  );
}
