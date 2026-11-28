import { useLoaderData } from "react-router";
import type { loginLinkLoader } from "./login.ts";

/** LoginLinkPage shows why a login link failed. */
export function LoginLinkPage() {
  const { error } = useLoaderData<typeof loginLinkLoader>();

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <title>Connexion · hushtongue</title>
      <h1 className="text-3xl font-semibold">hushtongue</h1>
      <p className="text-red-700">{error}</p>
      <p className="text-gray-600">Demandez un nouveau lien au MJ.</p>
    </main>
  );
}
