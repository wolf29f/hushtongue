import { useRef, useState } from "react";

/** LinkBox shows a magic link, given only once. */
export function LinkBox({ name, link }: { name: string; link: string }) {
  const [copiedLink, setCopiedLink] = useState("");
  const field = useRef<HTMLInputElement>(null);

  // Clipboard refused: select the link instead
  function copy() {
    navigator.clipboard.writeText(link).then(
      () => setCopiedLink(link),
      () => field.current?.select(),
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-green-300 bg-green-50 p-3">
      <p>
        Lien de connexion de <strong>{name}</strong>, à lui transmettre. Il ne sera plus affiché
        ensuite : en cas de perte, régénérez-le.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          ref={field}
          readOnly
          value={link}
          aria-label="Lien de connexion"
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded border border-gray-300 bg-white px-3 py-2 font-mono"
        />
        {/* No clipboard outside HTTPS and localhost */}
        {navigator.clipboard && (
          <button
            type="button"
            onClick={copy}
            className="rounded border border-gray-300 bg-white px-3 py-2 hover:bg-gray-100"
          >
            {copiedLink === link ? "Copié" : "Copier"}
          </button>
        )}
      </div>
    </div>
  );
}
