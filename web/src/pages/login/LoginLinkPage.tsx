import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { loginWithLink } from "../../api/auth.ts";
import { LocalePicker } from "../../components/LocalePicker.tsx";
import { useMessages } from "../../locale.ts";
import { useSession } from "../../session.ts";

/** LoginLinkPage logs the player in with the link, then goes home, or shows why it failed. */
export function LoginLinkPage() {
  const { token = "" } = useParams();
  const { setMe } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const messages = useMessages();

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
      <title>{`${messages.login.title} · hushtongue`}</title>
      <div className="fixed top-3 right-3">
        <LocalePicker />
      </div>
      <h1 className="text-3xl font-semibold">hushtongue</h1>
      {error ? (
        <>
          <p className="text-danger">{error}</p>
          <p className="text-muted">{messages.login.askNewLink}</p>
        </>
      ) : (
        <p className="text-faint">{messages.login.connecting}</p>
      )}
    </main>
  );
}
