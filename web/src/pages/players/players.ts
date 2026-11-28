import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import { createPlayer, deletePlayer, listPlayers, regenerateLoginLink } from "../../api/players.ts";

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

/** regenerateLoginLinkAction replaces the player's login link. */
export async function regenerateLoginLinkAction({ params }: ActionFunctionArgs) {
  try {
    const { login_link: loginLink } = await regenerateLoginLink(Number(params.id));
    return { loginLink };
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
