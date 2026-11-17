import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Download,
  FileText,
  Map as MapIcon,
} from "lucide-react";
import { getTerrainById, type Terrain } from "../../data/terrainMock";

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

const PolygonMapPlaceholder = ({
  label,
  surface,
  place,
}: {
  label: string;
  surface: number;
  place: string;
}) => (
  <div className="relative mt-4 rounded-xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/40 dark:bg-emerald-950/20 overflow-hidden h-56 md:h-64">
    <div className="absolute inset-0 grid grid-cols-6 grid-rows-3 gap-px opacity-40">
      {Array.from({ length: 18 }).map((_, i) => (
        <div key={i} className="bg-emerald-100/60 dark:bg-emerald-900/30" />
      ))}
    </div>
    <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/90 dark:bg-gray-900/80 text-xs text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
      <MapIcon className="w-3.5 h-3.5" />
      Polygone · 4 sommets
    </div>
    <div className="absolute top-3 right-3 text-xs font-medium text-gray-500 dark:text-gray-400">
      N ↑
    </div>
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="w-28 h-20 border-2 border-emerald-500 bg-emerald-400/20 dark:bg-emerald-500/20 rounded-sm rotate-[-8deg] flex flex-col items-center justify-center shadow-sm">
        <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {label}
        </span>
        <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
          {surface.toLocaleString("fr-FR")} m²
        </span>
      </div>
    </div>
    <div className="absolute bottom-3 left-3 text-xs text-gray-600 dark:text-gray-400 bg-white/80 dark:bg-gray-900/70 px-2 py-1 rounded">
      {place}
    </div>
    <div className="absolute bottom-3 right-3 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 bg-white/80 dark:bg-gray-900/70 px-2 py-1 rounded">
      <span>−</span>
      <span>100 %</span>
      <span>+</span>
    </div>
  </div>
);

const TerrainDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [terrain, setTerrain] = useState<Terrain | null>(null);

  useEffect(() => {
    if (id) setTerrain(getTerrainById(id) ?? null);
  }, [id]);

  if (!terrain) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
        <main className="pt-8 px-4 md:px-8 max-w-6xl mx-auto">
          <p className="text-gray-600 dark:text-gray-300">Terrain introuvable.</p>
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="mt-4 text-emerald-600 hover:underline"
          >
            Retour à la liste
          </button>
        </main>
      </div>
    );
  }

  const docsDisponibles = terrain.documents.filter((d) => d.status === "Disponible").length;
  const docsNonFournis = terrain.documents.filter((d) => d.status === "Non fourni").length;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <main className="pt-8 pb-10 px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              {terrain.designation}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              {terrain.id} · Enregistré dans MATAC le {terrain.registeredAt}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {[terrain.statutFoncier, terrain.type, terrain.nature].map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate("/terrain")}
              className="px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Retour à la liste
            </button>
            <button
              type="button"
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
            >
              Modifier
            </button>
          </div>
        </div>

        {terrain.reference && (
          <p className="text-right text-xs text-gray-500 dark:text-gray-400 mb-3">
            Référence : {terrain.reference}
          </p>
        )}

        <SectionCard step={1} title="Identification et localisation">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-4">
            <Field label="Identifiant du terrain" value={terrain.id} />
            <Field label="Désignation du terrain" value={terrain.designation} />
            <Field label="Date d'enregistrement dans MATAC" value={terrain.registeredAt} />
            <Field label="Région" value={terrain.region} />
            <Field label="District" value={terrain.district} />
            <Field label="Commune" value={terrain.commune} />
            <Field label="Fokontany" value={terrain.fokontany} />
          </div>
          <Field label="Localisation / Adresse" value={terrain.localisation} />
        </SectionCard>

        <SectionCard step={2} title="Caractéristiques géographiques">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <Field label="Type de terrain" value={terrain.type} />
            <Field label="Nature du terrain" value={terrain.nature} />
            <Field
              label="Superficie"
              value={`${terrain.surface.toLocaleString("fr-FR")} m²`}
            />
            <Field label="Géométrie du terrain" value={terrain.geometrie} />
          </div>
          <PolygonMapPlaceholder
            label={terrain.fokontany}
            surface={terrain.surface}
            place={`${terrain.commune} · ${terrain.region}`}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Limites illustratives · 4 sommets
            </span>
            <span>Schéma non géoréférencé · non certifié</span>
          </div>
        </SectionCard>

        <SectionCard step={3} title="Situation foncière">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <Field label="Statut foncier" value={terrain.statutFoncier} />
            <Field label="Usage actuel" value={terrain.usageActuel} />
            <Field label="Référence du terrain" value={terrain.reference || "—"} />
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Statut renseigné à titre d&apos;exemple. La présence de pièces ne vaut pas
            validation juridique du terrain.
          </p>
        </SectionCard>

        <SectionCard step={4} title="Documents justificatifs">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            {docsDisponibles} documents disponibles · {docsNonFournis} types de pièces non
            fournis. Les obligations conditionnelles dépendent du statut et de la
            procédure.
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
                {terrain.documents.map((doc) => (
                  <tr
                    key={doc.type}
                    className="border-t border-gray-100 dark:border-gray-700"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="text-gray-900 dark:text-gray-100">{doc.type}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                      {doc.obligation}
                    </td>
                    <td className="px-4 py-3">
                      {doc.status === "Disponible" ? (
                        <div>
                          <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Disponible
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {doc.fileName}
                            {doc.fileSize ? ` · ${doc.fileSize}` : ""}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="text-amber-600 dark:text-amber-400 font-medium">
                            Non fourni
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            Non fourni
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {doc.status === "Disponible" ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Consulter
                        </button>
                      ) : (
                        <span className="text-gray-300 dark:text-gray-600">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
          <div>
            <p>Enregistrement MATAC · {terrain.registeredAt}</p>
            <p>Fiche illustrative · aucune certification foncière</p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="self-end px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100"
          >
            Retour à la liste
          </button>
        </div>
      </main>
    </div>
  );
};

export default TerrainDetailPage;