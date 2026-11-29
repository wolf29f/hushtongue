import { Link } from "react-router";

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
  const link = "rounded border border-gray-300 px-3 py-2 hover:bg-gray-100";
  const disabled = "rounded border border-gray-200 px-3 py-2 text-gray-400";

  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link to={href(page - 1)} className={link}>
          ← Précédente
        </Link>
      ) : (
        <span className={disabled}>← Précédente</span>
      )}
      <span className="text-sm text-gray-600">
        Page {page} sur {pages} · {total} {total > 1 ? "mots" : "mot"}
      </span>
      {page < pages ? (
        <Link to={href(page + 1)} className={link}>
          Suivante →
        </Link>
      ) : (
        <span className={disabled}>Suivante →</span>
      )}
    </nav>
  );
}
