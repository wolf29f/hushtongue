import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import { createPlayer, deletePlayer, listPlayers, regenerateLink } from "../../api/players.ts";

export function playersLoader({ request }: LoaderFunctionArgs) {
  return listPlayers(request.signal);
}

/** createPlayerAction creates a player. */
export async function createPlayerAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    return { player: await createPlayer(String(form.get("name"))) };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

/** regenerateLinkAction replaces the player's magic link. */
export async function regenerateLinkAction({ params }: ActionFunctionArgs) {
  try {
    const { link } = await regenerateLink(Number(params.id));
    return { link };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

/** deletePlayerAction deletes the player. */
export async function deletePlayerAction({ params }: ActionFunctionArgs) {
  try {
    await deletePlayer(Number(params.id));
    return {};
  } catch (err) {
    return { error: errorMessage(err) };
  }
}
