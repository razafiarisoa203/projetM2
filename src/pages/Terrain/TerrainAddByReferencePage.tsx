import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Download,
  FileText,
  KeyRound,
  Map as MapIcon,
} from "lucide-react";
import { MOCK_TERRAINS, type Terrain } from "../../data/terrainMock";

const Field = ({
  label,
  value,
}: {
  label: string;
  value?: string | number | null;
}) => (
  <div>
    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{label}</p>
    <p className="text-sm font-medium text-gray-900 dark:text-white">
      {value ?? "—"}
    </p>
  </div>
);

const SectionCard = ({
  step,
  title,
  children,
}: {
  step: number;
  title: string;
  children: React.ReactNode;
}) => (
  <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
    <div className="flex items-center gap-3 mb-5">
      <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
        {step}
      </span>
      <h2 className="text-base font-semibold text-gray-900 dark:text-white">
        {title}
      </h2>
    </div>
    {children}
  </section>
);

const TerrainAddByReferencePage = () => {
  const navigate = useNavigate();
  const [reference, setReference] = useState("MATAC-TRN-8K4M2");
  const [fetched, setFetched] = useState(false);
  const [preview, setPreview] = useState<Terrain | null>(null);

  const handleFetch = () => {
    // Simulation : on préremplit avec le premier terrain mock
    setPreview(MOCK_TERRAINS[0]);
    setFetched(true);
  };

  const handleAdd = () => {
    // Pas d'API réelle : retour liste avec message simulé
    navigate("/terrain");
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <main className="pt-8 pb-10 px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Ajouter un terrain par référence
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Retrouvez les informations de votre terrain avant de les ajouter à MATAC.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="shrink-0 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100"
          >
            Retour à la liste
          </button>
        </div>

        {/* Steps */}
        <div className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-4 mb-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              n: 1,
              title: "Acheter la référence",
              desc: "Identifiez le terrain et procédez au paiement.",
            },
            {
              n: 2,
              title: "La recevoir en notification",
              desc: "Après confirmation du paiement.",
            },
            {
              n: 3,
              title: "Saisir la référence",
              desc: "Récupérez les informations et ajoutez le terrain.",
              active: true,
            },
          ].map((s) => (
            <div key={s.n} className="flex gap-3">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${
                  s.active
                    ? "bg-emerald-600 text-white"
                    : "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {s.n}
              </span>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {s.title}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Reference input */}
        <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              Votre référence de terrain
            </h2>
          </div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-2">
            Référence reçue dans Notifications <span className="text-red-500">*</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="flex-1 h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
              placeholder="MATAC-TRN-XXXXX"
            />
            <button
              type="button"
              onClick={handleFetch}
              className="h-11 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
            >
              Récupérer les informations
            </button>
            <button
              type="button"
              onClick={() => navigate("/terrain/ajouter-reference")}
              className="h-11 px-4 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-800 dark:text-gray-100"
            >
              Acheter une référence
            </button>
          </div>
          {fetched && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <Check className="w-4 h-4" />
                Référence valide · aperçu prérempli
              </span>
              <span className="text-xs text-emerald-600 dark:text-emerald-400">
                · État simulé
              </span>
            </div>
          )}
        </section>

        {preview && (
          <>
            <SectionCard step={1} title="Identification et localisation">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-4">
                <Field label="Identifiant du terrain" value={preview.id} />
                <Field label="Désignation du terrain" value={preview.designation} />
                <Field
                  label="Date d'enregistrement dans MATAC"
                  value={`${preview.registeredAt} · prévue à l'ajout`}
                />
                <Field label="Région" value={preview.region} />
                <Field label="District" value={preview.district} />
                <Field label="Commune" value={preview.commune} />
                <Field label="Fokontany" value={preview.fokontany} />
              </div>
              <Field label="Localisation / Adresse" value={preview.localisation} />
            </SectionCard>

            <SectionCard step={2} title="Caractéristiques géographiques">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <Field label="Type de terrain" value={preview.type} />
                <Field label="Nature du terrain" value={preview.nature} />
                <Field
                  label="Superficie"
                  value={`${preview.surface.toLocaleString("fr-FR")} m²`}
                />
                <Field label="Géométrie du terrain" value={preview.geometrie} />
              </div>
              <div className="relative mt-4 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/20 overflow-hidden h-56">
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-gray-900/80 text-xs text-emerald-700 dark:text-emerald-300 border border-emerald-200">
                  <MapIcon className="w-3.5 h-3.5" />
                  Polygone · 4 sommets
                </div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="w-28 h-20 border-2 border-emerald-500 bg-emerald-400/20 rounded-sm rotate-[-8deg] flex flex-col items-center justify-center">
                    <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                      {preview.fokontany}
                    </span>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      {preview.surface} m²
                    </span>
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard step={3} title="Situation foncière">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <Field label="Statut foncier" value={preview.statutFoncier} />
                <Field label="Usage actuel" value={preview.usageActuel} />
                <Field label="Référence du terrain" value={reference} />
              </div>
            </SectionCard>

            <SectionCard step={4} title="Documents justificatifs">
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                5 documents disponibles sur 8 types de pièces. Vérifiez les pièces
                conditionnelles non fournies selon la procédure.
              </p>
              <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-700">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/60 text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                      <th className="px-4 py-3 font-medium">Type de document</th>
                      <th className="px-4 py-3 font-medium">Obligation</th>
                      <th className="px-4 py-3 font-medium">Disponibilité</th>
                      <th className="px-4 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.documents.map((doc) => (
                      <tr
                        key={doc.type}
                        className="border-t border-gray-100 dark:border-gray-700"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span className="text-gray-900 dark:text-gray-100">
                              {doc.type}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                          {doc.obligation}
                        </td>
                        <td className="px-4 py-3">
                          {doc.status === "Disponible" ? (
                            <div>
                              <p className="text-emerald-600 font-medium">Disponible</p>
                              <p className="text-xs text-gray-500">
                                {doc.fileName}
                                {doc.fileSize ? ` · ${doc.fileSize}` : ""}
                              </p>
                            </div>
                          ) : (
                            <p className="text-amber-600 font-medium">Non fourni</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {doc.status === "Disponible" ? (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Consulter
                            </button>
                          ) : (
                            <span className="text-gray-300">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SectionCard>
          </>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xl">
            Les informations correspondent-elles à votre terrain ? Vous pourrez
            compléter les documents et modifier les informations dans MATAC.
          </p>
          <div className="flex gap-2 self-end">
            <button
              type="button"
              onClick={() => navigate("/terrain")}
              className="px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={handleAdd}
              disabled={!fetched}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
            >
              <Check className="w-4 h-4" />
              Ajouter dans MATAC
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TerrainAddByReferencePage;