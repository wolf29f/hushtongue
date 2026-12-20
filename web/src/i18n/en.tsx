import type { ReactNode } from "react";
import type { Messages } from "./fr.tsx";

/** en holds the texts of the interface in English. */
export const en: Messages = {
  common: {
    add: "Add",
    cancel: "Cancel",
    delete: "Delete",
    save: "Save",
    copy: "Copy",
    copied: "Copied",
    loading: "Loading…",
    generated: "generated",
  },
  locale: {
    label: "Language",
  },
  themes: {
    label: "Theme",
    ivoire: "Ivory",
    grimoire: "Grimoire",
    druidic: "Druidic",
    arcane: "Arcane",
    noel: "Christmas",
  },
  menu: {
    translation: "Translation",
    dictionary: "Dictionary",
    texts: "Texts",
    players: "Players",
    logOut: "Log out",
  },
  errors: {
    invalid_request: "Invalid request.",
    unauthenticated: "Login required.",
    invalid_credentials: "Wrong name or password.",
    forbidden: "For the GM only.",
    cross_origin: "Request from another site refused.",
    not_found: "Resource not found.",
    method_not_allowed: "Method not allowed.",
    request_too_large: "Request too large.",
    unsupported_media_type: "The request body must be JSON.",
    invalid_login_link: "Invalid login link, ask the GM for a new one.",
    already_exists: "This item already exists.",
    word_exists: "This word already exists.",
    too_many_attempts: "Too many attempts, try again in a minute.",
    internal: "Internal error.",
    database_unavailable: "Database unavailable.",
    unavailable: "The server isn't answering, try again later.",
    word_required: "The word is required.",
    player_name_required: "The player's name is required.",
    word_too_long: "The word is too long (100 characters at most).",
    player_name_too_long: "The player's name is too long (50 characters at most).",
    text_too_long: "The text is too long (20,000 characters at most).",
    name_taken: "This name is already taken.",
    stale_proposal: "The dictionary has changed since: the proposal no longer holds.",
    invalid_import_file: "This file isn't a valid hushtongue v1 export.",
  },
  errorPage: {
    title: "Error",
    retry: "Try again",
  },
  notFound: {
    title: "Page not found",
    home: "Back to the home page",
  },
  login: {
    title: "Log in",
    name: "Name",
    password: "Password",
    submit: "Log in",
    playersHint: "Players: log in with the link sent by the GM.",
    connecting: "Logging in…",
  },
  kinds: {
    root: "root",
    prefix: "prefix",
    suffix: "suffix",
  },
  statuses: {
    translated: "translated",
    untranslated: "untranslated",
    unknown: "unknown",
  },
  dictionary: {
    searchOrAdd: "Search or add a word",
    shown: (text: string, added: boolean) => `“${text}” ${added ? "added" : "already exists"}.`,
    openSheet: "Open the sheet",
    noMatch: (search: string) => `No word contains “${search}”. Enter adds it.`,
    noWords: "No words.",
    pages: "Pages",
    previous: "← Previous",
    next: "Next →",
    pageOf: (page: number, pages: number, total: number) =>
      `Page ${page} of ${pages} · ${total} ${total === 1 ? "word" : "words"}`,
  },
  dictionaryImport: {
    summary: "Import a v1 dictionary",
    file: "Export file",
    importing: "Importing…",
    import: "Import",
    hint: "The file exported from v1. The words and translations already there are kept.",
    result: (words: number, translations: number) =>
      `${words} ${words === 1 ? "word" : "words"} and ${translations} ${translations === 1 ? "translation" : "translations"} added.`,
  },
  word: {
    text: "Text of the word",
    rename: "Rename",
    mergePrompt: "Merge both words? Their translations will be gathered.",
    merge: "Merge",
    kind: "Kind of the word",
    seeWord: "See the word",
    confirmKind: (kind: string, translations: number) =>
      `Make it a ${kind}? ${translations === 1 ? "Its translation" : `Its ${translations} translations`} will be deleted.`,
    confirmDelete: "Delete this word? Its translations will be deleted too.",
    translations: "Translations",
    addTranslation: "Add a translation",
    generateTranslation: "Generate a translation",
    noTranslations: "No translations.",
    deleteWord: "Delete the word",
  },
  translation: {
    in: (language: string) => `Translation in ${language}`,
    of: (text: string) => `Translation of “${text}”`,
    searchOrAddIn: (language: string) => `Search or add a word in ${language}`,
    noExisting: "No existing word: Add creates it.",
    confirmDelete: (text: string) => `Delete the translation “${text}”?`,
    delete: (text: string) => `Delete the translation “${text}”`,
    addTo: (text: string) => `Add a translation to “${text}”`,
    editNote: "Edit the note",
    addNote: "Add a note",
    noteOn: (text: string) => `Note on “${text}”`,
    notePlaceholder: "Note (empty to remove it)",
  },
  proposals: {
    generation: "Generation",
    generating: "Generating…",
    generateOf: (text: string) => `Generate a translation of “${text}”`,
    legend: "Decomposition → translation, the best first:",
    known: "already in the dictionary",
    homonymOf: (words: string[]) => `⚠ homonym of ${words.map((word) => `“${word}”`).join(", ")}`,
    current: "current translation",
    apply: "Apply",
  },
  texts: {
    search: "Search the texts and their notes",
    noMatch: (search: string) => `No text or note contains “${search}”.`,
    noTexts: (translationLink: ReactNode) => (
      <>No saved text. Save one from the {translationLink} page.</>
    ),
    confirmDelete: "Delete this text? It can't be recovered.",
    delete: "Delete the text",
  },
  savedText: {
    title: "Saved text",
    savedOn: (date: string) => `Saved on ${date}.`,
    note: "Note on the text",
    notePlaceholder: "Note on the text (optional)",
    save: "Save the text",
    saveAsNew: "Save as new",
  },
  players: {
    name: "Player's name",
    create: "Create",
    none: "No players yet.",
    loginLinkOf: (name: ReactNode) => (
      <>
        Login link of {name}, to hand over. It won't be shown again: if it gets lost, regenerate it.
      </>
    ),
    loginLink: "Login link",
    regenerate: "Regenerate the login link",
    confirmRegenerate: (name: string) =>
      `Regenerate the login link of ${name}? The old link will stop working and their sessions will be closed.`,
    confirmDelete: (name: string) =>
      `Delete ${name}? Their dictionary, texts and sessions will be deleted.`,
  },
  vocabulary: {
    title: "Players' vocabulary",
    translatedOf: (translated: number, total: number) =>
      `${translated} of ${total} ${total === 1 ? "word" : "words"} translated`,
    gauge: (translated: number, untranslated: number, unknown: number, total: number) =>
      `${translated} translated, ${untranslated} untranslated, ${unknown} unknown, of ${total}`,
    allTranslated: "Every word of the text is translated.",
    untranslated: "Untranslated",
    unknown: "Unknown",
    showTranslations: "Show translations",
    hideTranslations: "Hide translations",
  },
  translator: {
    invert: "Invert",
    textIn: (language: string) => `Text in ${language}`,
    words: "Words of the text",
    keysHint:
      "Tab moves from word to word, ↑ ↓ changes the translation, + adds one, Delete deletes it.",
    saveNewWords: (count: number) => `Save the new words (${count})`,
    suggestions: "Suggestions",
    moreSuggestions: "More suggestions",
    suggestionsHint: "Enter or Tab to complete, ↑ ↓ to choose, Esc to close",
    paste: "Paste",
    pasteRefused: "The clipboard isn't reachable: paste with the keyboard or a long press.",
  },
};
