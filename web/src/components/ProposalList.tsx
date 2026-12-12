import type { Proposal, TranslationPart } from "../api/proposals.ts";
import { useMessages } from "../locale.ts";

// A con part already in the dictionary, or generated, marked besides its color
const knownStyle = "text-success";
const generatedStyle = "text-danger italic";

/** ProposalList lists the ways to translate the source word wordID, best first, to apply one. */
export function ProposalList({
  wordID,
  proposals,
  busy,
  onApply,
}: {
  wordID: number;
  proposals: Proposal[];
  busy: boolean;
  onApply: (parts: TranslationPart[]) => void;
}) {
  const messages = useMessages();

  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap gap-x-4 text-sm text-muted">
        <span>{messages.proposals.legend}</span>
        <span className={knownStyle}>{messages.proposals.known}</span>
        <span className={generatedStyle}>{messages.common.generated}</span>
      </p>
      <ul className="divide-y divide-line border-y border-line">
        {proposals.map((proposal, index) => {
          const [first] = proposal.parts;
          // The word's current translation, proposed first
          const current =
            proposal.parts.length === 1 &&
            first?.source.id === wordID &&
            first.con.id !== undefined;
          return (
            // The proposals are listed in a stable order
            <li key={index} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
              <span className="min-w-32">
                {proposal.parts.map((part) => part.source.text).join(" + ")}
              </span>
              <span aria-hidden="true" className="text-fainter">
                →
              </span>
              <span className="flex-1">
                {proposal.parts.map((part, partIndex) => (
                  <span key={partIndex}>
                    {partIndex > 0 && " + "}
                    <span className={part.con.id ? knownStyle : generatedStyle}>
                      {part.con.text}
                    </span>
                  </span>
                ))}
                {proposal.homonyms.length > 0 && (
                  <span className="ml-3 text-sm text-warning">
                    {messages.proposals.homonymOf(proposal.homonyms)}
                  </span>
                )}
              </span>
              {current ? (
                <span className="text-sm text-faint">{messages.proposals.current}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => onApply(proposal.parts)}
                  disabled={busy}
                  className="rounded border border-edge px-3 py-2 text-sm hover:bg-surface-hover disabled:opacity-50"
                >
                  {messages.proposals.apply}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
