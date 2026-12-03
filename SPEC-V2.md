# hushtongue v2 — spec

Application web auto-hébergée pour créer une conlang et s'en servir en partie de jeu de rôle : un serveur Go qui sert une API JSON et le front React, sur Postgres, en une seule image Docker.

## Périmètre

- Traduction d'un texte saisi librement, dans les deux sens : coloration des mots selon ce que le dictionnaire en sait, suggestions pendant la frappe, choix d'une traduction par mot, ajout et suppression d'une traduction depuis la page, mémorisation des mots inconnus, copie du texte traduit, collage d'un texte.
- Dictionnaire : liste par langue avec filtre et pagination, ajout d'un mot, fiche du mot (traductions, ajout par mot existant ou nouveau, note, suppression d'un lien, renommage avec proposition de fusion, suppression du mot).
- MJ uniquement : type des mots (racine, préfixe, suffixe ; changer le type supprime les traductions du mot, après confirmation), génération de traductions avec décompositions, propositions classées et marquage des homonymes.
- Textes mémorisés et notes privées.
- Import du dictionnaire exporté par la v1 (`v1.1.0`).
- Comptes : un MJ, des joueurs connectés par un lien de connexion. Chacun a son propre dictionnaire.
- Utilisable sur ordinateur et sur téléphone, à la table de jeu.

## Utilisateurs et rôles

- Deux rôles, `gm` et `player`. Le serveur contrôle les fonctions réservées au MJ selon le rôle de la session ; le front les masque.
- Un seul MJ, identifié par son rôle : une seule ligne `gm` dans `users`, créée au démarrage, dont le nom suit `HUSHTONGUE_GM_USERNAME`. Changer ce nom garde le compte et son dictionnaire. Le mot de passe n'est pas stocké : il est comparé à `HUSHTONGUE_GM_PASSWORD` en temps constant. Un hash en base n'apporterait rien tant que la configuration contient le mot de passe en clair ; le `.env` est protégé par ses droits (`chmod 600`).
- Les joueurs sont créés par le MJ (un nom affiché, unique), sans mot de passe.
- Chaque utilisateur, MJ compris, a son dictionnaire, ses textes et ses notes ; personne ne voit les données d'un autre.
- Direction par défaut : la langue que l'utilisateur connaît le moins, la langue source pour le MJ, la conlang pour un joueur. Elle vaut pour la traduction et pour le dictionnaire.

## Authentification

- Session : cookie `HttpOnly`, `SameSite=Lax`, contenant un token aléatoire dont la base ne garde que le hash SHA-256. Expiration glissante de 30 jours pour le MJ, 1 an pour un joueur, repoussée au plus une fois par jour pour ne pas écrire en base à chaque requête. Chaque requête lit sa session en base, sans cache, pour que la déconnexion et la régénération d'un lien prennent effet tout de suite. Les sessions expirées sont purgées au démarrage, puis une fois par jour.
- Le cookie est `Secure`, sauf quand `HUSHTONGUE_PUBLIC_URL` est en `http://` : Safari refuse un cookie `Secure` sur `http://localhost`.
- Login MJ : nom et mot de passe, 5 tentatives par minute et par IP. Derrière le reverse proxy, l'IP du client est la dernière entrée de `X-Forwarded-For`, celle que le proxy ajoute et que le client ne peut pas falsifier : le serveur ne doit pas être joignable sans le proxy. Le compte des tentatives est en mémoire : le serveur tourne en une seule instance.
- Lien de connexion : réutilisable jusqu'à sa régénération. Il ouvre la page du front `/login/{token}`, qui appelle `POST /api/login/link` ; le serveur crée la session et pose le cookie, puis le front retire le token de l'URL. Un `GET` qui créerait la session serait déclenché par les aperçus de liens des messageries.
- Le token du lien est stocké haché : le lien n'est affiché qu'une fois, à sa création ou à sa régénération. Régénérer le lien d'un joueur invalide l'ancien et ferme ses sessions. Supprimer un joueur supprime son dictionnaire, ses textes et ses sessions.
- Protection CSRF de toute requête qui modifie (méthode autre que `GET`, `HEAD` et `OPTIONS`) :
  - `SameSite=Lax` : le navigateur ne joint pas le cookie à une requête d'un autre site ;
  - `http.CrossOriginProtection` : refuse (`403`) une requête dont `Sec-Fetch-Site` n'est pas `same-origin`, ou, sans cet en-tête, dont l'`Origin` diffère du `Host` ;
  - `Content-Type: application/json` exigé (`415`), même sans corps : un formulaire d'un autre site ne peut pas l'envoyer sans preflight CORS.

## Vocabulaire

Un terme par notion, dans la spec, l'interface et le code ; un même nom ne désigne jamais deux choses.

| Notion | Terme | Code |
| --- | --- | --- |
| Entrée du dictionnaire, racine, préfixe ou suffixe | mot | `Word` |
| Mot réduit à son id et son texte, quand il est cité | mot cité | `WordRef` |
| Type d'un mot | type | `Kind` (`root`, `prefix`, `suffix`) |
| Langue d'un mot ou d'un texte | langue | `Language`, `lang` (`source`, `con`) |
| Forme d'un mot sans casse ni accents, sur laquelle se fait la recherche | forme normalisée | `normalized` |
| Lien entre un mot source et un mot de la conlang | traduction | `Translation` |
| Un mot et ses traductions | fiche | `WordSheet` |
| Morceau du texte saisi, mot ou symbole | jeton | `Token` |
| Racine dont la forme normalisée est celle d'un jeton | racine du jeton | `root_id` |
| Ce que le dictionnaire sait d'un jeton | statut | `Status` (`unknown`, `untranslated`, `translated`) |
| Racines proposées pour le mot en cours de frappe | suggestions | `Suggestions`, `suggest` |
| Mots trouvés par une recherche | résultats | `results` |
| Texte reconstruit avec les traductions choisies | texte traduit | `translatedText` |
| Ajout d'un mot au dictionnaire | ajouter | `add` (`AddWord`, `addWord`) |
| Lien magique qui connecte un joueur | lien de connexion | `LoginLink` |
| Découpage d'un mot source en préfixes connus, une racine et suffixes connus | décomposition | `decompose`, `decomposition` |
| Morceau d'une décomposition avec le mot de la conlang qui le traduit | partie | `TranslationPart`, `parts` |
| Manière de traduire un mot source, faite de parties, proposée par la génération | proposition | `Proposal` |
| Mot source déjà traduit par le mot de la conlang que formerait une proposition | homonyme | `Homonyms` |
| Texte saisi gardé pour y revenir, relu avec le dictionnaire du moment | texte mémorisé | `SavedText` (`texts` dans l'API), son contenu `content` |

« Traduction » ne désigne que le lien entre deux mots : l'action de traduire et son résultat ne prennent que le verbe (`translate`) ou l'adjectif (`translated`).

## Traduction

- Le texte saisi est découpé côté serveur en jetons, mots et symboles. Chaque signe de ponctuation ou symbole (`?`, `!`, `,`, `«`, `…`…) est un jeton à part : `viens?` donne `viens` et `?`. L'apostrophe, le trait d'union et l'underscore restent dans le mot entre deux lettres ou chiffres : `aujourd'hui`, `peut-être`, `mot_composé` sont un seul jeton.
- `Normalize` donne la forme normalisée : pliage de la casse (`cases.Fold`), retrait des accents et des formes de compatibilité (NFKD : `ﬁ` donne `fi`), variantes d'apostrophe et de trait d'union ramenées à `'` et `-`, que le découpage reconnaît aussi. Le découpage et `Normalize` n'existent que côté Go, pour ne pas diverger.
- Statut d'un jeton : `unknown` (aucune racine), `untranslated` (une racine sans traduction), `translated`. Il est lisible sans les couleurs : un style s'ajoute à la couleur. Un symbole inconnu est recopié tel quel et affiché en neutre.
- Un symbole s'ajoute au dictionnaire comme un mot (`?`, traduit par un mot de la conlang qui marque l'interrogation) et est cherché tel quel. « Mémoriser les nouveaux mots » ignore les symboles ; on en ajoute un depuis le dictionnaire ou avec le `+` de la page de traduction.
- Texte traduit : les espaces saisis sont gardés entre les jetons. Un symbole traduit par un mot est espacé comme un mot (`tu viens?` donne `kaso na`) ; un mot traduit par un symbole est collé au jeton précédent (`kaso na` donne `viens?`). Un jeton sans traduction est recopié.
- Suggestions : 5 racines, `…` quand il y en a d'autres, classées par similarité du début de mot (`pg_trgm`, `word_similarity`), puis la plus courte, puis l'ordre alphabétique.
- Note d'une traduction : au survol de chaque traduction, et sous le jeton pour la traduction choisie, pour qu'elle se lise aussi au doigt.
- Raccourcis clavier : navigation dans les suggestions, choix des traductions, `+` pour en ajouter une, Suppr pour la supprimer ; chaque action reste faisable à la souris et au doigt.

## Génération (MJ)

- Un mot source est décomposé en préfixes connus, une racine d'au moins 2 caractères et suffixes connus, le mot entier comme racine compris. Un préfixe ou un suffixe n'est pas décomposé.
- Chaque décomposition est combinée avec les traductions de chaque partie, une proposition par combinaison : traductions complètes existantes d'abord, puis par nombre de parties traduites, génération pure en dernier.
- Une partie sans traduction reçoit un mot généré, de façon déterministe depuis sa forme normalisée : syllabes ouvertes, consonnes douces, 2 ou 3 syllabes pour une racine, 1 (parfois 2) pour un affixe. Un mot déjà pris par un mot de la conlang du même type donne une variante.
- Appliquer une proposition crée les mots et les liens manquants. Avec plusieurs parties, le mot source est aussi lié à la concaténation des parties en conlang, enregistrée comme racine ; si cette racine traduit déjà d'autres mots source, la proposition les signale comme homonymes.

## Textes mémorisés et notes

- Depuis la page de traduction, « Mémoriser le texte » enregistre le texte saisi, sa langue et une note optionnelle, sans les traductions choisies. Rouvert, le texte est relu avec le dictionnaire du moment.
- La page « Textes » liste les textes (début du texte, note, langue, date), du dernier enregistré au plus ancien. Ouvrir un texte le charge dans la page de traduction (`/?text=<id>&lang=<langue>`) ; « Enregistrer » met à jour le texte ouvert, « Mémoriser comme nouveau » en crée un autre, qui devient le texte ouvert. Inverser la direction garde le texte ouvert. Supprimer un texte demande confirmation.
- Une traduction porte une note privée optionnelle, éditable depuis la fiche du mot.

## Import de la v1

Chaque utilisateur exporte son dictionnaire depuis la v1 (`v1.1.0`), puis l'importe une fois connecté depuis la page Dictionnaire. Le format est versionné, car c'est le contrat entre les deux versions :

```json
{
  "format": "hushtongue-export",
  "version": 1,
  "words": [{ "id": 1, "lang": "source", "text": "mer", "kind": "root" }],
  "translations": [{ "source": 1, "con": 2, "origin": "generated" }]
}
```

- Les `id` ne servent qu'à relier les traductions aux mots du fichier.
- L'import ajoute ce qui manque au dictionnaire de l'utilisateur, en une transaction : un mot correspond à un mot de même langue, forme normalisée et type, une traduction au même couple de mots. Réimporter le même fichier ne change rien, importer dans un dictionnaire non vide fusionne.

## Modèle de données (Postgres)

- `users` : `id`, `name` (unique), `role` (`gm`/`player`, un seul `gm`), `login_token_hash` (null pour le MJ), `created_at`.
- `sessions` : `token_hash` (clé), `user_id`, `expires_at`, `created_at`.
- `words` : `id`, `user_id`, `lang`, `text`, `normalized`, `kind`, `created_at`. Unique sur `(user_id, lang, normalized, kind)`, et sur `(user_id, id)` pour les clés étrangères composites.
- `translations` : `id`, `user_id`, `source_word_id`, `con_word_id` (couple unique), `origin` (`manual`/`generated`), `note` (nullable), `created_at`. Les clés étrangères composites `(user_id, source_word_id)` et `(user_id, con_word_id)` vers `words (user_id, id)` interdisent un lien entre les mots de deux utilisateurs.
- `texts` : `id`, `user_id`, `lang`, `content`, `note` (nullable), `created_at`, `updated_at`.
- Supprimer un utilisateur supprime ses données (`ON DELETE CASCADE`).
- Index : chaque requête a le sien, y compris celles par `user_id` seul et celles des cascades.
- `pg_trgm`, avec un index GIN trigramme sur `words.normalized`, pour le filtre du dictionnaire (`normalized LIKE '%…%'`) et les suggestions. L'extension est « trusted » : le propriétaire de la base la crée dans une migration, sans superutilisateur.
- Migrations goose (`pressly/goose`, API `Provider`) : fichiers SQL embarqués dans le binaire, appliqués au démarrage sous un verrou consultatif Postgres, pour que des démarrages simultanés n'en rejouent pas une. Migrations « up » seulement : une erreur se corrige par une nouvelle migration.

## Isolation entre utilisateurs

- L'utilisateur est un paramètre explicite de chaque appel au store et aux services, après le `context.Context` (`Word(ctx, userID, id)`, `composer.Propose(ctx, userID, wordID)`…). Le serveur le prend dans la session.
- Toute requête SQL filtre par `user_id`, y compris celles par id : un id d'un autre utilisateur est traité comme inexistant (`storage.ErrNotFound`, `404`).
- Tests requis : pour chaque méthode prenant un id, un utilisateur ne peut ni lire ni modifier un mot, une traduction ou un texte d'un autre.

## API

JSON sous `/api`, authentifiée par le cookie de session : `401` sans session, `403` pour une fonction MJ appelée par un joueur, `404` pour un id d'un autre utilisateur. Pas de cache côté serveur : chaque requête lit la base.

- Erreurs : `{"error": "<code stable>", "message": "<texte en français>"}`. Le front affiche le message et réagit au code. Un code par réaction du front, pas par type de donnée : `already_exists` (409) pour un nom de joueur pris comme pour un mot déjà là, `invalid_request` (400) pour toute requête refusée que le front se contente d'afficher. `details`, absent par défaut, porte les données dont le front a besoin : un mot qui en percute un autre de même langue, forme normalisée et type (ajout, renommage, changement de type) donne `"details": {"existing_id": <id>}`, pour proposer la fusion au renommage et un lien vers le mot existant sinon.
- Limites : timeouts de lecture, d'écriture et d'inactivité ; corps de requête limité à 10 Mo, la taille dont l'import a besoin.
- Santé, sans session : `GET /api/health/live` répond dès que le serveur tourne, sans regarder la base, qu'un redémarrage ne réparerait pas ; `GET /api/health/ready` répond `200` si la base répond à un ping en moins de 2 s, `503` sinon.
- Auth : `POST /api/login`, `POST /api/login/link` (`{"token"}`), `POST /api/logout`, `GET /api/me` (nom, rôle).
- Réglages : `GET /api/settings`, sans session pour la page de connexion : les libellés des langues.
- Joueurs (MJ) : `GET/POST /api/players`, `POST /api/players/{id}/login-link` (régénère le lien et le renvoie, une fois), `DELETE /api/players/{id}`.
- Mots : `GET /api/words?lang=&search=&page=` (ordre alphabétique de la forme normalisée, `search` optionnel sans casse ni accents, pages de 50 ; `{"words", "total", "pages"}`, le compte et la page envoyés ensemble avec `pgx.Batch`), `POST /api/words` (une racine), `GET /api/words/{id}` (la fiche, avec l'origine et la note des traductions), `DELETE /api/words/{id}`, `PUT /api/words/{id}/text` (renomme), `PUT /api/words/{id}/kind` (MJ), `POST /api/words/{id}/merge` (`{"into"}`). Chaque champ modifiable d'un mot a sa route `PUT`, car leurs règles diffèrent : le changement de type garde ainsi son contrôle de rôle sur la route. Une action qui fait plus que changer un champ, comme la fusion, est un `POST`.
- Traductions : `POST /api/words/{id}/translations`, avec `{"word_id"}` pour un mot existant ou `{"text"}` pour la racine de l'autre langue écrite ainsi, créée si elle manque ; `PUT /api/translations/{id}/note` (`{"note"}`, une note vide la retire) ; `DELETE /api/translations/{id}`. Chaque traduction dit si son mot est un symbole, à coller au jeton précédent.
- Génération (MJ) : `GET /api/words/{id}/translation-proposals` renvoie `{"proposals": [{"parts": [{"kind", "source": {"id", "text"}, "con": {"id", "text"}}], "homonyms": [...]}]}`, la meilleure d'abord, sans `id` pour un mot pas encore enregistré ; un mot de la conlang donne une `invalid_request`. `POST /api/words/{id}/translation-proposals/apply` reçoit `{"parts"}` tels que listés : la génération étant déterministe, le serveur recalcule les propositions et refuse des parties qui n'en sont plus une.
- Traduction : `QUERY /api/tokens` (`{"lang", "text"}`) renvoie les jetons, chacun avec l'espace qui le précède, son statut, sa racine (`root_id`) et ses traductions, lus en une requête (`normalized = ANY($1)`). `QUERY` (RFC 10008) est la méthode sûre avec un corps : le reverse proxy doit la laisser passer (Traefik 3.8 et plus). `GET /api/suggestions?lang=&search=` abaisse le seuil de `pg_trgm` à 0,3 : à 0,6, une seule lettre ne trouve rien.
- Textes : `GET/POST /api/texts`, `GET/PUT/DELETE /api/texts/{id}`. `POST` et `PUT` reçoivent `{"lang", "content", "note"}` ; `PUT` remplace le texte en entier, ses champs n'ayant pas de règles propres. Une langue inconnue ou un contenu vide donnent une `invalid_request`. Un texte est renvoyé comme `{"id", "lang", "content", "note", "created_at", "updated_at"}` ; `GET /api/texts` renvoie `{"texts"}`, du dernier enregistré au plus ancien.
- Import : `POST /api/import`, `{"file": "<fichier d'export en base64>"}`, en JSON comme toute requête qui modifie. Le fichier reste un document opaque, lu avec sa propre validation (`format`, `version`, mots et traductions), et l'enveloppe peut recevoir des options plus tard. La réponse compte ce que l'import a ajouté : `{"words_added", "translations_added"}`.

## Back

- Bibliothèque standard pour le HTTP (`net/http`, routage par motifs, `encoding/json/v2`), `pgx/v5` pour Postgres.
- `internal/config` lit les variables d'environnement et refuse de démarrer en listant chaque variable manquante ou invalide. Logs JSON sur la sortie standard ; arrêt propre sur SIGINT et SIGTERM.
- `internal/server` : une table des routes (`server.go`) avec le middleware de chaque route ; un sous-paquet par fonctionnalité (`auth`, `players`, `health`, `settings`, `words`, `translations`, `proposals`, `translate`, `texts`, `dictimport`, `import` étant réservé en Go) ; `httpapi` pour ce qu'ils partagent (JSON, format d'erreur, `PathID`, utilisateur de la requête) ; `middleware` pour les middlewares (404/405 en JSON et contrôle du `Content-Type`, protection cross-origin, `RequireSession`, `RequireGM`) ; `frontend` pour servir le front.
  - Les middlewares ont la forme `func(http.Handler) http.Handler`. `RequireSession` met l'utilisateur dans le contexte ; `httpapi.User` le lit et panique sans lui, une route sans `RequireSession` étant une erreur de câblage.
  - Chaque fonctionnalité a une struct `Handlers` créée par `New`, dont les méthodes sont les handlers. Ses dépendances sont des interfaces du paquet, réduites aux méthodes qu'il appelle (`players.Store`…) ; `server.New` leur passe le `*postgres.Store`, ce qui vérifie à la compilation qu'il les satisfait.
  - Handlers fins : lire la requête, appeler le store ou le service, écrire la réponse.
  - Les services renvoient des erreurs sentinelles. Un handler traite d'abord les erreurs propres à sa fonctionnalité, puis passe les autres à `httpapi.WriteServiceError` : `404` pour `storage.ErrNotFound`, `409 already_exists` pour une erreur qui enveloppe `storage.ErrConflict`, `500` sinon.
- `internal/services` : la logique métier (`composer` pour la génération, `generator`, `tokens` pour le découpage) et `storage`, le modèle et son implémentation Postgres.
- Tests en deux couches : chaque fonctionnalité sur de petits faux écrits à la main ; `internal/server` sur Postgres à travers la table des routes, pour le câblage (sessions, routes du MJ, CSRF, 404/405) et les parcours complets. Les tests Postgres lancent un conteneur jetable par paquet (testcontainers), chaque test dans son propre schéma ; `go test -short` les ignore, et sans `-short`, Docker absent les fait échouer plutôt que de les ignorer.

## Front

- React, TypeScript 7, Vite, Tailwind CSS 4, sans bibliothèque de composants. Interface en français.
- React Router en mode déclaratif, qui ne sert qu'à la navigation ; la table des routes est dans `src/routes.tsx`. Chaque page lit et écrit ses données avec deux hooks écrits à la main, dans `src/lib/` :
  - `useResource(load, key)` lit une donnée : `data` (absente jusqu'à la première lecture), `error`, `reload()`. La lecture est relancée quand `key` change, la précédente annulée, et l'ancienne donnée gardée pendant la relecture, pour qu'un filtre ne fasse pas clignoter la page.
  - `useAction(send)` envoie une écriture : `run(...)` dit si elle a réussi ; `pending`, `error` (l'erreur de l'API, avec ses `details`), `result`, `reset()`.
  - Après une écriture, la page appelle le `reload()` des données qu'elle a changées ; une écriture qui change de page navigue elle-même. Un `401` vide la session.
- Pas de bibliothèque de données ni de cache : un petit helper écrit à la main est préféré à une bibliothèque au comportement caché. Seul le debounce des recherches est confié à `use-debounce`.
- `SettingsProvider` et `SessionProvider` lisent une fois, à l'ouverture, les réglages et l'utilisateur connecté (`useSettings`, `useSession`). `RequireSession` et `RequireGM`, composants de route, renvoient à la connexion ou à l'accueil ; le serveur reste seul juge des droits.
- Ce qui dépend de l'URL (langue, recherche, page, texte ouvert) est lu avec `useParams` et `useSearchParams` ; le texte saisi reste dans la page. Les formulaires sont des `<form onSubmit>` natifs, pour qu'Entrée envoie. Une nouvelle page s'ouvre en haut ; une URL remplacée, comme un filtre, garde le défilement.
- Organisation de `web/src` :
  - `api/` : les appels à l'API et leurs types, un appel par fonction, avec `fetch` ;
  - `services/` : la logique métier partagée entre pages (`addOrFindWord`, qui ajoute une racine ou retrouve celle qui existe) ;
  - `pages/` : un dossier par page, avec la page, un fichier `.ts` pour sa logique testable et ses composants dans `components/`, un par fichier ;
  - `components/` : mise en page, providers, gardes de route, composants partagés.
- `undefined` pour un champ optionnel ou une donnée pas encore arrivée ; `null` pour un « rien » posé exprès (aucun jeton en cours d'ajout, pas de session).
- Outils : pnpm (version épinglée, dépendances exactes, `--frozen-lockfile` en CI), `tsc`, oxlint et oxfmt (version épinglée, encore en bêta ; ESLint et Prettier sont écartés, typescript-eslint ne prenant pas en charge TypeScript 7). Vitest pour la logique pure, et pour les hooks de données et les gardes de route avec `@testing-library/react` sur `happy-dom` ; pas de tests des pages entières ni de bout en bout.

## Dépôt, build et déploiement

```
hushtongue/
├── go.mod              # module Go unique, avec `ignore ./web/node_modules`
├── Dockerfile
├── compose.yaml        # service complet : Postgres et l'image buildée
├── compose.dev.yaml    # dev : Postgres seul
├── Makefile            # raccourcis de dev, de contrôle et de build
├── cmd/server/         # lit la config, ouvre Postgres, lance le serveur
├── internal/
│   ├── config/
│   ├── server/         # table des routes, un paquet par fonctionnalité
│   └── services/       # métier, storage et son implémentation Postgres
└── web/                # app React, et le paquet Go qui l'embarque
```

- Le paquet Go `web` expose le front buildé comme `fs.FS`. Seuls le Dockerfile et `make build` buildent avec `-tags embed` ; sans le tag, le binaire sert une page « front non buildé », et `go build`, `go test` et golangci-lint marchent sans Node.
- `ignore ./web/node_modules` dans `go.mod` : des paquets npm contiennent des fichiers `.go`, qui casseraient `go build ./...`.
- Le serveur sert les fichiers du front et `index.html` pour toute route hors `/api`. Les fichiers de `assets/`, nommés d'après le hash de leur contenu, sont mis en cache définitivement.
- En dev : `make db` lance Postgres seul, `make run` le serveur Go, `make web-dev` le serveur de dev de Vite, qui transmet `/api` au serveur Go. Les identifiants de dev viennent d'un `.env` ignoré par git, que `make` copie depuis `.env.example`. Les deux fichiers Compose ont des noms de projet distincts, pour ne pas partager la base.
- Un Makefile plutôt qu'un Taskfile : `make` est déjà installé partout. Il reste une couche fine sur les commandes du README et de la CI, compatible avec le GNU Make 3.81 de macOS.
- Dockerfile en trois étapes : build du front, build Go, image distroless avec le seul binaire. Le HTTPS est assuré par le reverse proxy. L'image n'ayant ni `curl` ni `wget`, la sous-commande `hushtongue healthcheck` appelle `/api/health/ready` pour son `HEALTHCHECK`.
- CI à chaque push : tests Go (Postgres compris) et golangci-lint ; typecheck, lint, format, tests et build du front.
- Release : à chaque tag `v2.*`, le workflow relance la CI, publie l'image sur `ghcr.io/wolf29f/hushtongue` (linux/amd64, étiquetée `2.0.0`, `2.0`, `2` et `latest` ; une préversion seulement par sa version) et crée la release GitHub. La v1 garde son workflow sur la branche `v1`.
- Variables d'environnement :

| Variable | Requise | Défaut |
| --- | --- | --- |
| `DATABASE_URL` | oui | |
| `HUSHTONGUE_GM_PASSWORD` | oui | |
| `HUSHTONGUE_GM_USERNAME` | non | `mj` |
| `HUSHTONGUE_PUBLIC_URL` | non | déduite de la requête (`Host`, `X-Forwarded-Proto`) |
| `HUSHTONGUE_ADDR` | non | `:8080` |
| `HUSHTONGUE_SOURCE_LANG_LABEL` | non | `Français` |
| `HUSHTONGUE_CON_LANG_LABEL` | non | `conLang` |

## Pistes pour plus tard

- Suggestions qui connaissent les préfixes et les suffixes, pour écrire plus simplement un texte avec des mots composés.
- Le MJ voit le dictionnaire d'un joueur, en lecture ou en se faisant passer pour lui.
- Interface en anglais, en plus du français.
- Amélioration de l'UX et de l'UI.
- Recherche dans les textes mémorisés, et titre optionnel d'un texte.
- Espace française avant `?`, `!`, `:` et `;` dans le texte traduit.
- Plusieurs instances du serveur : déplacer la limite de tentatives du login dans Postgres.
