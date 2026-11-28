import { request } from "./client.ts";

/** Player is a player account, created by the GM. */
export type Player = {
  id: number;
  name: string;
};

export function listPlayers(signal?: AbortSignal): Promise<Player[]> {
  return request("GET", "/players", undefined, signal);
}

/** createPlayer creates a player and returns their magic link. */
export function createPlayer(name: string): Promise<Player & { link: string }> {
  return request("POST", "/players", { name });
}

/** regenerateLink replaces the player's magic link and ends their sessions. */
export function regenerateLink(id: number): Promise<{ link: string }> {
  return request("POST", `/players/${id}/link`);
}

/** deletePlayer deletes the player with their dictionary, texts and sessions. */
export function deletePlayer(id: number): Promise<void> {
  return request("DELETE", `/players/${id}`);
}
