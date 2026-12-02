import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import { listTranslationProposals, type Proposal } from "../../../api/proposals.ts";
import type { Token } from "../../../api/translate.ts";
import type { Language } from "../../../api/words.ts";
import { ProposalList } from "../../../components/ProposalList.tsx";
import type { applyProposalAction } from "../../translation-proposals/translationProposals.ts";
import type { addWordsAction } from "../translate.ts";

/** TranslationGenerator proposes generated translations of the token, storing its root first when unknown. */
export function TranslationGenerator({
  lang,
  token,
  onApplied,
}: {
  lang: Language;
  token: Token;
  onApplied: () => void;
}) {
  const rootAddition = useFetcher<typeof addWordsAction>();
  const application = useFetcher<typeof applyProposalAction>();
  const [generating, setGenerating] = useState(false);
  const [proposals, setProposals] = useState<{ proposals: Proposal[]; error?: string }>();
  const rootID = token.root_id;

  // Reads the proposals once the root is stored, the tokens being read again after its addition
  useEffect(() => {
    if (!generating || !rootID) {
      return;
    }
    const controller = new AbortController();
    listTranslationProposals(rootID, controller.signal).then(
      (proposals) => setProposals({ proposals }),
      (err: unknown) => {
        if (!controller.signal.aborted) {
          setProposals({ proposals: [], error: (err as Error).message });
        }
      },
    );
    return () => controller.abort();
  }, [generating, rootID]);

  useEffect(() => {
    if (application.state === "idle" && application.data && !application.data.error) {
      onApplied();
    }
  }, [application.state, application.data, onApplied]);

  function generate() {
    setGenerating(true);
    if (!rootID) {
      void rootAddition.submit(
        { lang, word: token.text },
        { method: "post", action: "/translate/words" },
      );
    }
  }

  if (!generating) {
    return (
      <button
        type="button"
        onClick={generate}
        className="self-start rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100"
      >
        Générer une traduction
      </button>
    );
  }
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">Générer une traduction</h3>
      {rootAddition.data?.error && <p className="text-red-700">{rootAddition.data.error}</p>}
      {proposals?.error && <p className="text-red-700">{proposals.error}</p>}
      {application.data?.error && <p className="text-red-700">{application.data.error}</p>}
      {rootID && proposals && !proposals.error ? (
        <ProposalList
          wordID={rootID}
          proposals={proposals.proposals}
          busy={application.state !== "idle"}
          onApply={(parts) =>
            void application.submit(
              { parts: JSON.stringify(parts) },
              { method: "post", action: `/dictionary/${rootID}/translation-proposals/apply` },
            )
          }
        />
      ) : (
        !rootAddition.data?.error && <p className="text-sm text-gray-600">Génération…</p>
      )}
    </section>
  );
}
