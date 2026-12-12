import type { SubmitEvent } from "react";
import { Navigate } from "react-router";
import { login } from "../../api/auth.ts";
import { LocalePicker } from "../../components/LocalePicker.tsx";
import { useAction } from "../../lib/useAction.ts";
import { useMessages } from "../../locale.ts";
import { useSession } from "../../session.ts";
import { useSettings } from "../../settings.ts";

/** LoginPage logs the GM in, then goes home. A logged in user goes home at once. */
export function LoginPage() {
  const settings = useSettings();
  const messages = useMessages();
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
      <title>{`${messages.login.title} · hushtongue`}</title>
      <div className="fixed top-3 right-3">
        <LocalePicker />
      </div>
      <div>
        <h1 className="text-3xl font-semibold">hushtongue</h1>
        <p className="text-muted">
          {settings.languages.source} ↔ {settings.languages.con}
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1">
          {messages.login.name}
          <input
            name="name"
            autoComplete="username"
            required
            className="rounded border border-edge px-3 py-2"
          />
        </label>
        <label className="flex flex-col gap-1">
          {messages.login.password}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="rounded border border-edge px-3 py-2"
          />
        </label>
        {loggingIn.error && <p className="text-danger">{loggingIn.error.message}</p>}
        <button
          type="submit"
          disabled={loggingIn.pending}
          className="rounded bg-primary px-3 py-2 font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50"
        >
          {messages.login.submit}
        </button>
      </form>
      <p className="text-sm text-muted">{messages.login.playersHint}</p>
    </main>
  );
}
