import { type ActionFunctionArgs, type LoaderFunctionArgs, redirect } from "react-router";
import { errorMessage } from "../../api/auth.ts";
import {
  addTranslation,
  addTranslationText,
  changeWordKind,
  deleteTranslation,
  deleteWord,
  existingWordID,
  getWord,
  type Kind,
  listWords,
  mergeWords,
  otherLanguage,
  renameWord,
  setTranslationNote,
} from "../../api/words.ts";
import { currentUser } from "../../session.ts";

/**
 * wordLoader returns the word's sheet. With the search param, results lists
 * the words of the other language, not translations yet, containing it.
 */
export async function wordLoader({ params, request }: LoaderFunctionArgs) {
  const gm = (await currentUser())?.role === "gm";
  const word = await getWord(Number(params.id), request.signal);
  const search = new URL(request.url).searchParams.get("search");
  if (search === null) {
    return { gm, word, search, results: null };
  }
  const linked = new Set(word.translations.map((translation) => translation.word.id));
  const { words } = await listWords(otherLanguage(word.lang), search.trim(), 1, request.signal);
  return { gm, word, search, results: words.filter((result) => !linked.has(result.id)) };
}

/** renameAction renames the word, or returns the id of the word it collides with. */
export async function renameAction({ params, request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    await renameWord(Number(params.id), String(form.get("text")));
    return {};
  } catch (err) {
    return { error: errorMessage(err), existingID: existingWordID(err) };
  }
}

/** mergeAction merges the word into another, then opens it. */
export async function mergeAction({ params, request }: ActionFunctionArgs) {
  const form = await request.formData();
  const into = Number(form.get("into"));
  try {
    await mergeWords(Number(params.id), into);
  } catch (err) {
    return { error: errorMessage(err) };
  }
  return redirect(`/dictionary/${into}`);
}

/** kindAction changes the word's kind, or returns the id of the word it collides with. */
export async function kindAction({ params, request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    await changeWordKind(Number(params.id), form.get("kind") as Kind);
    return {};
  } catch (err) {
    return { error: errorMessage(err), existingID: existingWordID(err) };
  }
}

/** deleteWordAction deletes the word, then opens the dictionary. */
export async function deleteWordAction({ params, request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    await deleteWord(Number(params.id));
  } catch (err) {
    return { error: errorMessage(err) };
  }
  return redirect(`/dictionary?lang=${form.get("lang")}`);
}

/** addWordTranslationAction links the word to word_id or text, keeping the picker open. */
export async function addWordTranslationAction({ params, request }: ActionFunctionArgs) {
  const id = Number(params.id);
  const form = await request.formData();
  try {
    if (form.has("word_id")) {
      await addTranslation(id, Number(form.get("word_id")));
    } else {
      await addTranslationText(id, String(form.get("text")));
    }
  } catch (err) {
    return { error: errorMessage(err) };
  }
  return redirect(`/dictionary/${id}?search=`);
}

/** noteAction sets the note of the translation. */
export async function noteAction({ params, request }: ActionFunctionArgs) {
  const form = await request.formData();
  try {
    await setTranslationNote(Number(params.id), String(form.get("note")));
    return {};
  } catch (err) {
    return { error: errorMessage(err) };
  }
}

/** deleteTranslationAction deletes the translation. */
export async function deleteTranslationAction({ params }: ActionFunctionArgs) {
  try {
    await deleteTranslation(Number(params.id));
    return {};
  } catch (err) {
    return { error: errorMessage(err) };
  }
}
