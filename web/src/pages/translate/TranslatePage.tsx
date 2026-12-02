import { useSearchParams } from "react-router";
import { getSavedText } from "../../api/texts.ts";
import { langCon, type Language, langSource } from "../../api/words.ts";
import { useResource } from "../../lib/useResource.ts";
import { useSession } from "../../session.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";
import { Translator } from "./components/Translator.tsx";

/**
 * TranslatePage translates a typed text, or the saved text opened with the text param. lang
 * defaults to the opened text's, else to the one the user knows least.
 */
export function TranslatePage() {
  const [params] = useSearchParams();
  const gm = useSession().me?.role === "gm";
  const textID = Number(params.get("text"));
  const opened = useResource(
    (signal) => (textID ? getSavedText(textID, signal) : Promise.resolve(undefined)),
    String(textID),
  );

  if (textID && opened.data?.id !== textID) {
    return opened.error ? <PageError message={opened.error} /> : <LoadingPage />;
  }
  let lang = params.get("lang") as Language;
  if (lang !== langSource && lang !== langCon) {
    lang = opened.data?.lang ?? (gm ? langSource : langCon);
  }
  // Another text opened starts anew
  return <Translator key={textID} lang={lang} savedText={textID ? opened.data : undefined} />;
}
