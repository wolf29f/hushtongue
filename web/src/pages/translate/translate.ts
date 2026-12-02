import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import {
  addTranslation,
  addTranslationText,
  addWord,
  existingWordID,
  langCon,
  type Language,
  langSource,
} from "../../api/words.ts";
import { currentUser } from "../../session.ts";

/** translateLoader returns the language typed, by default the one the user knows least. */
export async function translateLoader({ request }: LoaderFunctionArgs) {
  const gm = (await currentUser())?.role === "gm";
  let lang = new URL(request.url).searchParams.get("lang") as Language;
  if (lang !== langSource && lang !== langCon) {
    lang = gm ? langSource : langCon;
  }
  return { gm, lang };
}

/**
 * addTranslationAction links the token's root, stored first when unknown, to the word target_id or to the
 * root text of the other language.
 */
export async function addTranslationAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    const id = form.has("root_id")
      ? Number(form.get("root_id"))
      : await addRoot(form.get("lang") as Language, String(form.get("token")));
    if (form.has("target_id")) {
      await addTranslation(id, Number(form.get("target_id")));
    } else {
      await addTranslationText(id, String(form.get("text")));
    }
    return {};
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

/** addWordsAction stores the words of the form as roots, skipping those already known. */
export async function addWordsAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const lang = form.get("lang") as Language;
  try {
    for (const word of form.getAll("word")) {
      await addRoot(lang, String(word));
    }
    return {};
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

// addRoot stores the root text, and returns its id or the id of the root already there.
async function addRoot(lang: Language, text: string): Promise<number> {
  try {
    return (await addWord(lang, text)).id;
  } catch (err) {
    const existingID = existingWordID(err);
    if (existingID) {
      return existingID;
    }
    throw err;
  }
}
