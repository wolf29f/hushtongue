import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <>
      <title>Page introuvable · hushtongue</title>
      <h1 className="text-2xl font-semibold">Page introuvable</h1>
      <Link to="/" className="mt-2 inline-block text-link underline">
        Retour à l'accueil
      </Link>
    </>
  );
}
