import { Link, useNavigate, useParams } from "react-router";
import {
  applyTranslationProposal,
  listTranslationProposals,
  type TranslationPart,
} from "../../api/proposals.ts";
import { getWord } from "../../api/words.ts";
import { ProposalList } from "../../components/ProposalList.tsx";
import { useAction } from "../../lib/useAction.ts";
import { useResource } from "../../lib/useResource.ts";
import { useMessages } from "../../locale.ts";
import { LoadingPage, PageError } from "../error/ErrorPage.tsx";

/** TranslationProposalsPage lists the ways to translate a source word, best first, to apply one. */
export function TranslationProposalsPage() {
  const { id } = useParams();
  // The page stays mounted between words: key resets its state and its data
  return <TranslationProposals key={id} id={Number(id)} />;
}

function TranslationProposals({ id }: { id: number }) {
  const page = useResource(
    (signal) =>
      Promise.all([getWord(id, signal), listTranslationProposals(id, signal)]).then(
        ([word, proposals]) => ({ word, proposals }),
      ),
    String(id),
  );
  const navigate = useNavigate();
  const messages = useMessages();
  const application = useAction(async (parts: TranslationPart[]) => {
    await applyTranslationProposal(id, parts);
    navigate(`/dictionary/${id}`);
  });

  // A proposal refused as stale is read again
  async function apply(parts: TranslationPart[]) {
    if (!(await application.run(parts))) {
      page.reload();
    }
  }

  if (!page.data) {
    return page.error ? <PageError message={page.error} /> : <LoadingPage />;
  }
  const { word, proposals } = page.data;
  return (
    <div className="flex flex-col gap-4">
      <title>{`${messages.proposals.generation} · ${word.text} · hushtongue`}</title>
      <div className="flex flex-col gap-1">
        <Link
          to={`/dictionary/${word.id}`}
          className="self-start rounded px-2 py-2 text-sm text-link hover:bg-surface-hover"
        >
          ← {word.text}
        </Link>
        <h1 className="text-2xl font-semibold">{messages.proposals.generateOf(word.text)}</h1>
      </div>
      {application.error && <p className="text-danger">{application.error.message}</p>}
      <ProposalList
        wordID={word.id}
        proposals={proposals}
        busy={application.pending}
        onApply={(parts) => void apply(parts)}
      />
    </div>
  );
}
