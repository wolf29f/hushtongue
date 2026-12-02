import { type ReactNode, useEffect, useState } from "react";
import { getMe, type Me } from "../api/auth.ts";
import { LoadingPage } from "../pages/error/ErrorPage.tsx";
import { SessionContext } from "../session.ts";

/** SessionProvider asks the logged in user once, at the opening of the app, for useSession. */
export function SessionProvider({ children }: { children: ReactNode }) {
  // undefined until the API answers
  const [me, setMe] = useState<Me | null>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMe().then(setMe, (err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-4 p-6">
        <p className="text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="self-start rounded border border-gray-300 px-3 py-2 hover:bg-gray-100"
        >
          Réessayer
        </button>
      </main>
    );
  }
  if (me === undefined) {
    return <LoadingPage />;
  }
  return <SessionContext value={{ me, setMe }}>{children}</SessionContext>;
}
