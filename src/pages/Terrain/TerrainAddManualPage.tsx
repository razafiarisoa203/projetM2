import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../../components/Sidebar";
import HeaderDashboard from "../../components/HeaderDashboard";
import { Check, FileText, Upload } from "lucide-react";
import { toast } from "react-toastify";
import PolygonDrawMap, {
  type LatLngPoint,
} from "../../components/Terrain/PolygonDrawMap";
import { arePointsInsideBoundary } from "../../utils/mapUtils";
import { regionService } from "../../services/api/regionService";
import { districtService } from "../../services/api/districtService";
import { communeService } from "../../services/api/communeService";
import { fokontanyService } from "../../services/api/fokontanyService";
import { terrainService, type NewTerrainPayload } from "../../services/api/terrainService";
import { topoService, toGeoJsonPolygon, type CreateTopoPayload } from "../../services/api/topoService";
import { uploadFile } from "../../services/api/uploadService";
import { authService } from "../../services/api/authService";
import { notificationService } from "../../services/api/notificationService";
import axiosConfig from "../../services/api/axios.config";
import { incrementStringId } from "../../utils/stringIds";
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
  code: string;
  obligation: string;
  file: File | null;
  object_name?: string;
  original_name?: string;
  mime_type?: string | null;
  size_bytes?: number | null;
  uploading?: boolean;
  error?: string;
};

type SelectOption = { id: string; name: string };

const DEFAULT_ID_DOMAINE = "1";

const ensureDomaine = async (idDomaine: string): Promise<void> => {
  try {
    await axiosConfig.get(`/servicedomaine/domaines/${encodeURIComponent(idDomaine)}`);
    return;
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status !== 404) throw error;
  }
  await axiosConfig.post("/servicedomaine/domaines", { id_domaine: idDomaine });
};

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

const TERRAIN_DOCUMENTS: Array<{ type: string; code: string; obligation: string }> = [
  { type: "Plan de situation du terrain", code: "plan_situation", obligation: "Obligatoire" },
  { type: "Plan de délimitation / plan parcellaire", code: "plan_parcellaire", obligation: "Obligatoire" },
  { type: "Titre foncier ou certificat foncier", code: "titre_foncier", obligation: "Selon le statut foncier" },
  { type: "Certificat de situation juridique", code: "certificat_situation_juridique", obligation: "Si terrain titré et requis" },
  { type: "Procès-verbal de bornage", code: "pv_bornage", obligation: "Si disponible ou requis" },
  { type: "Plan topographique", code: "plan_topographique", obligation: "Selon la procédure" },
  { type: "Photographies du terrain", code: "photographie", obligation: "Obligatoire pour le recensement terrain" },
  { type: "Autre pièce justificative", code: "autre", obligation: "Facultatif" },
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
    const apiError = err.response?.data?.error;
    if (apiError && typeof apiError === "object" && apiError.details?.length) {
      return apiError.details
        .map((detail) => `${detail.field ? `${detail.field}: ` : ""}${detail.issue ?? ""}`)
        .join(", ");
    }
    const apiMessage = err.response?.data?.message;
    if (Array.isArray(apiMessage)) return apiMessage.join(", ");
    if (typeof apiMessage === "string" && apiMessage.trim()) return apiMessage;
    if (typeof apiError === "string" && apiError.trim()) return apiError;
    if (apiError && typeof apiError === "object") {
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
    console.error("[terrainNotification] Aucune adresse e-mail disponible pour l'utilisateur connecté.");
    return;
  }
  try {
    await notificationService.sendNotif({ to, ...buildConfirmationEmail(details) });
  } catch (error) {
    console.error("[terrainNotification] Erreur lors de l'envoi de l'email de confirmation du terrain:", error);
  }
};

const TerrainAddManualPage = () => {
  const navigate = useNavigate();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth < 1024 : false);
  const userInfo = authService.getUserInfo() || {};
  const ownerName = [userInfo.prenom || userInfo.first_name || userInfo.citizen_name, userInfo.nom || userInfo.last_name || userInfo.citizen_lastname].filter(Boolean).join(" ") || userInfo.name || userInfo.nom_complet || userInfo.user_pseudo || userInfo.username || "Utilisateur";
  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);
  const toggleSidebar = () => { if (isMobile) setIsSidebarOpen((previous) => !previous); };

  // Terrain (service terrain)
  const [designation, setDesignation] = useState("");
  const [localisation, setLocalisation] = useState("");
  const [typeTerrain, setTypeTerrain] = useState<"Urbain" | "Rural">("Urbain");
  const [nature, setNature] = useState<"Terrain nu" | "Bâti">("Terrain nu");
  const [surface, setSurface] = useState("");
  const [statutFoncier, setStatutFoncier] = useState("Titré");
  const [usageActuel, setUsageActuel] = useState("Habitation");
  const [statusTerrain, setStatusTerrain] = useState("ACTIF");

  // Topo (service topographie) - saisi manuellement
  const [numTitre, setNumTitre] = useState("");
  const [numParcelle, setNumParcelle] = useState("");
  const [indice, setIndice] = useState("");
  const [sectionDite, setSectionDite] = useState("");
  const [caton, setCaton] = useState("");

  const [documents, setDocuments] = useState<DocFile[]>(
    TERRAIN_DOCUMENTS.map((d) => ({ type: d.type, code: d.code, obligation: d.obligation, file: null }))
  );
  const [polygonPoints, setPolygonPoints] = useState<LatLngPoint[]>([]);
  const [polygonArea, setPolygonArea] = useState(0);

  const [regions, setRegions] = useState<SelectOption[]>([]);
  const [districts, setDistricts] = useState<SelectOption[]>([]);
  const [communes, setCommunes] = useState<SelectOption[]>([]);
  const [fokontanys, setFokontanys] = useState<SelectOption[]>([]);
  const [regionId, setRegionId] = useState("");
  const [districtId, setDistrictId] = useState("");
  const [communeId, setCommuneId] = useState("");
  const [fokontanyId, setFokontanyId] = useState("");
  const [loadingRegions, setLoadingRegions] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [loadingFokontanys, setLoadingFokontanys] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [boundary, setBoundary] = useState<BoundaryFeature | null>(null);
  const [boundaryLoading, setBoundaryLoading] = useState(false);
  const [boundaryMissing, setBoundaryMissing] = useState(false);

  useEffect(() => {
    const loadRegions = async () => {
      setLoadingRegions(true);
      try {
        const data = await regionService.getRegions();
        setRegions(
          data
            .map((r) => ({ id: String((r as any).region_id ?? (r as any).id ?? ""), name: String((r as any).name ?? "") }))
            .filter((r) => r.id && r.name)
        );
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
    if (!regionId) { setDistricts([]); setDistrictId(""); return; }
    const loadDistricts = async () => {
      setLoadingDistricts(true);
      try {
        const data = await districtService.getDistrictsByRegion(regionId);
        setDistricts(
          data
            .map((d) => ({ id: String((d as any).district_id ?? (d as any).id ?? ""), name: String((d as any).name ?? "") }))
            .filter((d) => d.id && d.name)
        );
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
    if (!districtId) { setCommunes([]); setCommuneId(""); return; }
    const loadCommunes = async () => {
      setLoadingCommunes(true);
      try {
        const data = await communeService.getCommunesByDistrict(districtId);
        setCommunes(
          data
            .map((c) => ({ id: String((c as any).commune_id ?? (c as any).id ?? ""), name: String((c as any).name ?? "") }))
            .filter((c) => c.id && c.name)
        );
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
    if (!communeId) { setFokontanys([]); setFokontanyId(""); return; }
    const loadFokontanys = async () => {
      setLoadingFokontanys(true);
      try {
        const data = await fokontanyService.getFokontanyByCommune(communeId);
        setFokontanys(
          data
            .map((f) => ({
              // /form attend le formatted_id (ex: 704349881101), pas l'id numérique court.
              id: String((f as any).formatted_id ?? (f as any).id ?? (f as any).fokotany_id ?? ""),
              name: String((f as any).name ?? ""),
            }))
            .filter((f) => f.id && f.name)
        );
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

  const boundaryLevel = useMemo<BoundaryLevel | null>(() => {
    if (fokontanyId) return "fokontany";
    if (communeId) return "commune";
    if (districtId) return "district";
    if (regionId) return "region";
    return null;
  }, [districtId, communeId, fokontanyId, regionId]);

  const boundaryId = useMemo(
    () => fokontanyId || communeId || districtId || regionId || "",
    [communeId, districtId, fokontanyId, regionId]
  );

  const boundaryName = useMemo(() => {
    if (boundaryLevel === "fokontany") return fokontanys.find((f) => f.id === fokontanyId)?.name;
    if (boundaryLevel === "commune") return communes.find((c) => c.id === communeId)?.name;
    if (boundaryLevel === "district") return districts.find((d) => d.id === districtId)?.name;
    if (boundaryLevel === "region") return regions.find((r) => r.id === regionId)?.name;
    return undefined;
  }, [boundaryLevel, communes, communeId, districts, districtId, fokontanys, fokontanyId, regions, regionId]);

  useEffect(() => {
    if (!boundaryLevel || !boundaryId) {
      setBoundary(null);
      setBoundaryMissing(false);
      setBoundaryLoading(false);
      return;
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
    return () => { cancelled = true; };
  }, [boundaryLevel, boundaryId]);

  const onFileChange = async (index: number, file: File | null) => {
    if (!file) {
      setDocuments((prev) =>
        prev.map((d, i) =>
          i === index ? { ...d, file: null, object_name: undefined, error: undefined } : d
        )
      );
      return;
    }

    setDocuments((prev) =>
      prev.map((d, i) =>
        i === index
          ? {
              ...d,
              file,
              uploading: true,
              error: undefined,
              object_name: undefined,
              original_name: undefined,
              mime_type: undefined,
              size_bytes: undefined,
            }
          : d
      )
    );

    try {
      const result = await uploadFile(file);
      const objectName = result?.object_name ?? result?.filename;
      if (!objectName) {
        throw new Error("Réponse du service upload invalide (référence manquante).");
      }

      setDocuments((prev) =>
        prev.map((d, i) =>
          i === index
            ? {
                ...d,
                file,
                uploading: false,
                error: undefined,
                object_name: objectName,
                original_name: file.name,
                mime_type: file.type || null,
                size_bytes: file.size ?? null,
              }
            : d
        )
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Échec du téléversement du document.";
      setDocuments((prev) =>
        prev.map((d, i) =>
          i === index
            ? {
                ...d,
                file: null,
                uploading: false,
                error: message,
                object_name: undefined,
                original_name: undefined,
                mime_type: undefined,
                size_bytes: undefined,
              }
            : d
        )
      );
      toast.error(message);
    }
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
      const message = "Le terrain sélectionné est en dehors du territoire administratif choisi. Veuillez corriger le polygone.";
      setSubmitError(message);
      toast.error(message);
      return;
    }
    if (!statusTerrain.trim() || !numTitre.trim() || !numParcelle.trim()) {
      const message = "Veuillez renseigner le numéro de titre, le numéro de parcelle et le statut du terrain.";
      setSubmitError(message);
      toast.error(message);
      return;
    }

    if (documents.some((doc) => doc.uploading)) {
      const message = "Veuillez attendre la fin du téléversement des documents.";
      setSubmitError(message);
      toast.error(message);
      return;
    }

    const missingRequiredDocuments = documents.filter(
      (doc) => doc.obligation === "Obligatoire" && !doc.object_name
    );
    if (missingRequiredDocuments.length > 0) {
      const message = `Veuillez téléverser les pièces obligatoires : ${missingRequiredDocuments
        .map((doc) => doc.type)
        .join(", ")}.`;
      setSubmitError(message);
      toast.error(message);
      return;
    }

    // Superficie : valeur calculée depuis le polygone, sinon valeur saisie manuellement.
    const superficieValue = polygonArea > 0 ? polygonArea : Number(surface);
    if (!Number.isFinite(superficieValue) || superficieValue <= 0) {
      const message = "La superficie du terrain est invalide.";
      setSubmitError(message);
      toast.error(message);
      return;
    }

    // Longitude/latitude = premier point du polygone (GeoJSON utilise [lng, lat]).
    const firstPoint = polygonPoints[0];
    const longitude = firstPoint?.lng;
    const latitude = firstPoint?.lat;

    const payload: NewTerrainPayload = {
      region_id: regionId,
      district_id: districtId,
      commune_id: communeId,
      fokontany_id: fokontanyId,
      id_topo: "",
      id_domaine: DEFAULT_ID_DOMAINE,
      status_terrain: statusTerrain.trim(),
      designation_terrain: designation.trim() || undefined,
      localisation_adresse: localisation.trim() || undefined,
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
      usage_actuel: usageActuel.trim() || undefined,
      documents: documents
        .filter((doc) => doc.object_name)
        .map((doc) => ({
          type_document: doc.code,
          object_name: doc.object_name as string,
          original_name: doc.original_name || doc.file?.name,
          mime_type: doc.mime_type || undefined,
          size_bytes: doc.size_bytes ?? undefined,
        })),
    };

    setIsSubmitting(true);
    try {
      // 1) Domaine (service dédié) : garantir l'existence pour la FK métier.
      await ensureDomaine(DEFAULT_ID_DOMAINE);

      // 2) Topographie : création manuelle avec polygone JSONB tracé sur la carte.
      let idTopo = await topoService.getNextTopoId();
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const topoPayload: CreateTopoPayload = {
            id_topo: idTopo,
            num_titre: numTitre.trim(),
            num_parcelle: numParcelle.trim(),
            indice: indice.trim() || undefined,
            superficie: Math.round(superficieValue * 100) / 100,
            polygone: toGeoJsonPolygon(polygonPoints),
            section_dite: sectionDite.trim() || undefined,
            caton: caton.trim() || undefined,
            longitude,
            latitude,
          };
          await topoService.createTopo(topoPayload);
          break;
        } catch (error) {
          const status = (error as { response?: { status?: number } })?.response?.status;
          if (status !== 409 || attempt === 2) throw error;
          idTopo = incrementStringId(idTopo);
        }
      }

      // 3) Le backend génère id_terrain et injecte id_user depuis l’identité authentifiée.
      payload.id_topo = idTopo;
      const created = await terrainService.createTerrain(payload);
      const createdReference = getTerrainReference(created, null);
      if (createdReference == null) {
        throw new Error("Le service terrain n’a pas retourné l’identifiant du terrain créé.");
      }

      await notifyTerrainRegistration({
        reference: String(createdReference),
        region: regions.find((r) => r.id === regionId)?.name ?? "",
        district: districts.find((d) => d.id === districtId)?.name ?? "",
        commune: communes.find((c) => c.id === communeId)?.name ?? "",
        fokontany: fokontanys.find((f) => f.id === fokontanyId)?.name ?? "",
        surface: String(Math.round(superficieValue)),
        status_terrain: statusTerrain.trim(),
      });

      toast.success("Terrain enregistré avec succès.");
      navigate("/terrain");
      return;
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
      <HeaderDashboard toggleSidebar={toggleSidebar} isMobile={isMobile} />
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
      {isMobile && isSidebarOpen && <div onClick={toggleSidebar} className="fixed inset-0 bg-transparent z-30 lg:hidden" />}
      <main className={`pt-24 pb-10 transition-all duration-300 ${isMobile ? "px-4" : "pl-72 pr-8"}`}>
        <div className="max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">Ajouter un terrain</h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Renseignez le formulaire et associez les pièces justificatives à votre terrain.
            </p>
          </div>
          <button type="button" onClick={() => navigate("/terrain")} className="shrink-0 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium">
            Retour à la liste
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-5">
          <button type="button" className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">Remplir le formulaire</button>
          <button type="button" onClick={() => navigate("/terrain/ajouter-reference")} className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium">
            Ajouter par référence
          </button>
          <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">* Champs obligatoires</span>
        </div>

        <form onSubmit={handleSubmit}>
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">1</span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Identification et localisation</h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 ml-10">
              Les IDs territoire sont récupérés depuis les services de référence. Le polygone dessiné est enregistré dans le service topographie.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Nom du propriétaire</label>
                <input className={inputClass} value={ownerName} readOnly />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Désignation du terrain <span className="text-red-500">*</span></label>
                <input className={inputClass} value={designation} onChange={(e) => setDesignation(e.target.value)} required />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Région <span className="text-red-500">*</span></label>
                <select className={selectClass} value={regionId} onChange={(e) => { setRegionId(e.target.value); setDistrictId(""); setCommuneId(""); setFokontanyId(""); setDistricts([]); setCommunes([]); setFokontanys([]); }} disabled={loadingRegions || isSubmitting} required>
                  <option value="">{loadingRegions ? "Chargement..." : "Sélectionner une région"}</option>
                  {regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">District <span className="text-red-500">*</span></label>
                <select className={selectClass} value={districtId} onChange={(e) => { setDistrictId(e.target.value); setCommuneId(""); setFokontanyId(""); setCommunes([]); setFokontanys([]); }} disabled={!regionId || loadingDistricts || isSubmitting} required>
                  <option value="">{loadingDistricts ? "Chargement..." : "Sélectionner un district"}</option>
                  {districts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Commune <span className="text-red-500">*</span></label>
                <select className={selectClass} value={communeId} onChange={(e) => { setCommuneId(e.target.value); setFokontanyId(""); setFokontanys([]); }} disabled={!districtId || loadingCommunes || isSubmitting} required>
                  <option value="">{loadingCommunes ? "Chargement..." : "Sélectionner une commune"}</option>
                  {communes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Fokontany <span className="text-red-500">*</span></label>
                <select className={selectClass} value={fokontanyId} onChange={(e) => setFokontanyId(e.target.value)} disabled={!communeId || loadingFokontanys || isSubmitting} required>
                  <option value="">{loadingFokontanys ? "Chargement..." : "Sélectionner un fokontany"}</option>
                  {fokontanys.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">Localisation / Adresse <span className="text-red-500">*</span></label>
              <input className={inputClass} value={localisation} onChange={(e) => setLocalisation(e.target.value)} required />
              <p className="mt-1 text-xs text-gray-400">Adresse ou indication précise. Localisation illustrative, non certifiée.</p>
            </div>
          </section>

          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">2</span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Caractéristiques géographiques</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-5">
              <div>
                <p className="text-xs text-gray-500 mb-2">Type de terrain <span className="text-red-500">*</span></p>
                <div className="flex gap-2">
                  {(["Urbain", "Rural"] as const).map((t) => (
                    <button key={t} type="button" onClick={() => setTypeTerrain(t)} className={`flex-1 h-11 rounded-lg border text-sm font-medium transition-colors ${typeTerrain === t ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"}`}>
                      {typeTerrain === t && <Check className="w-4 h-4 inline mr-1" />}
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-2">Nature du terrain <span className="text-red-500">*</span></p>
                <div className="flex gap-2">
                  {(["Terrain nu", "Bâti"] as const).map((n) => (
                    <button key={n} type="button" onClick={() => setNature(n)} className={`flex-1 h-11 rounded-lg border text-sm font-medium transition-colors ${nature === n ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"}`}>
                      {nature === n && <Check className="w-4 h-4 inline mr-1" />}
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-2">Superficie en m² <span className="text-red-500">*</span></label>
                <div className="flex gap-2">
                  <input type="number" min={1} className={inputClass} value={surface} onChange={(e) => setSurface(e.target.value)} required />
                  <span className="h-11 px-3 flex items-center rounded-lg border border-gray-200 dark:border-gray-600 text-sm text-gray-500">m²</span>
                </div>
                <p className="mt-1 text-xs text-gray-400">Calculée automatiquement depuis le polygone tracé.</p>
              </div>
            </div>

            <div className="mb-3">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Géométrie du terrain <span className="text-red-500">*</span>
                <span className="block text-xs text-gray-500 mt-0.5">Dessinez le polygone sur la carte. Il sera enregistré dans le topo (GeoJSON JSONB).</span>
              </p>
            </div>

            <PolygonDrawMap
              label={polygonPoints.length >= 3 ? `${fokontanys.find((f) => f.id === fokontanyId)?.name || "Terrain"} · ${Math.round(polygonArea).toLocaleString("fr-FR")} m²` : "Tracez le polygone"}
              readOnlyPolygon={[]}
              onChange={(points, areaM2) => {
                setPolygonPoints(points);
                setPolygonArea(areaM2);
                if (areaM2 > 0) setSurface(String(Math.round(areaM2)));
              }}
              boundaryFeature={boundary}
              boundaryLabel={boundary ? `${BOUNDARY_LABELS[boundary.properties.level]} ${boundaryName ?? ""}`.trim() : undefined}
              boundaryMaxZoom={boundary ? BOUNDARY_MAX_ZOOM[boundary.properties.level] : 17}
              onOutsideBoundary={(message) => { setSubmitError(message); toast.error(message); }}
              height="360px"
            />
            {boundaryLoading && <p className="mt-2 text-xs text-amber-600 dark:text-amber-400">Recherche des limites géographiques…</p>}
            {boundaryMissing && !boundaryLoading && <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Aucune donnée géographique disponible pour ce territoire.</p>}
            {polygonPoints.length >= 3 && (
              <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                Polygone prêt · {polygonPoints.length} sommets · surface {Math.round(polygonArea).toLocaleString("fr-FR")} m²
                {polygonPoints[0] ? ` · 1er point (lon/lat): ${polygonPoints[0].lng.toFixed(6)}, ${polygonPoints[0].lat.toFixed(6)}` : ""}
              </p>
            )}
          </section>

          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">3</span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Situation foncière et topographie</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Statut foncier <span className="text-red-500">*</span></label>
                <select className={selectClass} value={statutFoncier} onChange={(e) => setStatutFoncier(e.target.value)}>
                  <option>Titré</option>
                  <option>Cadastré</option>
                  <option>Certifié</option>
                  <option>Non titré</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Usage actuel <span className="text-red-500">*</span></label>
                <select className={selectClass} value={usageActuel} onChange={(e) => setUsageActuel(e.target.value)}>
                  <option>Habitation</option>
                  <option>Agriculture</option>
                  <option>Commerce</option>
                  <option>Industrie</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Numéro de titre <span className="text-red-500">*</span></label>
                <input className={inputClass} value={numTitre} onChange={(e) => setNumTitre(e.target.value)} placeholder="Ex: T-2026-001" required disabled={isSubmitting} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Numéro de parcelle <span className="text-red-500">*</span></label>
                <input className={inputClass} value={numParcelle} onChange={(e) => setNumParcelle(e.target.value)} placeholder="Ex: P-123" required disabled={isSubmitting} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Indice</label>
                <input className={inputClass} value={indice} onChange={(e) => setIndice(e.target.value)} placeholder="Ex: A" disabled={isSubmitting} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Section dite</label>
                <input className={inputClass} value={sectionDite} onChange={(e) => setSectionDite(e.target.value)} placeholder="Ex: Section A" disabled={isSubmitting} />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">Canton</label>
                <input className={inputClass} value={caton} onChange={(e) => setCaton(e.target.value)} placeholder="Ex: Canton Nord" disabled={isSubmitting} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">Statut du terrain <span className="text-red-500">*</span></label>
                <select className={selectClass} value={statusTerrain} onChange={(e) => setStatusTerrain(e.target.value)} disabled={isSubmitting} required>
                  <option value="ACTIF">ACTIF</option>
                  <option value="INACTIF">INACTIF</option>
                </select>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 flex items-end pb-2">
                La longitude/latitude du topo sont prises depuis le premier point du polygone tracé.
              </div>
            </div>
          </section>

          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">4</span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">Documents justificatifs</h2>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 ml-10">Joignez les documents applicables. Les conditions ci-dessous sont à respecter selon votre situation.</p>

            <div className="mb-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/40 px-4 py-6 text-center">
              <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600 dark:text-gray-300">Glissez vos fichiers ou utilisez « Parcourir » pour chaque pièce</p>
              <p className="text-xs text-gray-400 mt-1">PDF, JPG, PNG ou ZIP pour les photographies · 10 Mo maximum par fichier</p>
              <p className="text-xs text-gray-400 mt-2">{filesCount} fichier{filesCount > 1 ? "s" : ""} ajouté{filesCount > 1 ? "s" : ""}</p>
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
                    <tr key={doc.type} className="border-t border-gray-100 dark:border-gray-700">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-gray-900 dark:text-gray-100">{doc.type}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{doc.obligation}</td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                        {doc.uploading ? (
                          <span className="text-emerald-600 dark:text-emerald-400">Téléversement…</span>
                        ) : doc.object_name ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {doc.original_name || doc.file?.name} · téléversé
                          </span>
                        ) : doc.error ? (
                          <span className="text-red-600 dark:text-red-400">{doc.error}</span>
                        ) : doc.file ? (
                          <span>{doc.file.name}</span>
                        ) : (
                          "Aucun fichier sélectionné"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <label className="inline-flex cursor-pointer px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">
                          Parcourir
                          <input type="file" className="hidden" disabled={doc.uploading || isSubmitting} accept=".pdf,.jpg,.jpeg,.png,.zip" onChange={(ev) => onFileChange(index, ev.target.files?.[0] ?? null)} />
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {submitError && <p className="mb-4 text-sm text-red-600 dark:text-red-400">{submitError}</p>}

          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => navigate("/terrain")} className="px-5 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium" disabled={isSubmitting}>
              Annuler
            </button>
            <button type="submit" disabled={isSubmitting} className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60">
              {isSubmitting ? "Enregistrement..." : "Enregistrer le terrain"}
            </button>
          </div>
        </form>
        </div>
      </main>
    </div>
  );
};

export default TerrainAddManualPage;
