import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import {
  applyTranslationProposal,
  listTranslationProposals,
  type TranslationPart,
} from "../../api/proposals.ts";
import { getWord } from "../../api/words.ts";

/** translationProposalsLoader returns the source word and the ways to translate it. */
export async function translationProposalsLoader({ params, request }: LoaderFunctionArgs) {
  const id = Number(params.id);
  const [word, proposals] = await Promise.all([
    getWord(id, request.signal),
    listTranslationProposals(id, request.signal),
  ]);
  return { word, proposals };
}

/** translationProposalsAction stores the proposal sent as parts, then opens the word's sheet. */
export async function translationProposalsAction({ params, request }: ActionFunctionArgs) {
  const id = Number(params.id);
  const form = await request.formData();
  try {
    await applyTranslationProposal(id, JSON.parse(String(form.get("parts"))) as TranslationPart[]);
  } catch (err) {
    return { error: errorMessage(err) };
  }
  return redirect(`/dictionary/${id}`);
}

/** applyProposalAction stores the proposal sent as parts, staying on the page. */
export async function applyProposalAction({ params, request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    await applyTranslationProposal(
      Number(params.id),
      JSON.parse(String(form.get("parts"))) as TranslationPart[],
    );
    return {};
  } catch (err) {
    return { error: errorMessage(err) };
  }
}
