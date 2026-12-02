import {
  applyTranslationProposal,
  listTranslationProposals,
  type TranslationPart,
} from "../../../api/proposals.ts";
import type { Token } from "../../../api/translate.ts";
import type { Language } from "../../../api/words.ts";
import { addOrFindWord } from "../../../services/words.ts";
import { ProposalList } from "../../../components/ProposalList.tsx";
import { useAction } from "../../../lib/useAction.ts";
import { useResource } from "../../../lib/useResource.ts";

/** TranslationGenerator proposes generated translations of the token, storing its root first when unknown. */
export function TranslationGenerator({
  lang,
  token,
  onChanged,
  onClose,
}: {
  lang: Language;
  token: Token;
  /** onChanged reads the tokens again after a write. */
  onChanged: () => void;
  onClose: () => void;
}) {
  const rootAddition = useAction(
    async () => token.root_id ?? (await addOrFindWord(lang, token.text)).id,
  );
  const rootID = rootAddition.result;
  // Read once the root is known
  const proposals = useResource(
    (signal) => (rootID ? listTranslationProposals(rootID, signal) : Promise.resolve(undefined)),
    String(rootID),
  );
  const application = useAction(applyTranslationProposal);

  async function generate() {
    if ((await rootAddition.run()) && !token.root_id) {
      onChanged();
    }
  }

  // A proposal refused as stale is read again
  async function apply(id: number, parts: TranslationPart[]) {
    if (await application.run(id, parts)) {
      onChanged();
      onClose();
    } else {
      proposals.reload();
    }
  }

  if (rootID === undefined) {
    return (
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => void generate()}
          disabled={rootAddition.pending}
          className="self-start rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100 disabled:opacity-50"
        >
          Générer une traduction
        </button>
        {rootAddition.error && <p className="text-red-700">{rootAddition.error.message}</p>}
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-medium">Générer une traduction</h3>
      {proposals.error && <p className="text-red-700">{proposals.error}</p>}
      {application.error && <p className="text-red-700">{application.error.message}</p>}
      {proposals.data ? (
        <ProposalList
          wordID={rootID}
          proposals={proposals.data}
          busy={application.pending}
          onApply={(parts) => void apply(rootID, parts)}
        />
      ) : (
        !proposals.error && <p className="text-sm text-gray-600">Génération…</p>
      )}
    </section>
  );
}
