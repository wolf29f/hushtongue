import { request } from "./client.ts";

/** Player is a player account, created by the GM. */
export type Player = {
  id: number;
  name: string;
};

export function listPlayers(): Promise<Player[]> {
  return request("GET", "/players");
}

/** createPlayer creates a player and returns their magic link, given this once. */
export function createPlayer(name: string): Promise<Player & { link: string }> {
  return request("POST", "/players", { name });
}

/** regenerateLink replaces the player's magic link, which ends their sessions, and returns the new one. */
export function regenerateLink(id: number): Promise<{ link: string }> {
  return request("POST", `/players/${id}/link`);
}

/** deletePlayer deletes the player with their dictionary, texts and sessions. */
export function deletePlayer(id: number): Promise<void> {
  return request("DELETE", `/players/${id}`);
}
