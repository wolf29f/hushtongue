import type { ReactNode } from "react";

/** fr holds the texts of the interface in French, the shape every language follows. */
export const fr = {
  common: {
    add: "Ajouter",
    cancel: "Annuler",
    delete: "Supprimer",
    save: "Enregistrer",
    copy: "Copier",
    copied: "Copié",
    loading: "Chargement…",
    generated: "générée",
  },
  locale: {
    label: "Langue",
  },
  themes: {
    label: "Thème",
    ivoire: "Ivoire",
    grimoire: "Grimoire",
    druidic: "Druidique",
    arcane: "Arcane",
    noel: "Noël",
  },
  menu: {
    translation: "Traduction",
    dictionary: "Dictionnaire",
    texts: "Textes",
    players: "Joueurs",
    logOut: "Déconnexion",
  },
  errors: {
    invalid_request: "Requête invalide.",
    unauthenticated: "Connexion requise.",
    invalid_credentials: "Nom ou mot de passe incorrect.",
    forbidden: "Réservé au MJ.",
    cross_origin: "Requête d'un autre site refusée.",
    not_found: "Ressource introuvable.",
    method_not_allowed: "Méthode non autorisée.",
    request_too_large: "Requête trop volumineuse.",
    unsupported_media_type: "Le corps de la requête doit être en JSON.",
    invalid_login_link: "Lien de connexion invalide, demandez-en un nouveau au MJ.",
    already_exists: "Cet élément existe déjà.",
    word_exists: "Ce mot existe déjà.",
    too_many_attempts: "Trop de tentatives, réessayez dans une minute.",
    internal: "Erreur interne.",
    database_unavailable: "Base de données indisponible.",
    unavailable: "Le serveur ne répond pas, réessayez plus tard.",
    word_required: "Le mot est requis.",
    player_name_required: "Le nom du joueur est requis.",
    word_too_long: "Le mot est trop long (100 caractères au maximum).",
    player_name_too_long: "Le nom du joueur est trop long (50 caractères au maximum).",
    text_too_long: "Le texte est trop long (20 000 caractères au maximum).",
    name_taken: "Ce nom est déjà pris.",
    stale_proposal: "Le dictionnaire a changé depuis : la proposition n'est plus valable.",
    invalid_import_file: "Ce fichier n'est pas un export valide de hushtongue v1.",
  },
  errorPage: {
    title: "Erreur",
    retry: "Réessayer",
  },
  notFound: {
    title: "Page introuvable",
    home: "Retour à l'accueil",
  },
  login: {
    title: "Connexion",
    name: "Nom",
    password: "Mot de passe",
    submit: "Se connecter",
    playersHint: "Joueurs : connectez-vous avec le lien envoyé par le MJ.",
    connecting: "Connexion…",
  },
  kinds: {
    root: "racine",
    prefix: "préfixe",
    suffix: "suffixe",
  },
  statuses: {
    translated: "traduit",
    untranslated: "sans traduction",
    unknown: "inconnu",
  },
  dictionary: {
    searchOrAdd: "Chercher ou ajouter un mot",
    shown: (text: string, added: boolean) => `« ${text} » ${added ? "ajouté" : "existe déjà"}.`,
    openSheet: "Ouvrir la fiche",
    noMatch: (search: string) => `Aucun mot ne contient « ${search} ». Entrée l'ajoute.`,
    noWords: "Aucun mot.",
    pages: "Pages",
    previous: "← Précédente",
    next: "Suivante →",
    pageOf: (page: number, pages: number, total: number) =>
      `Page ${page} sur ${pages} · ${total} ${total > 1 ? "mots" : "mot"}`,
  },
  dictionaryImport: {
    summary: "Importer un dictionnaire de la v1",
    file: "Fichier d'export",
    importing: "Import…",
    import: "Importer",
    hint: "Le fichier exporté depuis la v1. Les mots et traductions déjà présents sont gardés.",
    result: (words: number, translations: number) =>
      `${words} ${words > 1 ? "mots" : "mot"} et ${translations} ${translations > 1 ? "traductions" : "traduction"} ajoutés.`,
  },
  word: {
    text: "Texte du mot",
    rename: "Renommer",
    mergePrompt: "Fusionner les deux mots ? Leurs traductions seront regroupées.",
    merge: "Fusionner",
    kind: "Type du mot",
    seeWord: "Voir le mot",
    confirmKind: (kind: string, translations: number) =>
      `Passer en ${kind} ? ${translations > 1 ? `Ses ${translations} traductions seront supprimées` : "Sa traduction sera supprimée"}.`,
    confirmDelete: "Supprimer ce mot ? Ses traductions seront aussi supprimées.",
    translations: "Traductions",
    addTranslation: "Ajouter une traduction",
    generateTranslation: "Générer une traduction",
    noTranslations: "Aucune traduction.",
    deleteWord: "Supprimer le mot",
  },
  translation: {
    in: (language: string) => `Traduction en ${language}`,
    of: (text: string) => `Traduction de « ${text} »`,
    searchOrAddIn: (language: string) => `Chercher ou ajouter un mot en ${language}`,
    noExisting: "Aucun mot existant : Ajouter le crée.",
    confirmDelete: (text: string) => `Supprimer la traduction « ${text} » ?`,
    delete: (text: string) => `Supprimer la traduction « ${text} »`,
    addTo: (text: string) => `Ajouter une traduction à « ${text} »`,
    editNote: "Modifier la note",
    addNote: "Ajouter une note",
    noteOn: (text: string) => `Note sur « ${text} »`,
    notePlaceholder: "Note (vide pour la retirer)",
  },
  proposals: {
    generation: "Génération",
    generating: "Génération…",
    generateOf: (text: string) => `Générer une traduction de « ${text} »`,
    legend: "Décomposition → traduction, la meilleure d'abord :",
    known: "déjà au dictionnaire",
    homonymOf: (words: string[]) =>
      `⚠ homonyme de ${words.map((word) => `« ${word} »`).join(", ")}`,
    current: "traduction actuelle",
    apply: "Appliquer",
  },
  texts: {
    search: "Chercher dans les textes et leurs notes",
    noMatch: (search: string) => `Aucun texte ni note ne contient « ${search} ».`,
    noTexts: (translationLink: ReactNode) => (
      <>Aucun texte mémorisé. Mémorisez-en un depuis la page {translationLink}.</>
    ),
    confirmDelete: "Supprimer ce texte ? Il ne pourra pas être retrouvé.",
    delete: "Supprimer le texte",
  },
  savedText: {
    title: "Texte mémorisé",
    savedOn: (date: string) => `Enregistré le ${date}.`,
    note: "Note sur le texte",
    notePlaceholder: "Note sur le texte (facultative)",
    save: "Mémoriser le texte",
    saveAsNew: "Mémoriser comme nouveau",
  },
  players: {
    name: "Nom du joueur",
    create: "Créer",
    none: "Aucun joueur pour l'instant.",
    loginLinkOf: (name: ReactNode) => (
      <>
        Lien de connexion de {name}, à lui transmettre. Il ne sera plus affiché ensuite : en cas de
        perte, régénérez-le.
      </>
    ),
    loginLink: "Lien de connexion",
    regenerate: "Régénérer le lien de connexion",
    confirmRegenerate: (name: string) =>
      `Régénérer le lien de connexion de ${name} ? L'ancien lien ne marchera plus et ses sessions seront fermées.`,
    confirmDelete: (name: string) =>
      `Supprimer ${name} ? Son dictionnaire, ses textes et ses sessions seront supprimés.`,
  },
  vocabulary: {
    title: "Vocabulaire des joueurs",
    translatedOf: (translated: number, total: number) =>
      `${translated} ${translated > 1 ? "mots traduits" : "mot traduit"} sur ${total}`,
    gauge: (translated: number, untranslated: number, unknown: number, total: number) =>
      `${translated} ${translated > 1 ? "traduits" : "traduit"}, ${untranslated} sans traduction, ${unknown} ${unknown > 1 ? "inconnus" : "inconnu"}, sur ${total}`,
    allTranslated: "Tous les mots du texte sont traduits.",
    untranslated: "Sans traduction",
    unknown: "Inconnus",
    showTranslations: "Afficher les traductions",
    hideTranslations: "Masquer les traductions",
  },
  translator: {
    invert: "Inverser",
    textIn: (language: string) => `Texte en ${language}`,
    words: "Mots du texte",
    keysHint:
      "Tab passe d'un mot à l'autre, ↑ ↓ change de traduction, + en ajoute une, Suppr la supprime.",
    saveNewWords: (count: number) => `Mémoriser les nouveaux mots (${count})`,
    suggestions: "Suggestions",
    moreSuggestions: "Autres suggestions",
    suggestionsHint: "Entrée ou Tab pour compléter, ↑ ↓ pour choisir, Échap pour fermer",
    paste: "Coller",
    pasteRefused:
      "Le presse-papiers n'est pas accessible : collez avec le clavier ou un appui long.",
  },
};

/** Messages are the texts of the interface in one language. */
export type Messages = typeof fr;
