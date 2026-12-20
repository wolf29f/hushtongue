import { request } from "./client.ts";

/** Player is a player account, created by the GM. */
export type Player = {
  id: number;
  name: string;
};

export function listPlayers(signal?: AbortSignal): Promise<Player[]> {
  return request("GET", "/players", undefined, signal);
}

/** createPlayer creates a player and returns their login link. */
export function createPlayer(name: string): Promise<Player & { login_link: string }> {
  return request("POST", "/players", { name });
}

/** regenerateLoginLink replaces the player's login link and ends their sessions. */
export function regenerateLoginLink(id: number): Promise<{ login_link: string }> {
  return request("POST", `/players/${id}/login-link`);
}

/** deletePlayer deletes the player with their dictionary, texts and sessions. */
export function deletePlayer(id: number): Promise<void> {
  return request("DELETE", `/players/${id}`);
}

/** PlayerVocabulary sorts con words by what a player noted of them. */
export type PlayerVocabulary = Player & {
  translated: string[];
  untranslated: string[];
  unknown: string[];
  /** translations holds the source words of each con word the player has noted, keyed as sent. */
  translations: Record<string, string[]>;
};

/** readPlayersVocabulary tells, for each player, which of the con words they know. */
export function readPlayersVocabulary(
  words: string[],
  signal?: AbortSignal,
): Promise<{ players: PlayerVocabulary[] }> {
  return request("QUERY", "/players/vocabulary", { words }, signal);
}
