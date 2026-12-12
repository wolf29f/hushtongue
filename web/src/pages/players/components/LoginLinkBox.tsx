import { useRef, useState } from "react";
import { useMessages } from "../../../locale.ts";

/** LoginLinkBox shows a login link, given only once. */
export function LoginLinkBox({ name, loginLink }: { name: string; loginLink: string }) {
  const [copiedLoginLink, setCopiedLoginLink] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const messages = useMessages();

  // Clipboard refused: select the login link instead
  function copy() {
    navigator.clipboard.writeText(loginLink).then(
      () => setCopiedLoginLink(loginLink),
      () => field.current?.select(),
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded border border-success-edge bg-success-soft p-3">
      <p>{messages.players.loginLinkOf(<strong>{name}</strong>)}</p>
      <div className="flex flex-wrap gap-2">
        <input
          ref={field}
          readOnly
          value={loginLink}
          aria-label={messages.players.loginLink}
          onFocus={(e) => e.target.select()}
          className="min-w-0 flex-1 rounded border border-edge bg-surface px-3 py-2 font-mono"
        />
        {/* No clipboard outside HTTPS and localhost */}
        {navigator.clipboard && (
          <button
            type="button"
            onClick={copy}
            className="rounded border border-edge bg-surface px-3 py-2 hover:bg-surface-hover"
          >
            {copiedLoginLink === loginLink ? messages.common.copied : messages.common.copy}
          </button>
        )}
      </div>
    </div>
  );
}
