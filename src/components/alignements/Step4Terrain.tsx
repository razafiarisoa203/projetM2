import { useState, useCallback, useEffect } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, FileText, Info, Loader2 } from "lucide-react";
import { terrainService, type TerrainRecord } from "../../services/api/terrainService";
import { topoService, type TopoData } from "../../services/api/topoService";
import { useTranslation } from "react-i18next";

// ——— Éléments de présentation ———
const CARD =
  "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 sm:p-6";
const CONTROL =
  "w-full h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#269745]/30 focus:border-[#269745] transition-colors";
const NON_RENSEIGNE = "Non renseigné";

const CardHeader = ({ title, subtitle = "" }) => (
  <div className="mb-5 min-w-0">
    <h3 className="font-[Manrope] text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words">
      {title}
    </h3>
    {subtitle && (
      <p className="mt-1 text-[13px] font-normal text-slate-500 dark:text-gray-400">{subtitle}</p>
    )}
  </div>
);

const InfoItem = ({ label, value = null, mono = false }) => {
  const isEmpty = value === null || value === undefined || value === "";
  return (
    <div className="min-w-0">
      <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">{label}</dt>
      <dd
        className={`mt-1.5 text-[13px] break-words ${mono && !isEmpty ? "font-mono" : ""} ${
          isEmpty
            ? "font-normal text-slate-400 dark:text-gray-500"
            : "font-medium text-slate-900 dark:text-white"
        }`}
      >
        {isEmpty ? NON_RENSEIGNE : value}
      </dd>
    </div>
  );
};

const StatusBadge = ({ status }) => {
  const isActive = status.trim().toUpperCase() === "ACTIF";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        isActive
          ? "bg-green-50 dark:bg-green-900/30 text-green-800 dark:text-green-300"
          : "bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300"
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {status}
    </span>
  );
};

// Libellé d'un terrain, uniquement à partir des champs du Service Terrain.
const getTerrainId = (terrain: TerrainRecord | null | undefined) =>
  String(terrain?.id_terrain ?? "");

const getTerrainLabel = (terrain: TerrainRecord) =>
  [`Terrain ${getTerrainId(terrain)}`, terrain.fokontany, terrain.commune, terrain.district]
    .filter(Boolean)
    .join(" · ");

const mapStatutFoncierToTerrainStatus = (value: string | null | undefined) => {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "titré" || v === "titre") return "titre";
  if (v === "cadastré" || v === "cadastre") return "cadastre";
  if (
    v === "certifié" ||
    v === "certifie" ||
    v === "certificat foncier" ||
    v === "certificat-foncier"
  )
    return "certificat-foncier";
  // "non titré" / inconnu : on n'impose pas la vérification de titre.
  return "cadastre";
};

const formatStatutFoncier = (value: string | null | undefined) => {
  const v = (value ?? "").trim();
  if (!v) return "Non renseigné";
  const lower = v.toLowerCase();
  if (lower === "titre" || lower === "titré") return "Titré";
  if (lower === "cadastre" || lower === "cadastré") return "Cadastré";
  if (lower === "certifie" || lower === "certifié" || lower === "certificat-foncier")
    return "Certificat foncier";
  if (lower === "non titré" || lower === "non titre") return "Non titré";
  return v;
};

const Step4Terrain = ({
  statutTerrain,
  setStatutTerrain,
  formData,
  setFormData,
  handleInputChange,
  terrainVerified,
  setTerrainVerified,
  // Parcelle (Service Terrain) conservée par le parent : elle alimente
  // automatiquement la région et la commune de l'étape « Choix d'implantation ».
  selectedTerrainId,
  setSelectedTerrainId,
  selectedTerrain,
  setSelectedTerrain,
  onTerrainDetailLoadingChange = () => {},
}) => {
  const [verificationMessage, setVerificationMessage] = useState("");
  const [terrainVisible, setTerrainVisible] = useState(false);
  const { t } = useTranslation();

  // ——— Terrains actifs du Service Terrain ———
  const [terrains, setTerrains] = useState<TerrainRecord[]>([]);
  const [terrainsLoading, setTerrainsLoading] = useState(true);
  const [terrainsError, setTerrainsError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [topo, setTopo] = useState<TopoData | null>(null);
  const [topoLoading, setTopoLoading] = useState(false);
  const [topoError, setTopoError] = useState("");

  useEffect(() => {
    let cancelled = false;
    terrainService
      .getTerrains()
      .then((data) => {
        if (!cancelled) {
          setTerrains(
            data.filter(
              (terrain) => terrain.status_terrain.trim().toUpperCase() === "ACTIF"
            )
          );
        }
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Erreur lors du chargement des terrains :", error);
        setTerrainsError(
          error instanceof Error
            ? error.message
            : "Impossible de charger la liste des terrains actifs."
        );
      })
      .finally(() => {
        if (!cancelled) setTerrainsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setDetailError("");
    if (!selectedTerrainId) {
      setSelectedTerrain(null);
      setDetailLoading(false);
      onTerrainDetailLoadingChange(false);
      return;
    }
    // Fiche déjà chargée (retour sur l'étape) : pas de nouvel appel
    if (selectedTerrain && getTerrainId(selectedTerrain) === String(selectedTerrainId)) {
      setDetailLoading(false);
      onTerrainDetailLoadingChange(false);
      return;
    }
    // En attendant la fiche détaillée (ou si elle échoue), on s'appuie sur
    // l'entrée de la liste, qui porte déjà région, commune, district et fokontany.
    const fromList =
      terrains.find((t) => getTerrainId(t) === String(selectedTerrainId)) || null;
    setSelectedTerrain(fromList);
    if (fromList?.statut_foncier) {
      setStatutTerrain(mapStatutFoncierToTerrainStatus(fromList.statut_foncier));
    }
    let cancelled = false;
    setDetailLoading(true);
    onTerrainDetailLoadingChange(true);
    terrainService
      .getTerrainById(String(selectedTerrainId))
      .then((terrain) => {
        if (!cancelled && terrain) {
          setSelectedTerrain(terrain);
          if (terrain.statut_foncier) {
            setStatutTerrain(mapStatutFoncierToTerrainStatus(terrain.statut_foncier));
          }
        }
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Erreur lors du chargement de la fiche terrain :", error);
        setDetailError(
          fromList
            ? "La fiche détaillée est indisponible : seules les informations de la liste sont affichées."
            : "Impossible de charger la fiche de ce terrain."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setDetailLoading(false);
          onTerrainDetailLoadingChange(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTerrainId]);

  useEffect(() => {
    if (!selectedTerrainId || !selectedTerrain?.id_topo) {
      setTopo(null);
      setTopoError(
        selectedTerrainId ? "Aucun identifiant topographique n'est associé à ce terrain." : ""
      );
      setTopoLoading(false);
      return;
    }

    let cancelled = false;
    setTopo(null);
    setTopoError("");
    setTopoLoading(true);
    topoService
      .getTopoById(selectedTerrain.id_topo)
      .then((data) => {
        if (!cancelled) setTopo(data);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Erreur lors du chargement du topo du terrain :", error);
        setTopoError(
          error instanceof Error
            ? error.message
            : "Impossible de charger le topo associé au terrain."
        );
      })
      .finally(() => {
        if (!cancelled) setTopoLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedTerrainId, selectedTerrain?.id_topo]);

  // Le terrain actif doit être sélectionné avant toute validation juridique.
  useEffect(() => {
    if (!selectedTerrainId || !selectedTerrain) {
      setTerrainVisible(false);
      setTerrainVerified(false);
      setVerificationMessage("Sélectionnez d'abord un terrain actif.");
    } else if (statutTerrain === "titre") {
      setTerrainVisible(false);
      setTerrainVerified(false);
      setVerificationMessage(
        topoLoading
          ? "Chargement du titre associé au terrain..."
          : topoError
            ? topoError
            : topo?.num_titre
              ? "Titre topo trouvé. Validez-le pour continuer."
              : "Aucun numéro de titre n'est disponible pour ce terrain."
      );
    } else {
      setTerrainVisible(true);
      setTerrainVerified(true);
      setVerificationMessage("");
    }
  }, [
    statutTerrain,
    selectedTerrainId,
    selectedTerrain,
    topo,
    topoLoading,
    topoError,
    setTerrainVerified,
  ]);

  // Valide le titre retourné pour l'id_topo du terrain actif sélectionné.
  const handleVerifyTerrain = useCallback(async () => {
    try {
      if (statutTerrain !== "titre") {
        setVerificationMessage("La vérification du titre ne s'applique qu'au statut « titre ».");
        return;
      }

      if (!selectedTerrainId || !selectedTerrain) {
        setVerificationMessage("Sélectionnez d'abord un terrain actif.");
        setTerrainVisible(false);
        setTerrainVerified(false);
        return;
      }

      if (selectedTerrain.status_terrain.trim().toUpperCase() !== "ACTIF") {
        setVerificationMessage("Seuls les terrains actifs peuvent être sélectionnés.");
        setTerrainVisible(false);
        setTerrainVerified(false);
        return;
      }

      if (topoLoading || !topo) {
        setVerificationMessage(
          topoError || "Le topo associé à ce terrain n'est pas encore disponible."
        );
        setTerrainVisible(false);
        setTerrainVerified(false);
        return;
      }

      if (!topo.num_titre.trim() || topo.id_topo !== selectedTerrain.id_topo) {
        setVerificationMessage("Aucun numéro de titre correspondant au terrain sélectionné.");
        setTerrainVisible(false);
        setTerrainVerified(false);
        return;
      }

      setFormData((prev) => ({
        ...prev,
        id_terrain: getTerrainId(selectedTerrain),
        num_titre: topo.num_titre,
        indice: topo.indice || "",
        nom_proprietaire: prev.nom_proprietaire || "",
        adresse: selectedTerrain.localisation_adresse || prev.adresse || "",
        superficie: String(topo.superficie || ""),
        num_parcelle: topo.num_parcelle || "",
        section_dite: topo.section_dite || "",
        canton: topo.caton || "",
        fokotany: selectedTerrain.fokontany || "",
        longitude: topo.longitude == null ? "" : String(topo.longitude),
        latitude: topo.latitude == null ? "" : String(topo.latitude),
        statut_terrain: "titre",
      }));

      setVerificationMessage(`Terrain actif et titre ${topo.num_titre} validés.`);
      setTerrainVisible(true);
      setTerrainVerified(true);
    } catch (error) {
      console.error("Erreur lors de la vérification du titre topo :", error);
      setVerificationMessage("Erreur lors de la vérification du titre topo.");
      setTerrainVisible(false);
      setTerrainVerified(false);
    }
  }, [
    statutTerrain,
    selectedTerrainId,
    selectedTerrain,
    topo,
    topoLoading,
    topoError,
    setFormData,
    setTerrainVerified,
  ]);

  const handleTerrainChange = (terrainId: string) => {
    onTerrainDetailLoadingChange(Boolean(terrainId));
    setSelectedTerrainId(terrainId);
    setSelectedTerrain(null);
    setFormData((prev) => ({
      ...prev,
      id_terrain: terrainId,
      num_titre: "",
      indice: "",
      nom_proprietaire: "",
      adresse: "",
      superficie: "",
      num_parcelle: "",
      section_dite: "",
      canton: "",
      num_karatany: "",
      fokotany: "",
      longitude: "",
      latitude: "",
    }));
    setTopo(null);
    setTopoError("");
    setTerrainVisible(false);
    setTerrainVerified(false);
    setVerificationMessage(
      terrainId ? "Chargement des informations du terrain..." : ""
    );
  };

  const renderInputField = (field) => (
    <div
      key={field}
      className={`min-w-0 ${field === "adresse" ? "sm:col-span-2" : ""}`}
    >
      <label
        htmlFor={`terrain-${field}`}
        className="block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2 first-letter:uppercase"
      >
        {t(`alignment.${field}`)}
      </label>
      <input
        id={`terrain-${field}`}
        type={field === "superficie" ? "number" : "text"}
        name={field}
        value={formData[field] || ""}
        onChange={handleInputChange}
        className={CONTROL}
      />
    </div>
  );

  // Le parent limite le contenu à max-w-3xl : sur grand écran, la racine de cette
  // étape s'étend sur la largeur de la carte (sidebar 16rem + marges + bordures).
  return (
    <div className="space-y-5 sm:space-y-6 lg:w-[calc(100vw-16rem-9.25rem)]">
      {/* Identification du terrain */}
      <section className={CARD}>
        <CardHeader
          title="Identification du terrain"
          subtitle="Terrains enregistrés dans le Service Terrain."
        />

        <label
          htmlFor="terrain-concerne"
          className="block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2"
        >
          Terrain concerné
        </label>
        <div className="relative">
          <select
            id="terrain-concerne"
            value={selectedTerrainId}
            onChange={(e) => handleTerrainChange(e.target.value)}
            disabled={terrainsLoading || terrains.length === 0}
            className={`${CONTROL} appearance-none pr-10 truncate disabled:cursor-not-allowed disabled:opacity-70`}
          >
            <option value="">
              {terrainsLoading
                ? "Chargement des terrains..."
                : terrainsError
                ? "Liste indisponible"
                : terrains.length === 0
                ? "Aucun terrain actif disponible"
                : "Sélectionnez un terrain actif"}
            </option>
            {terrains.map((terrain, index) => (
              <option key={`${getTerrainId(terrain)}-${index}`} value={getTerrainId(terrain)}>
                {getTerrainLabel(terrain)}
              </option>
            ))}
          </select>
          {terrainsLoading ? (
            <Loader2 className="absolute right-3.5 top-3.5 w-4 h-4 animate-spin text-[#269745] pointer-events-none" />
          ) : (
            <ChevronDown className="absolute right-3.5 top-3.5 w-4 h-4 text-slate-500 pointer-events-none" />
          )}
        </div>

        {terrainsError && (
          <p role="alert" className="mt-3 text-xs text-red-700 dark:text-red-300">
            {terrainsError}
          </p>
        )}

        {selectedTerrain?.status_terrain && (
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <StatusBadge status={selectedTerrain.status_terrain} />
            <span className="text-[11px] font-normal text-slate-500 dark:text-gray-400">
              Statut transmis par le Service Terrain.
            </span>
          </div>
        )}
      </section>

      {/* Fiche du terrain sélectionné */}
      {selectedTerrainId && (
        <section className={CARD} aria-busy={detailLoading}>
          {detailLoading && (
            <p className="flex items-center gap-2 text-sm font-normal text-slate-500 dark:text-gray-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#269745]" />
              Chargement de la fiche terrain...
            </p>
          )}

          {detailError && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {detailError}
            </p>
          )}

          {selectedTerrain && (
            <>
              <CardHeader
                title={["Parcelle", selectedTerrain.fokontany || selectedTerrain.commune]
                  .filter(Boolean)
                  .join(" ")}
                subtitle="Informations récupérées depuis la fiche terrain · lecture seule"
              />
              <div className="space-y-5">
                <dl className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <InfoItem label="Identifiant" value={getTerrainId(selectedTerrain)} mono />
                  <InfoItem label="Identifiant topographique" value={selectedTerrain.id_topo} mono />
                  <InfoItem label="Identifiant domaine" value={selectedTerrain.id_domaine} mono />
                </dl>
                <dl className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-5">
                  <InfoItem label="Région" value={selectedTerrain.region} />
                  <InfoItem label="District" value={selectedTerrain.district} />
                  <InfoItem label="Commune" value={selectedTerrain.commune} />
                  <InfoItem label="Fokontany" value={selectedTerrain.fokontany} />
                </dl>
                <dl>
                  <InfoItem
                    label="Localisation / adresse"
                    value={selectedTerrain.localisation_adresse}
                  />
                </dl>
                <dl className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-5">
                  <InfoItem label="Surface" value={topo?.superficie} />
                  <InfoItem
                    label="Type / nature"
                    value={
                      [selectedTerrain.type_terrain, selectedTerrain.nature_terrain]
                        .filter(Boolean)
                        .join(" / ") || null
                    }
                  />
                  <InfoItem label="Statut" value={selectedTerrain.status_terrain} />
                  <InfoItem
                    label="Géométrie topographique"
                    value={topo?.geometry ? "Disponible" : null}
                  />
                </dl>
              </div>
            </>
          )}
        </section>
      )}

      {/* Statut juridique, vérification et saisie */}
      <section className={CARD}>
        <CardHeader
          title="Statut juridique et vérification"
          subtitle="Choisissez le statut du terrain, puis complétez les informations demandées."
        />

        <div className="space-y-5">
          <div>
            <span className="block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2">
              Statut juridique
            </span>
            <div
              className={`${CONTROL} flex items-center bg-gray-50 dark:bg-gray-800/60`}
              aria-readonly="true"
            >
              <span className={selectedTerrain?.statut_foncier ? "font-medium text-slate-900 dark:text-white" : "text-slate-400 dark:text-gray-500"}>
                {selectedTerrain
                  ? formatStatutFoncier(selectedTerrain.statut_foncier)
                  : "Sélectionnez un terrain"}
              </span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 dark:text-gray-400">
              Statut juridique récupéré automatiquement depuis la fiche terrain (non modifiable).
            </p>
          </div>

          {/* Champ num_titre + bouton vérifier (uniquement pour titre) */}
          {statutTerrain === "titre" && (
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor="terrain-num_titre"
                  className="block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2 first-letter:uppercase"
                >
                  {t("alignment.num_titre")}
                </label>
                <input
                  id="terrain-num_titre"
                  type="text"
                  value={topo?.num_titre ?? ""}
                  readOnly
                  placeholder={
                    topoLoading
                      ? "Chargement du topo..."
                      : selectedTerrainId
                        ? "Aucun numéro de titre disponible"
                        : "Sélectionnez un terrain actif"
                  }
                  className={`${CONTROL} read-only:bg-gray-50 dark:read-only:bg-gray-700`}
                />
              </div>
              <button
                type="button"
                onClick={handleVerifyTerrain}
                disabled={!selectedTerrain || topoLoading || !topo?.num_titre}
                className="w-full sm:w-auto min-h-11 bg-[#269745] hover:bg-[#1e7a38] text-white px-5 rounded-lg text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
              >
                {t("alignment.verifier_terrain")}
              </button>
            </div>
          )}

          {/* Message de vérification */}
          {verificationMessage && selectedTerrainId && (
            <div
              role="status"
              className={`flex items-start gap-3 rounded-lg px-4 py-3.5 ${
                terrainVerified
                  ? "bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300"
                  : verificationMessage.startsWith("Erreur") || verificationMessage === topoError
                    ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300"
                    : "bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300"
              }`}
            >
              {terrainVerified ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : verificationMessage.startsWith("Erreur") || verificationMessage === topoError ? (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <Info className="w-4 h-4 mt-0.5 shrink-0" />
              )}
              <span className="min-w-0 text-xs leading-5">{verificationMessage}</span>
            </div>
          )}

          {/* Indication si on ne peut pas continuer */}
          {statutTerrain === "titre" && !terrainVerified && (
            <div className="flex items-start gap-3 rounded-lg px-4 py-3.5 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="min-w-0 text-xs leading-5">
                Veuillez vérifier le terrain. Le bouton « Suivant » reste désactivé tant que le terrain n'est pas trouvé et disponible.
              </span>
            </div>
          )}

          {/* Champs du formulaire selon le statut */}
          {statutTerrain === "titre" && terrainVisible && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {["nom_proprietaire", "adresse"].map(renderInputField)}
            </div>
          )}

          {statutTerrain === "cadastre" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                "num_parcelle",
                "section_dite",
                "canton",
                "adresse",
                "num_karatany",
                "superficie",
                "longitude",
                "latitude",
              ].map(renderInputField)}
            </div>
          )}

          {statutTerrain === "certificat-foncier" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {[
                "num_karatany",
                "adresse",
                "fokotany",
                "canton",
                "superficie",
                "longitude",
                "latitude",
              ].map(renderInputField)}
            </div>
          )}
        </div>
      </section>

      {/* Pièces : le Service Terrain ne renvoie aucune information de document */}
      {selectedTerrain && (
        <section className={CARD}>
          <CardHeader
            title="Pièces du terrain"
            subtitle="Documents rattachés à la fiche terrain."
          />
          <div className="flex items-center gap-4">
            <span className="w-9 h-9 shrink-0 rounded-md bg-green-50 dark:bg-green-900/30 text-[#269745] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
            <span className="min-w-0 text-[13px] font-normal text-slate-500 dark:text-gray-400">
              Le Service Terrain ne communique pas les pièces de ce terrain.
            </span>
          </div>
        </section>
      )}
    </div>
  );
};

export default Step4Terrain;
