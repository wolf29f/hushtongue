import type { SubmitEvent } from "react";
import { createPlayer, listPlayers } from "../../api/players.ts";
import { useAction } from "../../lib/useAction.ts";
import { useResource } from "../../lib/useResource.ts";
import { useMessages } from "../../locale.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";
import { LoginLinkBox } from "./components/LoginLinkBox.tsx";
import { PlayerRow } from "./components/PlayerRow.tsx";

/** PlayersPage lists and creates the players. */
export function PlayersPage() {
  const players = useResource(listPlayers, "players");
  const creation = useAction(createPlayer);
  const messages = useMessages();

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
      <title>{`${messages.menu.players} · hushtongue`}</title>
      <header className="page-header" data-page="players">
        <h1 className="text-2xl font-semibold">{messages.menu.players}</h1>
      </header>

      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input
          name="name"
          aria-label={messages.players.name}
          placeholder={messages.players.name}
          required
          className="min-w-0 flex-1 rounded border border-edge px-3 py-2"
        />
        <button
          type="submit"
          disabled={creation.pending}
          className="rounded bg-primary px-3 py-2 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {messages.players.create}
        </button>
      </form>

      {creation.error && <p className="text-danger">{creation.error.message}</p>}
      {creation.result && (
        <LoginLinkBox name={creation.result.name} loginLink={creation.result.login_link} />
      )}
      {players.error && <p className="text-danger">{players.error}</p>}

      {players.data.length === 0 ? (
        <p className="empty-state text-muted" data-empty="players">
          {messages.players.none}
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {players.data.map((player) => (
            <PlayerRow key={player.id} player={player} onDeleted={players.reload} />
          ))}
        </ul>
      )}
    </div>
  );
}
