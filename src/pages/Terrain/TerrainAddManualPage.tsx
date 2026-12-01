import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, FileText, Lock, Upload } from "lucide-react";
import { toast } from "react-toastify";
import PolygonDrawMap, {
  computePolygonAreaM2,
  type LatLngPoint,
} from "../../components/Terrain/PolygonDrawMap";
import { arePointsInsideBoundary } from "../../utils/mapUtils";
import { regionService } from "../../services/api/regionService";
import { districtService } from "../../services/api/districtService";
import { communeService } from "../../services/api/communeService";
import { fokontanyService } from "../../services/api/fokontanyService";
import { terrainService, type NewTerrainPayload } from "../../services/api/terrainService";
import { topoService, type TopoData } from "../../services/api/topoService";
import { authService } from "../../services/api/authService";
import { notificationService } from "../../services/api/notificationService";
import {
  fetchBoundaryGeometry,
  type BoundaryFeature,
  type BoundaryLevel,
} from "../../services/layer/boundaries";
import {
  buildConfirmationEmail,
  getTerrainReference,
} from "../../utils/terrainNotifications";

type DocFile = {
  type: string;
  obligation: string;
  file: File | null;
};

type SelectOption = { id: string; name: string };

const DEFAULT_ID_DOMAINE = "1";

const BOUNDARY_LABELS: Record<BoundaryLevel, string> = {
  region: "Région",
  district: "District",
  commune: "Commune",
  fokontany: "Fokontany",
};

const BOUNDARY_MAX_ZOOM: Record<BoundaryLevel, number> = {
  region: 10,
  district: 12,
  commune: 14,
  fokontany: 17,
};

const TERRAIN_DOCUMENTS: Array<{ type: string; obligation: string }> = [
  { type: "Plan de situation du terrain", obligation: "Obligatoire" },
  { type: "Plan de délimitation / plan parcellaire", obligation: "Obligatoire" },
  { type: "Titre foncier ou certificat foncier", obligation: "Selon le statut foncier" },
  { type: "Certificat de situation juridique", obligation: "Si terrain titré et requis" },
  { type: "Procès-verbal de bornage", obligation: "Si disponible ou requis" },
  { type: "Plan topographique", obligation: "Selon la procédure" },
  { type: "Photographies du terrain", obligation: "Obligatoire pour le recensement terrain" },
  { type: "Autre pièce justificative", obligation: "Facultatif" },
];

const getErrorMessage = (error: unknown) => {
  if (typeof error === "object" && error !== null) {
    const err = error as {
      response?: {
        data?: {
          message?: string | string[];
          error?: string | { code?: string; message?: string; details?: Array<{ field?: string; issue?: string }> };
        };
      };
      message?: string;
    };
    const apiMessage = err.response?.data?.message;
    if (Array.isArray(apiMessage)) return apiMessage.join(", ");
    if (typeof apiMessage === "string" && apiMessage.trim()) return apiMessage;
    if (typeof err.response?.data?.error === "string" && err.response.data.error.trim()) return err.response.data.error;
    if (typeof err.response?.data?.error === "object") {
      const apiError = err.response.data.error;
      if (apiError.details?.length) {
        return apiError.details.map((detail) => `${detail.field ? `${detail.field}: ` : ""}${detail.issue ?? ""}`).join(", ");
      }
      if (apiError.message?.trim()) return apiError.message;
    }
    if (typeof err.message === "string" && err.message.trim()) return err.message;
  }
  return "Une erreur est survenue lors de l'enregistrement du terrain.";
};

type TerrainNotificationDetails = {
  reference: string;
  region: string;
  district: string;
  commune: string;
  fokontany: string;
  surface: string;
  status_terrain: string;
};

const notifyTerrainRegistration = async (details: TerrainNotificationDetails) => {
  const userInfo = authService.getUserInfo();
  const to = userInfo?.user_email || userInfo?.email || userInfo?.mail;

  if (!to) {
    console.error(
      "[terrainNotification] Aucune adresse e-mail disponible pour l'utilisateur connecté."
    );
    return;
  }

  try {
    await notificationService.sendNotif({
      to,
      ...buildConfirmationEmail(details),
    });
  } catch (error) {
    console.error(
      "[terrainNotification] Erreur lors de l'envoi de l'email de confirmation du terrain:",
      error
    );
  }
};

const TerrainAddManualPage = () => {
  const navigate = useNavigate();
  const [registrationDate] = useState(() => new Date().toLocaleDateString("fr-FR"));

  const [designation, setDesignation] = useState("Parcelle Ankeniheny");
  const [localisation, setLocalisation] = useState(
    "À proximité de la voie locale d'Ankeniheny, à environ 100 m du carrefour de Tanjombato."
  );
  const [typeTerrain, setTypeTerrain] = useState<"Urbain" | "Rural">("Urbain");
  const [nature, setNature] = useState<"Terrain nu" | "Bâti">("Terrain nu");
  const [surface, setSurface] = useState("250");
  const [statutFoncier, setStatutFoncier] = useState("Titré");
  const [usageActuel, setUsageActuel] = useState("Habitation");
  const [documents, setDocuments] = useState<DocFile[]>(
    TERRAIN_DOCUMENTS.map((d) => ({ type: d.type, obligation: d.obligation, file: null }))
  );
  const [polygonPoints, setPolygonPoints] = useState<LatLngPoint[]>([]);
  const [polygonArea, setPolygonArea] = useState(0);
  const polygonPointsRef = useRef<LatLngPoint[]>([]);
  polygonPointsRef.current = polygonPoints;

  const [regions, setRegions] = useState<SelectOption[]>([]);
  const [districts, setDistricts] = useState<SelectOption[]>([]);
  const [communes, setCommunes] = useState<SelectOption[]>([]);
  const [fokontanys, setFokontanys] = useState<SelectOption[]>([]);
  const [regionId, setRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [communeId, setCommuneId] = useState("");
  const [fokontanyId, setFokontanyId] = useState("");
  const [idTopo, setIdTopo] = useState("");
  const [topos, setTopos] = useState<TopoData[]>([]);
  const [loadingTopos, setLoadingTopos] = useState(false);
  const [statusTerrain, setStatusTerrain] = useState("ACTIF");
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [loadingFokontanys, setLoadingFokontanys] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [loadingTopo, setLoadingTopo] = useState(false);
  const [topoSurface, setTopoSurface] = useState<number | null>(null);
  const [topoGeometryApprox, setTopoGeometryApprox] = useState(false);
  const [readOnlyPolygon, setReadOnlyPolygon] = useState<LatLngPoint[]>([]);
  const [boundary, setBoundary] = useState<BoundaryFeature | null>(null);
  const [boundaryLoading, setBoundaryLoading] = useState(false);
  const [boundaryMissing, setBoundaryMissing] = useState(false);
  const manualEditRef = useRef(false);

  useEffect(() => {
    const loadRegions = async () => {
      setLoadingRegions(true);
      try {
        const data = await regionService.getRegions();
        setRegions(data.map((r) => ({ id: String(r.region_id ?? r.id ?? ""), name: String(r.name ?? "") })).filter((r) => r.id && r.name));
      } catch (error) {
        const message = getErrorMessage(error);
        setSubmitError(message);
        toast.error(message);
      } finally {
        setLoadingRegions(false);
      }
    };
    void loadRegions();
  }, []);

  useEffect(() => {
    const loadTopos = async () => {
      setLoadingTopos(true);
      try {
        setTopos(await topoService.getTopos());
      } catch (error) {
        const message = getErrorMessage(error);
        setSubmitError(message);
        toast.error(message);
      } finally {
        setLoadingTopos(false);
      }
    };
    void loadTopos();
  }, []);

  useEffect(() => {
    if (!regionId) {
      setDistricts([]);
      setDistrictId("");
      return;
    }
    const loadDistricts = async () => {
      setLoadingDistricts(true);
      setSubmitError("");
      try {
        const data = await districtService.getDistrictsByRegion(regionId);
        setDistricts(data.map((d) => ({ id: String(d.district_id ?? d.id ?? ""), name: String(d.name ?? "") })).filter((d) => d.id && d.name));
      } catch (error) {
        const message = getErrorMessage(error);
        setSubmitError(message);
        toast.error(message);
      } finally {
        setLoadingDistricts(false);
      }
    };
    void loadDistricts();
  }, [regionId]);

  useEffect(() => {
    if (!districtId) {
      setCommunes([]);
      setCommuneId("");
      return;
    }
    const loadCommunes = async () => {
      setLoadingCommunes(true);
      setSubmitError("");
      try {
        const data = await communeService.getCommunesByDistrict(districtId);
        setCommunes(data.map((c) => ({ id: String(c.commune_id ?? c.id ?? ""), name: String(c.name ?? "") })).filter((c) => c.id && c.name));
      } catch (error) {
        const message = getErrorMessage(error);
        setSubmitError(message);
        toast.error(message);
      } finally {
        setLoadingCommunes(false);
      }
    };
    void loadCommunes();
  }, [districtId]);

  useEffect(() => {
    if (!communeId) {
      setFokontanys([]);
      setFokontanyId("");
      return;
    }
    const loadFokontanys = async () => {
      setLoadingFokontanys(true);
      setSubmitError("");
      try {
        const data = await fokontanyService.getFokontanyByCommune(communeId);
        setFokontanys(data.map((f) => ({ id: String(f.fokontany_id ?? f.id ?? ""), name: String(f.name ?? "") })).filter((f) => f.id && f.name));
      } catch (error) {
        const message = getErrorMessage(error);
        setSubmitError(message);
        toast.error(message);
      } finally {
        setLoadingFokontanys(false);
      }
    };
    void loadFokontanys();
  }, [communeId]);

  const activeBoundarySelection = useMemo(() => {
    if (fokontanyId) {
      const selected = fokontanys.find((f) => f.id === fokontanyId);
      return selected ? { level: "fokontany" as const, id: fokontanyId, name: selected.name } : null;
    }
    if (communeId) {
      const selected = communes.find((c) => c.id === communeId);
      return selected ? { level: "commune" as const, id: communeId, name: selected.name } : null;
    }
    if (districtId) {
      const selected = districts.find((d) => d.id === districtId);
      return selected ? { level: "district" as const, id: districtId, name: selected.name } : null;
    }
    if (regionId) {
      const selected = regions.find((r) => r.id === regionId);
      return selected ? { level: "region" as const, id: regionId, name: selected.name } : null;
    }
    return null;
  }, [
    regionId,
    districtId,
    communeId,
    fokontanyId,
    regions,
    districts,
    communes,
    fokontanys,
  ]);

  const boundaryLevel = activeBoundarySelection?.level;
  const boundaryId = activeBoundarySelection?.id;
  const boundaryName = activeBoundarySelection?.name;

  useEffect(() => {
    if (!boundaryLevel || !boundaryId) {
      setBoundary(null);
      setBoundaryLoading(false);
      setBoundaryMissing(false);
      return;
    }

    const currentPolygon = polygonPointsRef.current;
    if (currentPolygon.length >= 3) {
      setPolygonPoints([]);
      setPolygonArea(0);
      setSurface("");
      setTopoSurface(null);
      setReadOnlyPolygon([]);
      setTopoGeometryApprox(false);
    }

    let cancelled = false;
    setBoundaryLoading(true);
    setBoundaryMissing(false);

    fetchBoundaryGeometry(boundaryLevel, boundaryId)
      .then((feature) => {
        if (cancelled) return;
        setBoundary(feature);
        setBoundaryMissing(!feature);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("[terrainBoundary] Chargement des limites impossible:", error);
        setBoundary(null);
        setBoundaryMissing(true);
      })
      .finally(() => {
        if (!cancelled) setBoundaryLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [boundaryLevel, boundaryId]);

  useEffect(() => {
    manualEditRef.current = false;
    const rawId = idTopo.trim();
    if (!rawId) {
      setLoadingTopo(false);
      setTopoSurface(null);
      setTopoGeometryApprox(false);
      setReadOnlyPolygon([]);
      return;
    }

    const topoId = Number(rawId);
    if (!Number.isInteger(topoId) || topoId <= 0) {
      setLoadingTopo(false);
      return;
    }

    let cancelled = false;
    setLoadingTopo(true);
    const timer = window.setTimeout(async () => {
      try {
        const topo = await topoService.getTopoById(topoId);
        if (cancelled || manualEditRef.current) return;

        setTopoSurface(topo.superficie > 0 ? topo.superficie : null);
        if (topo.superficie > 0) setSurface(String(topo.superficie));

        if (topo.geometry && topo.geometry.length >= 3) {
          setTopoGeometryApprox(topo.geometryApprox);
          setReadOnlyPolygon(topo.geometry);
          setPolygonPoints(topo.geometry);
          setPolygonArea(computePolygonAreaM2(topo.geometry));
        } else if (readOnlyPolygon.length >= 3) {
          setTopoGeometryApprox(false);
          setReadOnlyPolygon([]);
          setPolygonPoints([]);
          setPolygonArea(0);
        }
      } catch (error) {
        if (!cancelled) {
          const message = getErrorMessage(error);
          toast.error(message);
          setTopoSurface(null);
          setTopoGeometryApprox(false);
          setReadOnlyPolygon([]);
          if (readOnlyPolygon.length >= 3) {
            setPolygonPoints([]);
            setPolygonArea(0);
          }
        }
      } finally {
        if (!cancelled) setLoadingTopo(false);
      }
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [idTopo]);

  const onFileChange = (index: number, file: File | null) => {
    setDocuments((prev) => prev.map((d, i) => (i === index ? { ...d, file } : d)));
  };

  const filesCount = documents.filter((d) => d.file).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");

    if (polygonPoints.length < 3) {
      const message = "Veuillez dessiner ou importer un polygone de terrain (au moins 3 sommets).";
      setSubmitError(message);
      toast.error(message);
      return;
    }
    if (!regionId || !districtId || !communeId || !fokontanyId) {
      const message = "Veuillez sélectionner la région, le district, la commune et le fokontany.";
      setSubmitError(message);
      toast.error(message);
      return;
    }
    if (boundary && !arePointsInsideBoundary(polygonPoints, boundary)) {
      const message =
        "Le terrain sélectionné est en dehors du territoire administratif choisi. Veuillez corriger le polygone.";
      setSubmitError(message);
      toast.error(message);
      return;
    }
    if (!idTopo.trim() || !statusTerrain.trim()) {
      const message = "Veuillez sélectionner un numéro de parcelle et un statut de terrain.";
      setSubmitError(message);
      toast.error(message);
      return;
    }

    const idTopoValue = Number(idTopo);
    if (!Number.isInteger(idTopoValue) || idTopoValue <= 0) {
      const message = "Le numéro de parcelle sélectionné est invalide.";
      setSubmitError(message);
      toast.error(message);
      return;
    }

    const payload: NewTerrainPayload = {
      region_id: regionId,
      district_id: districtId,
      commune_id: communeId,
      fokontany_id: fokontanyId,
      id_topo: idTopoValue,
      id_domaine: DEFAULT_ID_DOMAINE,
      status_terrain: statusTerrain.trim(),
      designation_terrain: designation.trim(),
      localisation_adresse: localisation.trim(),
      type_terrain: typeTerrain,
      nature_terrain: nature,
      statut_foncier:
        statutFoncier === "Cadastré"
          ? "cadastré"
          : statutFoncier === "Certifié"
            ? "certifié"
            : statutFoncier === "Non titré"
              ? "non titré"
              : "Titré",
      usage_actuel: usageActuel.trim(),
    };

    setIsSubmitting(true);
    try {
      let idTerrain = await terrainService.getNextTerrainId();
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const created = await terrainService.createTerrain({ ...payload, id_terrain: idTerrain });
          const reference = String(getTerrainReference(created, idTerrain));
          const surfaceValue = topoSurface ?? (polygonArea > 0 ? polygonArea : Number(surface));

          await notifyTerrainRegistration({
            reference,
            region: regions.find((r) => r.id === regionId)?.name ?? "",
            district: districts.find((d) => d.id === districtId)?.name ?? "",
            commune: communes.find((c) => c.id === communeId)?.name ?? "",
            fokontany: fokontanys.find((f) => f.id === fokontanyId)?.name ?? "",
            surface: Number.isFinite(surfaceValue) ? String(surfaceValue) : "",
            status_terrain: statusTerrain.trim(),
          });

          toast.success("Terrain enregistré avec succès.");
          navigate("/terrain");
          return;
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          if (status !== 409 || attempt === 2) throw error;
          const numericId = Number(idTerrain);
          idTerrain = Number.isFinite(numericId)
            ? String(numericId + 1)
            : `${idTerrain}-1`;
        }
      }
    } catch (error) {
      const message = getErrorMessage(error);
      setSubmitError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectClass =
    "h-11 w-full px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";
  const inputClass =
    "h-11 w-full px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <main className="pt-8 pb-10 px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Ajouter un terrain
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Renseignez le formulaire et associez les pièces justificatives à votre
              terrain.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="shrink-0 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
          >
            Retour à la liste
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-5">
          <button
            type="button"
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
          >
            Remplir le formulaire
          </button>
          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter-reference")}
            className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
          >
            Ajouter par référence
          </button>
          <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
            * Champs obligatoires
          </span>
        </div>

        <form onSubmit={handleSubmit}>
          {/* 1 Identification */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                1
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Identification et localisation
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 ml-10">
              La désignation permet d&apos;identifier le terrain dans votre liste.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Identifiant du terrain{" "}
                  <span className="text-gray-400">Automatique</span>
                </label>
                <div className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-sm text-gray-500 flex items-center justify-between">
                  Attribué à l&apos;enregistrement
                  <Lock className="w-4 h-4" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Désignation du terrain <span className="text-red-500">*</span>
                </label>
                <input
                  className={inputClass}
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Date d&apos;enregistrement dans MATAC{" "}
                  <span className="text-gray-400">Automatique</span>
                </label>
                <div className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-sm text-gray-500 flex items-center justify-between">
                  {registrationDate}
                  <Lock className="w-4 h-4" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Région <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={regionId}
                  onChange={(e) => {
                    setRegionId(e.target.value);
                    setDistrictId("");
                    setCommuneId("");
                    setFokontanyId("");
                    setDistricts([]);
                    setCommunes([]);
                    setFokontanys([]);
                  }}
                  disabled={loadingRegions || isSubmitting}
                  required
                >
                  <option value="">{loadingRegions ? "Chargement..." : "Sélectionner une région"}</option>
                  {regions.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  District <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={districtId}
                  onChange={(e) => {
                    setDistrictId(e.target.value);
                    setCommuneId("");
                    setFokontanyId("");
                    setCommunes([]);
                    setFokontanys([]);
                  }}
                  disabled={!regionId || loadingDistricts || isSubmitting}
                  required
                >
                  <option value="">{loadingDistricts ? "Chargement..." : "Sélectionner un district"}</option>
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Commune <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={communeId}
                  onChange={(e) => {
                    setCommuneId(e.target.value);
                    setFokontanyId("");
                    setFokontanys([]);
                  }}
                  disabled={!districtId || loadingCommunes || isSubmitting}
                  required
                >
                  <option value="">{loadingCommunes ? "Chargement..." : "Sélectionner une commune"}</option>
                  {communes.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Fokontany <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={fokontanyId}
                  onChange={(e) => setFokontanyId(e.target.value)}
                  disabled={!communeId || loadingFokontanys || isSubmitting}
                  required
                >
                  <option value="">{loadingFokontanys ? "Chargement..." : "Sélectionner un fokontany"}</option>
                  {fokontanys.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">
                Localisation / Adresse <span className="text-red-500">*</span>
              </label>
              <input
                className={inputClass}
                value={localisation}
                onChange={(e) => setLocalisation(e.target.value)}
                required
              />
              <p className="mt-1 text-xs text-gray-400">
                Adresse ou indication précise. Localisation illustrative, non certifiée.
              </p>
            </div>
          </section>

          {/* 2 Caractéristiques */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                2
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Caractéristiques géographiques
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-5">
              <div>
                <p className="text-xs text-gray-500 mb-2">
                  Type de terrain <span className="text-red-500">*</span>
                </p>
                <div className="flex gap-2">
                  {(["Urbain", "Rural"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeTerrain(t)}
                      className={`flex-1 h-11 rounded-lg border text-sm font-medium transition-colors ${
                        typeTerrain === t
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {typeTerrain === t && (
                        <Check className="w-4 h-4 inline mr-1" />
                      )}
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-2">
                  Nature du terrain <span className="text-red-500">*</span>
                </p>
                <div className="flex gap-2">
                  {(["Terrain nu", "Bâti"] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNature(n)}
                      className={`flex-1 h-11 rounded-lg border text-sm font-medium transition-colors ${
                        nature === n
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {nature === n && <Check className="w-4 h-4 inline mr-1" />}
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-2">
                  Superficie en m² <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    className={inputClass}
                    value={surface}
                    onChange={(e) => setSurface(e.target.value)}
                    required
                  />
                  <span className="h-11 px-3 flex items-center rounded-lg border border-gray-200 dark:border-gray-600 text-sm text-gray-500">
                    m²
                  </span>
                  {loadingTopo && (
                    <span className="self-center text-xs text-emerald-600 dark:text-emerald-400">
                      Chargement du topo…
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mb-3">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Géométrie du terrain <span className="text-red-500">*</span>
                <span className="block text-xs text-gray-500 mt-0.5">
                  Dessinez un polygone fermé représentant les limites, ou importez un
                  fichier GeoJSON / KML.
                </span>
              </p>
            </div>

            <PolygonDrawMap
              label={
                polygonPoints.length >= 3
                  ? `${fokontanys.find((f) => f.id === fokontanyId)?.name || "Terrain"} · ${Math.round(topoSurface ?? polygonArea).toLocaleString("fr-FR")} m²`
                  : topoSurface !== null
                    ? `Topo n°${idTopo} · ${topoSurface.toLocaleString("fr-FR")} m²`
                    : "Tracez le polygone"
              }
              readOnlyPolygon={readOnlyPolygon}
              onChange={(points, areaM2) => {
                manualEditRef.current = true;
                setTopoSurface(null);
                setTopoGeometryApprox(false);
                setReadOnlyPolygon([]);
                setPolygonPoints(points);
                setPolygonArea(areaM2);
                if (areaM2 > 0) {
                  setSurface(String(Math.round(areaM2)));
                }
              }}
              boundaryFeature={boundary}
              boundaryLabel={
                boundary
                  ? `${BOUNDARY_LABELS[boundary.properties.level]} ${boundaryName ?? ""}`.trim()
                  : undefined
              }
              boundaryMaxZoom={boundary ? BOUNDARY_MAX_ZOOM[boundary.properties.level] : 17}
              onOutsideBoundary={(message) => {
                setSubmitError(message);
                toast.error(message);
              }}
              height="360px"
            />
            {boundaryLoading && (
              <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">
                Recherche des limites géographiques…
              </p>
            )}
            {boundaryMissing && !boundaryLoading && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Aucune donnée géographique disponible pour ce territoire.
              </p>
            )}
            {readOnlyPolygon.length >= 3 && topoGeometryApprox && (
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Périmètre du topo tracé approximativement à partir de sa superficie et
                de ses coordonnées.
              </p>
            )}
            {polygonPoints.length >= 3 && (
              <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                Polygone enregistré · {polygonPoints.length} sommets · surface calculée{" "}
                {Math.round(polygonArea).toLocaleString("fr-FR")} m²
                {(() => {
                  const communeName = communes.find((c) => c.id === communeId)?.name;
                  const regionName = regions.find((r) => r.id === regionId)?.name;
                  return communeName ? ` · ${communeName}${regionName ? ` · ${regionName}` : ""}` : "";
                })()}
              </p>
            )}
          </section>

          {/* 3 Situation foncière */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                3
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Situation foncière
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Statut foncier <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={statutFoncier}
                  onChange={(e) => setStatutFoncier(e.target.value)}
                >
                  <option>Titré</option>
                  <option>Cadastré</option>
                  <option>Certifié</option>
                  <option>Non titré</option>
                </select>
                <p className="mt-1 text-xs text-gray-400">
                  Titré, cadastré, certifié ou non titré.
                </p>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Usage actuel <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={usageActuel}
                  onChange={(e) => setUsageActuel(e.target.value)}
                >
                  <option>Habitation</option>
                  <option>Agriculture</option>
                  <option>Commerce</option>
                  <option>Industrie</option>
                </select>
                <p className="mt-1 text-xs text-gray-400">
                  Habitation, agriculture, commerce, industrie, etc.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Numéro de parcelle <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={idTopo}
                  onChange={(e) => setIdTopo(e.target.value)}
                  disabled={loadingTopos || isSubmitting}
                  required
                >
                  <option value="">
                    {loadingTopos
                      ? "Chargement des topos…"
                        : "Sélectionner un numéro de titre"}
                  </option>
                  {topos.map((topo) => (
                    <option key={topo.id_topo} value={String(topo.id_topo)}>
                      {topo.num_titre || `Topo n°${topo.id_topo}`}
                      {topo.num_parcelle ? ` · Parcelle ${topo.num_parcelle}` : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-400">
                  Numéros de titre récupérés depuis le service topographie.
                </p>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  status_terrain <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={statusTerrain}
                  onChange={(e) => setStatusTerrain(e.target.value)}
                  disabled={isSubmitting}
                  required
                >
                  <option value="ACTIF">ACTIF</option>
                  <option value="INACTIF">INACTIF</option>
                </select>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              Les pièces conditionnelles dépendent du statut foncier et de la procédure.
              Leur présence ne constitue pas une validation juridique.
            </p>
          </section>

          {/* 4 Documents */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                4
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Documents justificatifs
              </h2>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 ml-10">
              Joignez les documents applicables. Les conditions ci-dessous sont à
              respecter selon votre situation.
            </p>

            <div className="mb-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/40 px-4 py-6 text-center">
              <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Glissez vos fichiers ou utilisez « Parcourir » pour chaque pièce
              </p>
              <p className="text-xs text-gray-400 mt-1">
                PDF, JPG, PNG ou ZIP pour les photographies · 10 Mo maximum par fichier
              </p>
              <p className="text-xs text-gray-400 mt-2">
                {filesCount} fichier{filesCount > 1 ? "s" : ""} ajouté
                {filesCount > 1 ? "s" : ""}
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-700">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/60 text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    <th className="px-4 py-3 font-medium">Type de document</th>
                    <th className="px-4 py-3 font-medium">Obligation</th>
                    <th className="px-4 py-3 font-medium">Fichier à joindre</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc, index) => (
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
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                        {doc.file ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {doc.file.name}
                          </span>
                        ) : (
                          "Aucun fichier sélectionné"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
                          <Upload className="w-3.5 h-3.5" />
                          Parcourir
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.jpg,.jpeg,.png,.zip"
                            onChange={(e) =>
                              onFileChange(index, e.target.files?.[0] ?? null)
                            }
                          />
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-gray-500 dark:text-gray-400">
              <p>Vérifiez les champs obligatoires et les pièces applicables avant l&apos;enregistrement.</p>
              {submitError && <p className="mt-1 text-red-600 dark:text-red-400">{submitError}</p>}
            </div>
            <div className="flex gap-2 self-end">
              <button
                type="button"
                onClick={() => navigate("/terrain")}
                className="px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
                disabled={isSubmitting}
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Check className="w-4 h-4" />
                {isSubmitting ? "Enregistrement..." : "Enregistrer le terrain"}
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
};

export default TerrainAddManualPage;