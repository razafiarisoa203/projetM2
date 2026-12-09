import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, KeyRound, Search } from "lucide-react";
import { toast } from "react-toastify";
import PolygonDrawMap, {
  type LatLngPoint,
} from "../../components/Terrain/PolygonDrawMap";
import {
  terrainService,
  type TerrainRecord,
} from "../../services/api/terrainService";
import { topoService, type TopoData } from "../../services/api/topoService";

const Field = ({
  label,
  value,
  onClick,
}: {
  label: string;
  value?: string | number | null;
  onClick?: () => void;
}) => (
  <div>
    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{label}</p>
    {onClick ? (
      <button
        type="button"
        onClick={onClick}
        className="text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
      >
        {value ?? "—"}
      </button>
    ) : (
      <p className="text-sm font-medium text-gray-900 dark:text-white">
        {value ?? "—"}
      </p>
    )}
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

const TerrainAddByReferencePage = () => {
  const navigate = useNavigate();
  const [reference, setReference] = useState("");
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<TerrainRecord | null>(null);
  const [topo, setTopo] = useState<TopoData | null>(null);
  const [parcelPolygon, setParcelPolygon] = useState<LatLngPoint[] | null>(null);
  const [parcelMessage, setParcelMessage] = useState("");
  const [error, setError] = useState("");

  const handleFetch = async () => {
    const value = reference.trim();
    if (!value) {
      const message = "Veuillez saisir un identifiant ou un numéro de parcelle.";
      setError(message);
      toast.error(message);
      return;
    }

    setLoading(true);
    setError("");
    setPreview(null);
    setTopo(null);
    setParcelPolygon(null);
    setParcelMessage("");
    try {
      let record: TerrainRecord | null = null;
      record = await terrainService.getTerrainById(value);

      if (!record) {
        const [terrains, topos] = await Promise.all([
          terrainService.getTerrains(),
          topoService.getTopos(),
        ]);
        const normalized = value.toLowerCase();
        const matchedTopo = topos.find(
          (item) => item.num_parcelle.toLowerCase() === normalized
        );
        record =
          terrains.find(
            (item) =>
              matchedTopo?.id_topo != null &&
              String(item.id_topo) === String(matchedTopo.id_topo)
          ) ??
          terrains.find(
            (item) =>
              item.fokontany_id === value ||
              item.commune_id === value ||
              item.district_id === value ||
              item.region_id === value
          ) ??
          null;
      }

      if (!record) {
        const message = "Aucun terrain trouvé pour cette référence.";
        setError(message);
        toast.error(message);
        return;
      }

      setPreview(record);
      try {
        setTopo(await topoService.getTopoById(record.id_topo));
      } catch {
        setTopo(null);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Impossible de récupérer les informations du terrain.";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const showParcelBoundary = () => {
    const geometry = topo?.geometry;
    if (!geometry || geometry.length < 3 || topo?.geometryApprox) {
      setParcelPolygon(null);
      setParcelMessage(
        "Aucune limite géographique disponible pour cette parcelle dans le service topographie."
      );
      return;
    }
    setParcelMessage("");
    setParcelPolygon(geometry);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <main className="pt-8 pb-10 px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Retrouver un terrain par référence
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Saisissez l&apos;identifiant ou le numéro de parcelle du terrain.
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

        <div className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-4 mb-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              n: 1,
              title: "Saisir la référence",
              desc: "Identifiant du terrain ou numéro de parcelle.",
            },
            {
              n: 2,
              title: "Récupérer les données",
              desc: "Interrogation des services fonciers et topographiques.",
            },
            {
              n: 3,
              title: "Consulter la fiche",
              desc: "Ouvrir le terrain trouvé dans la plateforme.",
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

        <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
          <div className="flex items-center gap-2 mb-4">
            <KeyRound className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
              Votre référence de terrain
            </h2>
          </div>
          <label className="block text-sm text-gray-600 dark:text-gray-300 mb-2">
            Identifiant du terrain ou numéro de parcelle
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="flex-1 h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
              placeholder="Ex. 1 ou PRC-453"
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleFetch();
              }}
            />
            <button
              type="button"
              onClick={() => void handleFetch()}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
            >
              <Search className="w-4 h-4" />
              {loading ? "Recherche…" : "Récupérer les informations"}
            </button>
          </div>
          {error && (
            <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
          )}
          {preview && (
            <div className="mt-3 inline-flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              Terrain trouvé
            </div>
          )}
        </section>

        {preview && (
          <>
            <SectionCard step={1} title="Identification et localisation">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 mb-4">
                <Field label="Identifiant du terrain" value={preview.id_terrain} />
                <Field label="Région" value={preview.region || preview.region_id} />
                <Field label="District" value={preview.district || preview.district_id} />
                <Field label="Commune" value={preview.commune || preview.commune_id} />
                <Field
                  label="Fokontany"
                  value={preview.fokontany || preview.fokontany_id}
                />
                <Field label="Statut du terrain" value={preview.status_terrain} />
              </div>
              <Field
                label="Identifiants administratifs"
                value={`${preview.region_id} · ${preview.district_id} · ${preview.commune_id} · ${preview.fokontany_id}`}
              />
            </SectionCard>

            <SectionCard step={2} title="Données topographiques">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <Field
                  label="Numéro de parcelle"
                  value={topo?.num_parcelle || "—"}
                  onClick={topo?.num_parcelle ? showParcelBoundary : undefined}
                />
                <Field label="Titre du topo" value={topo?.titre || "—"} />
                <Field label="Superficie" value={formatArea(topo?.superficie ?? null)} />
                <Field label="Identifiant topo" value={preview.id_topo} />
                <Field label="Identifiant domaine" value={preview.id_domaine} />
                <Field label="Latitude" value={topo?.latitude ?? "—"} />
                <Field label="Longitude" value={topo?.longitude ?? "—"} />
              </div>

              {topo?.geometry && topo.geometry.length >= 3 ? (
                <div className="mt-5">
                  <PolygonDrawMap
                    value={topo.geometry}
                    readOnly
                    readOnlyPolygon={parcelPolygon ?? undefined}
                    height="240px"
                    label={
                      parcelPolygon
                        ? `Limite parcelle ${topo.num_parcelle ?? ""}`.trim()
                        : topo.num_parcelle || `Topo n°${preview.id_topo}`
                    }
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
              {parcelMessage && (
                <p className="mt-2 text-xs text-red-600 dark:text-red-400">{parcelMessage}</p>
              )}
            </SectionCard>
          </>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-4">
          <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xl">
            Les informations affichées proviennent des services fonciers et topographiques.
          </p>
          <div className="flex gap-2 self-end">
            <button
              type="button"
              onClick={() => navigate("/terrain")}
              className="px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => preview && navigate(`/terrain/${preview.id_terrain}`)}
              disabled={!preview}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium"
            >
              <Check className="w-4 h-4" />
              Voir la fiche
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TerrainAddByReferencePage;
