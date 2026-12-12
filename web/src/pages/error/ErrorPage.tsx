import { useMessages } from "../../locale.ts";

/** PageError shows why a page couldn't be read. */
export function PageError({ message }: { message: string }) {
  const messages = useMessages();

  return (
    <div className="flex flex-col gap-4">
      <title>{`${messages.errorPage.title} · hushtongue`}</title>
      <h1 className="text-2xl font-semibold">{messages.errorPage.title}</h1>
      <p className="text-danger">{message}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="self-start rounded border border-edge px-3 py-2 hover:bg-surface-hover"
      >
        {messages.errorPage.retry}
      </button>
    </div>
  );
}

/** LoadingPage is shown while a page is read for the first time. */
export function LoadingPage() {
  return <p className="p-6 text-faint">{useMessages().common.loading}</p>;
}
