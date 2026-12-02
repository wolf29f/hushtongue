/** PageError shows why a page couldn't be read. */
export function PageError({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-4">
      <title>Erreur · hushtongue</title>
      <h1 className="text-2xl font-semibold">Erreur</h1>
      <p className="text-red-700">{message}</p>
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

/** LoadingPage is shown while a page is read for the first time. */
export function LoadingPage() {
  return <p className="p-6 text-gray-500">Chargement…</p>;
}
