import type { SubmitEvent } from "react";
import { Navigate } from "react-router";
import { login } from "../../api/auth.ts";
import { useAction } from "../../lib/useAction.ts";
import { useSession } from "../../session.ts";
import { useSettings } from "../../settings.ts";

/** LoginPage logs the GM in, then goes home. A logged in user goes home at once. */
export function LoginPage() {
  const settings = useSettings();
  const { me, setMe } = useSession();
  const loggingIn = useAction(async (name: string, password: string) =>
    setMe(await login(name, password)),
  );

  if (me) {
    return <Navigate to="/" replace />;
  }

  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    void loggingIn.run(String(form.get("name")), String(form.get("password")));
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <title>Connexion · hushtongue</title>
      <div>
        <h1 className="text-3xl font-semibold">hushtongue</h1>
        <p className="text-gray-600">
          {settings.languages.source} ↔ {settings.languages.con}
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          Nom
          <input
            name="name"
            autoComplete="username"
            required
            className="rounded border border-gray-300 px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1">
          Mot de passe
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="rounded border border-gray-300 px-3 py-2"
          />
        </label>
        {loggingIn.error && <p className="text-red-700">{loggingIn.error.message}</p>}
        <button
          type="submit"
          disabled={loggingIn.pending}
          className="rounded bg-blue-700 px-3 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50"
        >
          Se connecter
        </button>
      </form>
      <p className="text-sm text-gray-600">
        Joueurs : connectez-vous avec le lien envoyé par le MJ.
      </p>
    </main>
  );
}
