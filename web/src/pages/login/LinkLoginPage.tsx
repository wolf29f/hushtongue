import { useLoaderData } from "react-router";
import type { linkLoginLoader } from "./login.ts";

/** LinkLoginPage shows why a magic link failed. */
export function LinkLoginPage() {
  const { error } = useLoaderData<typeof linkLoginLoader>();

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <title>Connexion · hushtongue</title>
      <h1 className="text-3xl font-semibold">hushtongue</h1>
      <p className="text-red-700">{error}</p>
      <p className="text-gray-600">Demandez un nouveau lien au MJ.</p>
    </main>
  );
}
