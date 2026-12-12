import { Link } from "react-router";
import { useMessages } from "../../locale.ts";

export function NotFoundPage() {
  const messages = useMessages();

  return (
    <>
      <title>{`${messages.notFound.title} · hushtongue`}</title>
      <h1 className="text-2xl font-semibold">{messages.notFound.title}</h1>
      <Link to="/" className="mt-2 inline-block text-link underline">
        {messages.notFound.home}
      </Link>
    </>
  );
}
