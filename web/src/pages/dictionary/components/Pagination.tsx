import { Link } from "react-router";
import { useMessages } from "../../../locale.ts";

/** Pagination links to the previous and next pages, href giving the link to a page. */
export function Pagination({
  page,
  pages,
  total,
  href,
}: {
  page: number;
  pages: number;
  total: number;
  href: (page: number) => string;
}) {
  const link = "rounded border border-edge px-3 py-2 hover:bg-surface-hover";
  const disabled = "rounded border border-line px-3 py-2 text-fainter";
  const messages = useMessages();

  return (
    <nav aria-label={messages.dictionary.pages} className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link to={href(page - 1)} className={link}>
          {messages.dictionary.previous}
        </Link>
      ) : (
        <span className={disabled}>{messages.dictionary.previous}</span>
      )}
      <span className="text-sm text-muted">{messages.dictionary.pageOf(page, pages, total)}</span>
      {page < pages ? (
        <Link to={href(page + 1)} className={link}>
          {messages.dictionary.next}
        </Link>
      ) : (
        <span className={disabled}>{messages.dictionary.next}</span>
      )}
    </nav>
  );
}
