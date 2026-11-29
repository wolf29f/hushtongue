import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import { importDictionary } from "../../api/dictimport.ts";
import {
  addWord,
  existingWordID,
  langCon,
  type Language,
  langSource,
  getWord,
  listWords,
} from "../../api/words.ts";
import { currentUser } from "../../session.ts";

/**
 * dictionaryLoader returns a page of the words of lang, filtered by search, and the word just
 * added or found. lang defaults to source for the GM, con for a player.
 */
export async function dictionaryLoader({ request }: LoaderFunctionArgs) {
  const params = new URL(request.url).searchParams;
  let lang = params.get("lang") as Language;
  if (lang !== langSource && lang !== langCon) {
    lang = (await currentUser())?.role === "gm" ? langSource : langCon;
  }
  const search = params.get("search") ?? "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { words, total, pages } = await listWords(lang, search, page, request.signal);
  // On any page, so read on its own
  const shownID = Number(params.get("added") ?? params.get("existing"));
  const shown = shownID ? await getWord(shownID, request.signal) : undefined;
  return { lang, search, page, words, total, pages, shown, added: params.has("added") };
}

/** dictionaryAction adds a root, then shows the list with it. */
export async function dictionaryAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const lang = form.get("lang") as Language;
  try {
    const word = await addWord(lang, String(form.get("text")));
    return redirect(`/dictionary?lang=${lang}&added=${word.id}`);
  } catch (err) {
    const existingID = existingWordID(err);
    if (existingID) {
      return redirect(`/dictionary?lang=${lang}&existing=${existingID}`);
    }
    return { error: errorMessage(err) };
  }
}

/** importAction imports the export file of hushtongue v1 of the form. */
export async function importAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    return { result: await importDictionary(await readBase64(form.get("file") as File)) };
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

// readBase64 reads the file in base64, the encoding the API expects.
async function readBase64(file: File): Promise<string> {
  let binary = "";
  for (const byte of new Uint8Array(await file.arrayBuffer())) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
