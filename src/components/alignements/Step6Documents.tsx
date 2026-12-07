import { FileText } from "lucide-react";
import type { TerrainDocumentRecord } from "../../services/api/terrainService";

const Step6Documents = ({
  documents,
  isLoading,
}: {
  documents: TerrainDocumentRecord[];
  isLoading: boolean;
}) => {
  const documentCount = documents.length;

  return (
    <>
      <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-2">
        Documents du terrain
      </h3>
      <p className="mb-6 text-sm text-gray-500 dark:text-gray-400">
        Ces pièces sont déjà rattachées au terrain sélectionné. Aucun nouveau
        téléversement n’est nécessaire pour soumettre la demande.
      </p>

      {isLoading ? (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Chargement des documents du terrain…
        </p>
      ) : documents.length > 0 ? (
        <>
          <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
            {documentCount} {documentCount > 1 ? "pièces disponibles" : "pièce disponible"}
          </p>
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {documents.map((document) => (
              <li
                key={document.id_document}
                className="flex items-center gap-3 py-3"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-green-50 text-[#269745] dark:bg-green-900/30 dark:text-green-400">
                  <FileText className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block break-all text-sm font-medium text-gray-900 dark:text-white">
                    {document.original_name ||
                      document.object_name.split("/").pop() ||
                      `Document ${document.id_document}`}
                  </span>
                  <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                    {document.type_document.replace(/_/g, " ")}
                    {document.created_at &&
                      ` · ${new Date(document.created_at).toLocaleDateString("fr-FR")}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-center text-sm text-gray-500 dark:border-gray-600 dark:bg-gray-700/30 dark:text-gray-400">
          Aucun document n’est rattaché à ce terrain.
        </p>
      )}
    </>
  );
};

export default Step6Documents;
