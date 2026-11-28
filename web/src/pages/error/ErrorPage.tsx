import { Navigate, useRouteError } from "react-router";
import { isUnauthenticated } from "../../api/auth.ts";

/** ErrorPage shows an error full screen. A missing session goes to the login page. */
export function ErrorPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center p-6">
      <PageError />
    </main>
  );
}

/** PageError shows an error under the menu. */
export function PageError() {
  const error = useRouteError();
  if (isUnauthenticated(error)) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex flex-col gap-4">
      <title>Erreur · hushtongue</title>
      <h1 className="text-2xl font-semibold">Erreur</h1>
      <p className="text-red-700">
        {error instanceof Error ? error.message : "Erreur inattendue."}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="self-start rounded border border-gray-300 px-3 py-2 hover:bg-gray-100"
      >
        Réessayer
      </button>
    </div>
  );
}

/** LoadingPage is shown during the first load. */
export function LoadingPage() {
  return <p className="p-6 text-gray-500">Chargement…</p>;
}
