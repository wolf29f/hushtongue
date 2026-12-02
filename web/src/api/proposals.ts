import { request } from "./client.ts";
import type { Kind } from "./words.ts";

/** PartWord is a word of a part, without id when it isn't stored yet. */
export type PartWord = { id?: number; text: string };

/** TranslationPart is a part of a decomposition with the con word translating it. */
export type TranslationPart = { kind: Kind; source: PartWord; con: PartWord };

/** Proposal is a way to translate a source word, made of parts. */
export type Proposal = {
  parts: TranslationPart[];
  /** homonyms lists the source words already translated by the con word it would form. */
  homonyms: string[];
};

/** listTranslationProposals returns the ways to translate the source word, best first. */
export async function listTranslationProposals(
  id: number,
  signal?: AbortSignal,
): Promise<Proposal[]> {
  const { proposals } = await request<{ proposals: Proposal[] }>(
    "GET",
    `/words/${id}/translation-proposals`,
    undefined,
    signal,
  );
  return proposals;
}

/** applyTranslationProposal stores the proposal with these parts as a translation of the word. */
export function applyTranslationProposal(id: number, parts: TranslationPart[]): Promise<void> {
  return request("POST", `/words/${id}/translation-proposals/apply`, { parts });
}
