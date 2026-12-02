import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { loginWithLink } from "../../api/auth.ts";
import { useSession } from "../../session.ts";

/** LoginLinkPage logs the player in with the link, then goes home, or shows why it failed. */
export function LoginLinkPage() {
  const { token = "" } = useParams();
  const { setMe } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();

  // replace drops the token from the history
  useEffect(() => {
    loginWithLink(token).then(
      (me) => {
        setMe(me);
        navigate("/", { replace: true });
      },
      (err: Error) => setError(err.message),
    );
  }, [token, setMe, navigate]);

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 p-6">
      <title>Connexion · hushtongue</title>
      <h1 className="text-3xl font-semibold">hushtongue</h1>
      {error ? (
        <>
          <p className="text-red-700">{error}</p>
          <p className="text-gray-600">Demandez un nouveau lien au MJ.</p>
        </>
      ) : (
        <p className="text-gray-500">Connexion…</p>
      )}
    </main>
  );
}
