import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import {
  createWord,
  existingWordID,
  langCon,
  type Language,
  langSource,
  listWords,
} from "../../api/words.ts";
import { currentUser } from "../../session.ts";

/**
 * dictionaryLoader lists the words of lang, filtered by search. lang defaults
 * to source for the GM, con for a player.
 */
export async function dictionaryLoader({ request }: LoaderFunctionArgs) {
  const params = new URL(request.url).searchParams;
  let lang = params.get("lang") as Language;
  if (lang !== langSource && lang !== langCon) {
    lang = (await currentUser())?.role === "gm" ? langSource : langCon;
  }
  const search = params.get("search") ?? "";
  const words = await listWords(lang, search, request.signal);
  const added = words.find((word) => word.id === Number(params.get("added")));
  const existing = words.find((word) => word.id === Number(params.get("existing")));
  return { lang, search, words, added, existing };
}

/** dictionaryAction adds a root, then shows the list with it. */
export async function dictionaryAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const lang = form.get("lang") as Language;
  try {
    const word = await createWord(lang, String(form.get("text")));
    return redirect(`/dictionary?lang=${lang}&added=${word.id}`);
  } catch (err) {
    const existingID = existingWordID(err);
    if (existingID) {
      return redirect(`/dictionary?lang=${lang}&existing=${existingID}`);
    }
    return { error: errorMessage(err) };
  }
}
