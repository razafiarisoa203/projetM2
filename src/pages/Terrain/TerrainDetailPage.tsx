import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import PolygonDrawMap, {
  type LatLngPoint,
} from "../../components/Terrain/PolygonDrawMap";
import {
  terrainService,
  type TerrainDocumentRecord,
  type TerrainRecord,
} from "../../services/api/terrainService";
import { topoService, type TopoData } from "../../services/api/topoService";

type TerrainDocumentPreview = {
  name: string;
  url: string;
  mimeType: string;
};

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

const FICTIONAL_TERRAIN_POLYGON = [
  { lat: -18.9789, lng: 47.532 },
  { lat: -18.97875, lng: 47.53305 },
  { lat: -18.97955, lng: 47.53275 },
  { lat: -18.9797, lng: 47.53185 },
];

const createFictionalPolygon = (
  center: { lat: number; lng: number },
  seed: number,
  superficie: number
) => {
  let state = (Math.abs(Math.trunc(seed)) % 2147483646) + 1;
  const random = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
  const baseRadius = Math.min(
    80,
    Math.max(15, Math.sqrt(Math.max(superficie, 1) / Math.PI))
  );
  const metersPerDegree = 111320;
  const longitudeScale =
    metersPerDegree * Math.max(Math.cos((center.lat * Math.PI) / 180), 0.01);

  return Array.from({ length: 4 }, (_, index) => {
    const angle = (index * Math.PI * 2) / 4 + (random() - 0.5) * 0.2;
    const radius = baseRadius * (0.75 + random() * 0.5);
    const northing = Math.cos(angle) * radius;
    const easting = Math.sin(angle) * radius;
    return {
      lat: center.lat + northing / metersPerDegree,
      lng: center.lng + easting / longitudeScale,
    };
  });
};

const TerrainDetailPage = () => {
  const { id_terrain } = useParams();
  const navigate = useNavigate();
  const [terrain, setTerrain] = useState<TerrainRecord | null>(null);
  const [topo, setTopo] = useState<TopoData | null>(null);
  const [topoError, setTopoError] = useState("");
  const [parcelPolygon, setParcelPolygon] = useState<LatLngPoint[] | null>(null);
  const [parcelMessage, setParcelMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingDocumentId, setDownloadingDocumentId] = useState<number | null>(null);
  const [previewingDocumentId, setPreviewingDocumentId] = useState<number | null>(null);
  const [previewDocument, setPreviewDocument] = useState<TerrainDocumentPreview | null>(null);

  useEffect(() => {
    const loadTerrain = async () => {
      if (!id_terrain) {
        setError("Identifiant de terrain invalide.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");
      setParcelPolygon(null);
      setParcelMessage("");
      try {
        const record = await terrainService.getTerrainById(id_terrain);
        if (!record) {
          setTerrain(null);
          setError("Terrain introuvable.");
          return;
        }
        setTerrain(record);
        setTopoError("");
        try {
          setTopo(await topoService.getTopoById(record.id_topo));
        } catch (topoLoadError) {
          setTopo(null);
          setTopoError(
            topoLoadError instanceof Error
              ? topoLoadError.message
              : "Impossible de charger les données topographiques."
          );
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

  useEffect(() => {
    if (!previewDocument) return;
    return () => URL.revokeObjectURL(previewDocument.url);
  }, [previewDocument]);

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
  const topoLatitude = topo?.latitude;
  const topoLongitude = topo?.longitude;
  const topoPoint =
    topoLatitude != null &&
    topoLongitude != null &&
    Number.isFinite(topoLatitude) &&
    Number.isFinite(topoLongitude) &&
    Math.abs(topoLatitude) <= 90 &&
    Math.abs(topoLongitude) <= 180
      ? { lat: topoLatitude, lng: topoLongitude }
      : undefined;
  const topoPolygon =
    topo?.geometry && topo.geometry.length >= 3 && !topo.geometryApprox
      ? topo.geometry
      : null;
  const displayedPolygon = topoPolygon
    ? topoPolygon
    : topoPoint && topo
      ? createFictionalPolygon(topoPoint, topo.id_topo, topo.superficie)
      : FICTIONAL_TERRAIN_POLYGON;
  const polygonDescription = topoPolygon
    ? "Périmètre transmis par le service topographie."
    : topoPoint
      ? "Périmètre fictif de démonstration généré autour des coordonnées du topo (4 points) ; il ne représente pas les limites réelles du terrain."
      : "Périmètre fictif de démonstration : les coordonnées du topo ne sont pas disponibles et ce tracé ne représente pas les limites réelles du terrain.";

  const showParcelBoundary = () => {
    if (!topoPolygon) {
      setParcelPolygon(null);
      setParcelMessage(
        "Aucune limite géographique disponible pour cette parcelle dans le service topographie."
      );
      return;
    }
    setParcelMessage("");
    setParcelPolygon(topoPolygon);
  };

  const downloadDocument = async (terrainDocument: TerrainDocumentRecord) => {
    setDownloadingDocumentId(terrainDocument.id_document);
    try {
      const blob = await terrainService.downloadTerrainDocument(
        terrain.id_terrain,
        terrainDocument.id_document
      );
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download =
        terrainDocument.original_name ||
        terrainDocument.object_name.split("/").pop() ||
        `document-${terrainDocument.id_document}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (downloadError) {
      console.error("[TerrainDetailPage] Erreur lors du téléchargement de la pièce:", downloadError);
      toast.error(
        downloadError instanceof Error
          ? `Téléchargement impossible : ${downloadError.message}`
          : "Impossible de télécharger cette pièce."
      );
    } finally {
      setDownloadingDocumentId(null);
    }
  };

  const viewDocument = async (terrainDocument: TerrainDocumentRecord) => {
    setPreviewingDocumentId(terrainDocument.id_document);
    try {
      const blob = await terrainService.previewTerrainDocument(
        terrain.id_terrain,
        terrainDocument.id_document
      );
      setPreviewDocument({
        name:
          terrainDocument.original_name ||
          terrainDocument.object_name.split("/").pop() ||
          `Document ${terrainDocument.id_document}`,
        url: URL.createObjectURL(blob),
        mimeType: (
          terrainDocument.mime_type || blob.type || "application/octet-stream"
        )
          .split(";")[0]
          .trim()
          .toLowerCase(),
      });
    } catch (previewError) {
      console.error("[TerrainDetailPage] Erreur lors de l'aperçu de la pièce:", previewError);
      toast.error(
        previewError instanceof Error
          ? `Aperçu impossible : ${previewError.message}`
          : "Impossible d'afficher cette pièce."
      );
    } finally {
      setPreviewingDocumentId(null);
    }
  };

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
            <Field label="Désignation" value={terrain.designation_terrain} />
            <Field label="Région" value={terrain.region || terrain.region_id} />
            <Field label="District" value={terrain.district || terrain.district_id} />
            <Field label="Commune" value={terrain.commune || terrain.commune_id} />
            <Field label="Fokontany" value={terrain.fokontany || terrain.fokontany_id} />
            <Field label="Statut du terrain" value={terrain.status_terrain} />
            <Field label="Adresse / localisation" value={terrain.localisation_adresse} />
            <Field label="Type de terrain" value={terrain.type_terrain} />
            <Field label="Nature du terrain" value={terrain.nature_terrain} />
            <Field label="Statut foncier" value={terrain.statut_foncier} />
            <Field label="Usage actuel" value={terrain.usage_actuel} />
          </div>
        </SectionCard>

        <SectionCard step={2} title="Données topographiques">
          {topoError && (
            <p className="mb-4 text-sm text-amber-700 dark:text-amber-300">
              Données du topo indisponibles : {topoError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <Field label="Numéro de titre" value={topo?.num_titre} />
            <Field
              label="Numéro de parcelle"
              value={topo?.num_parcelle || "—"}
              onClick={topo?.num_parcelle ? showParcelBoundary : undefined}
            />
            <Field label="Indice" value={topo?.indice} />
            <Field label="Superficie" value={formatArea(topo?.superficie ?? null)} />
            <Field label="Identifiant topo" value={terrain.id_topo} />
            <Field label="Section dite" value={topo?.section_dite} />
            <Field label="Caton" value={topo?.caton} />
            <Field label="Latitude" value={topo?.latitude ?? "—"} />
            <Field label="Longitude" value={topo?.longitude ?? "—"} />
            <Field label="Identifiant domaine" value={terrain.id_domaine} />
            <Field
              label="Identifiants administratifs"
              value={`${terrain.region_id} · ${terrain.district_id} · ${terrain.commune_id} · ${terrain.fokontany_id}`}
            />
          </div>

          <div className="mt-5">
            <PolygonDrawMap
              key={`terrain-${terrain.id_terrain}-topo-${terrain.id_topo}`}
              value={displayedPolygon}
              referencePoint={topoPoint}
              readOnly
              readOnlyPolygon={parcelPolygon ?? undefined}
              height="240px"
              label={
                parcelPolygon
                  ? `Limite parcelle ${topo?.num_parcelle ?? ""}`.trim()
                  : topo?.num_titre || topo?.num_parcelle || `Topo n°${terrain.id_topo}`
              }
            />
            {parcelMessage && (
              <p className="mt-2 text-xs text-red-600 dark:text-red-400">{parcelMessage}</p>
            )}
            <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
              {polygonDescription}
            </p>
          </div>
        </SectionCard>

        <SectionCard step={3} title="Pièces justificatives">
          {terrain.documents.length === 0 ? (
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Aucune pièce justificative associée à ce terrain.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100 dark:divide-gray-700">
              {terrain.documents.map((terrainDocument) => {
                const filename =
                  terrainDocument.original_name ||
                  terrainDocument.object_name.split("/").pop() ||
                  `Document ${terrainDocument.id_document}`;
                const isDownloading =
                  downloadingDocumentId === terrainDocument.id_document;
                const isPreviewing =
                  previewingDocumentId === terrainDocument.id_document;
                const isBusy =
                  downloadingDocumentId !== null || previewingDocumentId !== null;

                return (
                  <li
                    key={terrainDocument.id_document}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white break-all">
                        {filename}
                      </p>
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        {terrainDocument.type_document.replace(/_/g, " ")}
                        {terrainDocument.created_at &&
                          ` · ${new Date(terrainDocument.created_at).toLocaleDateString("fr-FR")}`}
                      </p>
                    </div>
                    <div className="flex gap-2 self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => void viewDocument(terrainDocument)}
                        disabled={isBusy}
                        className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50"
                      >
                        {isPreviewing ? "Ouverture…" : "Voir"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadDocument(terrainDocument)}
                        disabled={isBusy}
                        className="px-3 py-2 rounded-lg border border-emerald-600 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-900/30"
                      >
                        {isDownloading ? "Téléchargement…" : "Télécharger"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mt-2 text-xs text-gray-500 dark:text-gray-400">
          <p>Données MATAC · pièces jointes stockées dans le service upload.</p>
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="self-end px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100"
          >
            Retour à la liste
          </button>
        </div>
      </main>
      {previewDocument && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 md:p-6"
          role="presentation"
          onClick={() => setPreviewDocument(null)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Aperçu de ${previewDocument.name}`}
            className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-xl dark:bg-[#101A2E]"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex items-center justify-between gap-4 border-b border-gray-200 px-4 py-3 dark:border-gray-700">
              <h2 className="min-w-0 truncate text-sm font-semibold text-gray-900 dark:text-white">
                {previewDocument.name}
              </h2>
              <button
                type="button"
                onClick={() => setPreviewDocument(null)}
                className="shrink-0 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                Fermer
              </button>
            </header>
            <div className="flex min-h-0 flex-1 items-center justify-center bg-gray-100 dark:bg-[#0B1220]">
              {previewDocument.mimeType.startsWith("image/") ? (
                <img
                  src={previewDocument.url}
                  alt={previewDocument.name}
                  className="max-h-full max-w-full object-contain"
                />
              ) : previewDocument.mimeType === "application/pdf" ? (
                <iframe
                  title={`Aperçu de ${previewDocument.name}`}
                  src={previewDocument.url}
                  sandbox="allow-scripts"
                  className="h-full w-full border-0"
                />
              ) : (
                <p className="p-6 text-center text-sm text-gray-600 dark:text-gray-300">
                  L’aperçu intégré est disponible pour les PDF, PNG, JPEG,
                  GIF et WEBP.
                  Fermez cet aperçu puis utilisez « Télécharger » pour ouvrir
                  ce fichier.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default TerrainDetailPage;
