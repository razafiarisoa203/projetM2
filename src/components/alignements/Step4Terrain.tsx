import { useState, useCallback, useEffect } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, FileText, Loader2 } from "lucide-react";
import axiosConfig from "../../services/api/axios.config";
import { alignmentService } from "../../services/api/alignmentService";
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
  const isActive = status === "ACTIF";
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

// Libellé d'un terrain, uniquement à partir des champs du Service Terrain
// Identifiant tolérant : le Service Terrain peut nommer le champ différemment
const getTerrainId = (terrain) =>
  String(terrain?.id ?? terrain?.id_terrain ?? terrain?.terrain_id ?? "");

const getTerrainLabel = (terrain) =>
  [`Terrain ${getTerrainId(terrain)}`, terrain.fokontany, terrain.commune, terrain.district]
    .filter(Boolean)
    .join(" · ");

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
}) => {
  const [verificationMessage, setVerificationMessage] = useState("");
  const [terrainVisible, setTerrainVisible] = useState(false);
  const num_titre = formData.num_titre;
  const { t } = useTranslation();

  // ——— Affichage du Service Terrain (lecture seule) ———
  // Ces identifiants sont distincts de ceux de /servicealignement/terrain :
  // ils ne sont donc jamais copiés dans formData.id_terrain.
  const [terrains, setTerrains] = useState([]);
  const [terrainsLoading, setTerrainsLoading] = useState(true);
  const [terrainsError, setTerrainsError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    axiosConfig
      .get("/serviceterrain/terrains", { signal: controller.signal })
      .then(({ data }) => setTerrains(Array.isArray(data) ? data : []))
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Erreur lors du chargement des terrains :", error);
        setTerrainsError("Impossible de charger la liste des terrains.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setTerrainsLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setDetailError("");
    if (!selectedTerrainId) {
      setSelectedTerrain(null);
      setDetailLoading(false);
      return;
    }
    // Fiche déjà chargée (retour sur l'étape) : pas de nouvel appel
    if (selectedTerrain && getTerrainId(selectedTerrain) === String(selectedTerrainId)) {
      return;
    }
    // En attendant la fiche détaillée (ou si elle échoue), on s'appuie sur
    // l'entrée de la liste, qui porte déjà région, commune, district et fokontany.
    const fromList = terrains.find((t) => getTerrainId(t) === String(selectedTerrainId)) || null;
    setSelectedTerrain(fromList);
    const controller = new AbortController();
    setDetailLoading(true);
    axiosConfig
      .get(`/serviceterrain/terrains/${selectedTerrainId}`, { signal: controller.signal })
      .then(({ data }) => setSelectedTerrain({ ...fromList, ...data }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error("Erreur lors du chargement de la fiche terrain :", error);
        setDetailError(
          fromList
            ? "La fiche détaillée est indisponible : seules les informations de la liste sont affichées."
            : "Impossible de charger la fiche de ce terrain."
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTerrainId]);

  // Quand on change de statut : reset la vérification pour "titre",
  // et autoriser la suite pour cadastre / certificat-foncier
  useEffect(() => {
    if (statutTerrain === "titre") {
      setTerrainVisible(false);
      setTerrainVerified(false);
      setVerificationMessage("");
    } else {
      // Pour cadastre et certificat-foncier, pas de vérification API
      setTerrainVisible(true);
      setTerrainVerified(true);
      setVerificationMessage("");
    }
  }, [statutTerrain, setTerrainVerified]);

  // Vérification manuelle (seulement pour statut "titre")
  const handleVerifyTerrain = useCallback(async () => {
    try {
      if (statutTerrain !== "titre") {
        setFormData((prev) => ({
          ...prev,
          id_terrain: "",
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
        setTerrainVisible(false);
        setTerrainVerified(false);
        setVerificationMessage("La vérification ne s’applique qu’au statut 'titre'");
        return;
      }

      if (!num_titre || !String(num_titre).trim()) {
        setVerificationMessage("Veuillez saisir un numéro de titre");
        setTerrainVisible(false);
        setTerrainVerified(false);
        return;
      }

      const terrain = await alignmentService.getTerrainByTitre(num_titre);
      console.log("Terrain récupéré :", terrain);

      if (!terrain) {
        setVerificationMessage("Terrain introuvable — impossible de continuer");
        setTerrainVisible(false);
        setTerrainVerified(false);
        return;
      }

      // Remplir automatiquement si trouvé
      setFormData((prev) => ({
        ...prev,
        id_terrain: terrain.id_terrain || "",
        num_titre: terrain.num_titre || "",
        indice: terrain.indice || "",
        nom_proprietaire: terrain.nom_proprietaire || "",
        adresse: terrain.adresse || "",
        superficie: terrain.superficie || "",
        num_parcelle: terrain.num_parcelle || "",
        section_dite: terrain.section_dite || "",
        canton: terrain.canton || "",
        num_karatany: terrain.num_karatany || "",
        fokotany: terrain.fokotany || "",
        longitude: terrain.longitude || "",
        latitude: terrain.latitude || "",
        statut_terrain: terrain.statut_terrain || "titre",
      }));

      setStatutTerrain("titre");
      setVerificationMessage("Terrain trouvé et disponible");
      setTerrainVisible(true);
      setTerrainVerified(true);
    } catch (error) {
      console.error("Erreur lors du chargement du terrain :", error);
      setVerificationMessage("Erreur lors de la vérification — terrain non disponible");
      setTerrainVisible(false);
      setTerrainVerified(false);
    }
  }, [num_titre, statutTerrain, setFormData, setStatutTerrain, setTerrainVerified]);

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
            onChange={(e) => setSelectedTerrainId(e.target.value)}
            disabled={terrainsLoading || terrains.length === 0}
            className={`${CONTROL} appearance-none pr-10 truncate disabled:cursor-not-allowed disabled:opacity-70`}
          >
            <option value="">
              {terrainsLoading
                ? "Chargement des terrains..."
                : terrainsError
                ? "Liste indisponible"
                : terrains.length === 0
                ? "Aucun terrain enregistré"
                : "Sélectionnez un terrain"}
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
                {/* Champs de la maquette absents du Service Terrain (hors statut) */}
                <dl>
                  <InfoItem label="Localisation / adresse" />
                </dl>
                <dl className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-5">
                  <InfoItem label="Surface" />
                  <InfoItem label="Type / nature" />
                  <InfoItem label="Statut" value={selectedTerrain.status_terrain} />
                  <InfoItem label="Géométrie" />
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {["titre", "cadastre", "certificat-foncier"].map((status) => (
              <label
                key={status}
                className={`flex items-center min-h-11 cursor-pointer px-3.5 py-2.5 rounded-lg border transition-colors ${
                  statutTerrain === status
                    ? "bg-green-50 dark:bg-green-900/20 border-[#269745]"
                    : "border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
                }`}
              >
                <input
                  type="radio"
                  name="statutTerrain"
                  value={status}
                  checked={statutTerrain === status}
                  onChange={(e) => {
                    setStatutTerrain(e.target.value);
                  }}
                  className="w-4 h-4 shrink-0 accent-[#269745]"
                />
                <span className="ml-3 min-w-0 text-[13px] font-medium text-slate-900 dark:text-gray-200 capitalize">
                  {t(`alignment.${status.replace("-", "_")}`)}
                </span>
              </label>
            ))}
          </div>

          {/* Champ num_titre + bouton vérifier (uniquement pour titre) */}
          {statutTerrain === "titre" && (
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <div className="flex-1 min-w-0">{renderInputField("num_titre")}</div>
              <button
                type="button"
                onClick={handleVerifyTerrain}
                className="w-full sm:w-auto min-h-11 bg-[#269745] hover:bg-[#1e7a38] text-white px-5 rounded-lg text-sm font-semibold transition-colors"
              >
                {t("alignment.verifier_terrain")}
              </button>
            </div>
          )}

          {/* Message de vérification */}
          {verificationMessage && (
            <div
              role="status"
              className={`flex items-start gap-3 rounded-lg px-4 py-3.5 ${
                terrainVerified
                  ? "bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300"
                  : "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300"
              }`}
            >
              {terrainVerified ? (
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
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
