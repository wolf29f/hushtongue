import { type ReactNode, useEffect, useState } from "react";
import { getMe, type Me } from "../api/auth.ts";
import { LoadingPage, PageError } from "../pages/error/ErrorPage.tsx";
import { SessionContext } from "../session.ts";

/** SessionProvider asks the logged in user once, at the opening of the app, for useSession. */
export function SessionProvider({ children }: { children: ReactNode }) {
  // undefined until the API answers
  const [me, setMe] = useState<Me | null>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    getMe().then(setMe, (err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center p-6">
        <PageError message={error} />
      </main>
    );
  }
  if (me === undefined) {
    return <LoadingPage />;
  }
  return <SessionContext value={{ me, setMe }}>{children}</SessionContext>;
}
