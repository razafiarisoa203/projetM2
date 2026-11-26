import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import PolygonDrawMap from "../../components/Terrain/PolygonDrawMap";
import { terrainService, type TerrainRecord } from "../../services/api/terrainService";
import { topoService, type TopoData } from "../../services/api/topoService";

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

const formatArea = (value: number | null) =>
  value && value > 0 ? `${value.toLocaleString("fr-FR")} m²` : "—";

const TerrainDetailPage = () => {
  const { id_terrain } = useParams();
  const navigate = useNavigate();
  const [terrain, setTerrain] = useState<TerrainRecord | null>(null);
  const [topo, setTopo] = useState<TopoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadTerrain = async () => {
      if (!id_terrain || !/^\d+$/.test(id_terrain)) {
        setError("Identifiant de terrain invalide.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      try {
        const record = await terrainService.getTerrainById(Number(id_terrain));
        if (!record) {
          setTerrain(null);
          setError("Terrain introuvable.");
          return;
        }
        setTerrain(record);
        try {
          setTopo(await topoService.getTopoById(record.id_topo));
        } catch {
          setTopo(null);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Impossible de charger le terrain.";
        setError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    void loadTerrain();
  }, [id_terrain]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
        <main className="pt-8 px-4 md:px-8 max-w-6xl mx-auto">
          <p className="text-gray-600 dark:text-gray-300">Chargement du terrain…</p>
        </main>
      </div>
    );
  }

  if (!terrain) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
        <main className="pt-8 px-4 md:px-8 max-w-6xl mx-auto">
          <p className="text-gray-600 dark:text-gray-300">{error}</p>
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

  const tags = [
    terrain.status_terrain,
    topo?.num_parcelle ? `Parcelle ${topo.num_parcelle}` : `Topo n°${terrain.id_topo}`,
    `Domaine n°${terrain.id_domaine}`,
  ].filter(Boolean);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <main className="pt-8 pb-10 px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Terrain n°{terrain.id_terrain}
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Données enregistrées dans MATAC
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {tags.map((tag) => (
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
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            Retour à la liste
          </button>
        </div>

        <SectionCard step={1} title="Identification et localisation">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            <Field label="Identifiant du terrain" value={terrain.id_terrain} />
            <Field label="Région" value={terrain.region || terrain.region_id} />
            <Field label="District" value={terrain.district || terrain.district_id} />
            <Field label="Commune" value={terrain.commune || terrain.commune_id} />
            <Field label="Fokontany" value={terrain.fokontany || terrain.fokontany_id} />
            <Field label="Statut du terrain" value={terrain.status_terrain} />
          </div>
        </SectionCard>

        <SectionCard step={2} title="Données topographiques">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <Field label="Numéro de parcelle" value={topo?.num_parcelle || "—"} />
            <Field label="Titre du topo" value={topo?.titre || "—"} />
            <Field label="Superficie" value={formatArea(topo?.superficie ?? null)} />
            <Field label="Identifiant topo" value={terrain.id_topo} />
            <Field label="Latitude" value={topo?.latitude ?? "—"} />
            <Field label="Longitude" value={topo?.longitude ?? "—"} />
            <Field label="Identifiant domaine" value={terrain.id_domaine} />
            <Field
              label="Identifiants administratifs"
              value={`${terrain.region_id} · ${terrain.district_id} · ${terrain.commune_id} · ${terrain.fokontany_id}`}
            />
          </div>

          {topo?.geometry && topo.geometry.length >= 3 ? (
            <div className="mt-5">
              <PolygonDrawMap
                value={topo.geometry}
                readOnly
                height="240px"
                label={topo.num_parcelle || `Topo n°${terrain.id_topo}`}
              />
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                {topo?.geometryApprox
                  ? "Périmètre approximatif calculé à partir du point topo et de la superficie."
                  : "Périmètre transmis par le service topographie."}
              </p>
            </div>
          ) : (
            <p className="mt-5 text-sm text-gray-500 dark:text-gray-400">
              Aucun périmètre de polygone n&apos;est disponible pour ce topo.
            </p>
          )}
        </SectionCard>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
          <p>Données MATAC · les pièces justificatives ne sont pas exposées par l&apos;API.</p>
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
