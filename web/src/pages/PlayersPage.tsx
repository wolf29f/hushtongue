import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { Form, useActionData, useLoaderData, useNavigation } from "react-router";
import type { Player } from "../api/players.ts";
import type { playersAction, playersLoader } from "../routes.tsx";

export function PlayersPage() {
  const players = useLoaderData<typeof playersLoader>();
  const result = useActionData<typeof playersAction>();
  const busy = useNavigation().state !== "idle";
  const createForm = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (result?.created) {
      createForm.current?.reset();
    }
  }, [result]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Joueurs</h1>

      <Form method="post" ref={createForm} className="flex flex-wrap gap-2">
        <input
          name="name"
          aria-label="Nom du joueur"
          placeholder="Nom du joueur"
          required
          className="min-w-0 flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          name="intent"
          value="create"
          disabled={busy}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Créer
        </button>
      </Form>

      {result?.error && <p className="text-red-700">{result.error}</p>}
      {result?.link && <LinkBox name={result.name ?? ""} link={result.link} />}

      {players.length === 0 ? (
        <p className="text-gray-600">Aucun joueur pour l'instant.</p>
      ) : (
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {players.map((player) => (
            <PlayerRow key={player.id} player={player} busy={busy} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** LinkBox shows a magic link, which the API gives only once. */
function LinkBox({ name, link }: { name: string; link: string }) {
  const [copied, setCopied] = useState(false);

  function copy() {
    navigator.clipboard.writeText(link).then(() => setCopied(true));
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-green-300 bg-green-50 p-3">
      <p>
        Lien de connexion de <strong>{name}</strong>, à lui transmettre. Il ne sera plus affiché
        ensuite : en cas de perte, régénérez-le.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          readOnly
          value={link}
          aria-label="Lien de connexion"
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded border border-gray-300 bg-white px-3 py-2 font-mono text-sm"
        />
        {/* The clipboard exists only over HTTPS or on localhost: elsewhere, the GM selects the link */}
        {navigator.clipboard && (
          <button
            type="button"
            onClick={copy}
            className="rounded border border-gray-300 bg-white px-3 py-2 hover:bg-gray-100"
          >
            {copied ? "Copié" : "Copier"}
          </button>
        )}
      </div>
    </div>
  );
}

function PlayerRow({ player, busy }: { player: Player; busy: boolean }) {
  function confirmLink(e: SubmitEvent) {
    if (
      !window.confirm(
        `Régénérer le lien de ${player.name} ? L'ancien lien ne marchera plus et ses sessions seront fermées.`,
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
    <li className="flex flex-wrap items-center gap-2 py-3">
      <span className="flex-1 font-medium">{player.name}</span>
      <Form method="post" onSubmit={confirmLink}>
        <input type="hidden" name="id" value={player.id} />
        <input type="hidden" name="name" value={player.name} />
        <button
          type="submit"
          name="intent"
          value="link"
          disabled={busy}
          className="rounded border border-gray-300 px-2 py-1 text-sm hover:bg-gray-100 disabled:opacity-50"
        >
          Régénérer le lien
        </button>
      </Form>
      <Form method="post" onSubmit={confirmDelete}>
        <input type="hidden" name="id" value={player.id} />
        <button
          type="submit"
          name="intent"
          value="delete"
          disabled={busy}
          className="rounded border border-red-300 px-2 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50"
        >
          Supprimer
        </button>
      </Form>
    </li>
  );
}
