import { Link, useActionData, useLoaderData, useNavigation, useSubmit } from "react-router";
import { ProposalList } from "../../components/ProposalList.tsx";
import type {
  translationProposalsAction,
  translationProposalsLoader,
} from "./translationProposals.ts";

/** TranslationProposalsPage lists the ways to translate a source word, best first, to apply one. */
export function TranslationProposalsPage() {
  const { word, proposals } = useLoaderData<typeof translationProposalsLoader>();
  const applying = useActionData<typeof translationProposalsAction>();
  const navigation = useNavigation();
  const submit = useSubmit();

  return (
    <div className="flex flex-col gap-4">
      <title>{`Génération · ${word.text} · hushtongue`}</title>
      <div className="flex flex-col gap-1">
        <Link
          to={`/dictionary/${word.id}`}
          className="self-start rounded px-2 py-2 text-sm text-blue-700 hover:bg-gray-100"
        >
          ← {word.text}
        </Link>
        <h1 className="text-2xl font-semibold">Générer une traduction de « {word.text} »</h1>
      </div>
      {applying?.error && <p className="text-red-700">{applying.error}</p>}
      <ProposalList
        wordID={word.id}
        proposals={proposals}
        busy={navigation.state !== "idle"}
        onApply={(parts) => submit({ parts: JSON.stringify(parts) }, { method: "post" })}
      />
    </div>
  );
}
