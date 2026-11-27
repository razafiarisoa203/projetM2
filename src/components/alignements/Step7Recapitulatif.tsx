import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, FileText, Info, Map as MapIcon } from "lucide-react";
import { territoireService } from "../../services/api/territoireService";
import { dataURLtoFile } from "../../utils/uploadUtils";

const CARD =
  "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 sm:p-6";

// Numéros des étapes dans Allignement.tsx
const STEP = { terrain: 1, implantation: 2, demandeur: 3, proprietaire: 4, documents: 5 };

const DOCUMENT_LABELS = {
  propriete: "Pièce justifiant le droit de propriété",
  plan: "Plan officiel",
  certificat: "Certificat situation juridique",
};

const matchesId = (item, id) =>
  [item.formatted_id, item.region_id, item.commune_id, item.id].some(
    (value) => value !== undefined && value !== null && String(value) === String(id)
  );

const Section = ({ title, subtitle = "", editLabel = "", onEdit = null, children }) => (
  <section className={CARD}>
    <div className="mb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h3 className="font-[Manrope] text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-1 text-[13px] font-normal text-slate-500 dark:text-gray-400">{subtitle}</p>
        )}
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="self-start shrink-0 py-1 text-xs font-semibold text-green-800 dark:text-green-400 hover:underline"
        >
          Modifier · {editLabel}
        </button>
      )}
    </div>
    {children}
  </section>
);

const InfoItem = ({ label, value = null, mono = false }) => {
  const isEmpty = value === null || value === undefined || String(value).trim() === "";
  return (
    <div className="min-w-0">
      <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">{label.replace(/\s*\*\s*$/, "")}</dt>
      <dd
        className={`mt-1.5 text-[13px] break-words ${mono && !isEmpty ? "font-mono" : ""} ${
          isEmpty
            ? "font-normal text-slate-400 dark:text-gray-500"
            : "font-medium text-slate-900 dark:text-white"
        }`}
      >
        {isEmpty ? "Non renseigné" : value}
      </dd>
    </div>
  );
};

const InfoGrid = ({ children }) => (
  <dl className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">{children}</dl>
);

const Step7Recapitulatif = ({
  formData,
  files,
  statutTerrain,
  statutProprietaire,
  qualiteDemandeur,
  selectedRegion,
  selectedCommune,
  setCurrentStep,
}) => {
  const { t } = useTranslation();
  const [regionName, setRegionName] = useState("");
  const [communeName, setCommuneName] = useState("");
  const [namesLoading, setNamesLoading] = useState(Boolean(selectedRegion));
  const [consultError, setConsultError] = useState("");

  // Seuls les identifiants sont conservés par le parcours : on retrouve les noms
  useEffect(() => {
    if (!selectedRegion) return;
    let cancelled = false;

    const loadNames = async () => {
      const [regions, communes] = await Promise.allSettled([
        territoireService.getRegions(),
        territoireService.getCommunesByRegion(selectedRegion),
      ]);
      if (cancelled) return;
      setNamesLoading(false);
      if (regions.status === "fulfilled") {
        setRegionName(regions.value.find((r) => matchesId(r, selectedRegion))?.name || "");
      }
      if (communes.status === "fulfilled" && selectedCommune) {
        setCommuneName(communes.value.find((c) => matchesId(c, selectedCommune))?.name || "");
      }
    };

    loadNames();
    return () => {
      cancelled = true;
    };
  }, [selectedRegion, selectedCommune]);

  const handleConsult = (file) => {
    setConsultError("");
    try {
      const url = URL.createObjectURL(dataURLtoFile(file.dataURL, file.name));
      window.open(url, "_blank", "noopener");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      console.error("Erreur lors de l'ouverture du document :", error);
      setConsultError(`Impossible d'ouvrir ${file.name}.`);
    }
  };

  const isPersonneMorale = statutProprietaire === "personne-morale";
  const isMandataire = !isPersonneMorale && qualiteDemandeur === "mandataire";
  const joinNames = (...names) => names.filter(Boolean).join(" ");
  const superficie = formData.superficie ? `${formData.superficie} m²` : "";

  return (
    <div className="space-y-5 sm:space-y-6 lg:w-[calc(100vw-16rem-9.25rem)]">
      <div>
        <h2 className="font-[Manrope] text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
          Récapitulatif & Paiement
        </h2>
        <p className="mt-1 text-sm font-normal text-slate-500 dark:text-gray-400">
          Vérifiez votre demande avant de la soumettre.
        </p>
      </div>

      {/* Bandeau terrain */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3.5">
        <MapIcon className="w-4 h-4 shrink-0 text-[#269745]" />
        <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
          {t(`alignment.${statutTerrain.replace("-", "_")}`)}
        </span>
        {formData.num_titre && (
          <span className="font-mono text-[11px] text-slate-500 dark:text-gray-400 break-all">
            {formData.num_titre}
          </span>
        )}
        <span className="text-xs font-normal text-slate-500 dark:text-gray-400">
          {[communeName, superficie].filter(Boolean).join(" · ")}
        </span>
      </div>

      <div className="flex items-start gap-3 rounded-lg px-4 py-3.5 bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <span className="min-w-0 text-xs leading-5">
          La soumission ne vaut pas validation par l’administration.
        </span>
      </div>

      <Section
        title="Terrain concerné"
        editLabel="Terrain"
        onEdit={() => setCurrentStep(STEP.terrain)}
      >
        <InfoGrid>
          <InfoItem label="Statut" value={t(`alignment.${statutTerrain.replace("-", "_")}`)} />
          {statutTerrain === "titre" && (
            <>
              <InfoItem label={t("alignment.num_titre")} value={formData.num_titre} mono />
              <InfoItem label={t("alignment.nom_proprietaire")} value={formData.nom_proprietaire} />
            </>
          )}
          <InfoItem label={t("alignment.adresse")} value={formData.adresse} />
          <InfoItem label={t("alignment.superficie")} value={superficie} />
          {statutTerrain !== "certificat-foncier" && (
            <>
              <InfoItem label={t("alignment.num_parcelle")} value={formData.num_parcelle} mono />
              <InfoItem label={t("alignment.section_dite")} value={formData.section_dite} />
            </>
          )}
          <InfoItem label={t("alignment.canton")} value={formData.canton} />
          {statutTerrain !== "titre" && (
            <InfoItem label={t("alignment.num_karatany")} value={formData.num_karatany} mono />
          )}
          {statutTerrain === "certificat-foncier" && (
            <InfoItem label={t("alignment.fokotany")} value={formData.fokotany} />
          )}
          <InfoItem label={t("alignment.longitude")} value={formData.longitude} mono />
          <InfoItem label={t("alignment.latitude")} value={formData.latitude} mono />
        </InfoGrid>
      </Section>

      <Section
        title="Implantation"
        editLabel="Implantation"
        onEdit={() => setCurrentStep(STEP.implantation)}
      >
        <InfoGrid>
          <InfoItem label="Région" value={namesLoading ? "Chargement..." : regionName || selectedRegion} />
          <InfoItem label="Commune" value={namesLoading ? "Chargement..." : communeName || selectedCommune} />
        </InfoGrid>
      </Section>

      <Section
        title="Propriétaire"
        editLabel="Propriétaire"
        onEdit={() => setCurrentStep(STEP.proprietaire)}
      >
        <InfoGrid>
          <InfoItem label="Adresse" value={formData.adresse_proprietaire} />
          <InfoItem label="Téléphone" value={formData.contact_proprietaire} />
          <InfoItem label="Adresse e-mail" value={formData.email_proprietaire} />
        </InfoGrid>
      </Section>

      <Section
        title="Demandeur et représentation"
        editLabel="Demandeur"
        onEdit={() => setCurrentStep(STEP.demandeur)}
      >
        {isPersonneMorale ? (
          <InfoGrid>
            <InfoItem label="Statut" value={t("alignment.personne_morale")} />
            <InfoItem label={t("alignment.raison_sociale")} value={formData.raisonSociale} />
            <InfoItem
              label={t("alignment.numero_carte_statistique")}
              value={formData.carteStatistique}
              mono
            />
            <InfoItem label={t("alignment.nif")} value={formData.nif} mono />
            <InfoItem
              label="Représentant"
              value={joinNames(
                formData.civiliteRepresentant,
                formData.prenomsRepresentant,
                formData.nomRepresentant
              )}
            />
            <InfoItem
              label={t("alignment.cin_passeport_representant")}
              value={formData.cinPasseportRepresentant}
              mono
            />
            <InfoItem
              label={t("alignment.adresse_representant")}
              value={formData.adresseRepresentant}
            />
          </InfoGrid>
        ) : (
          <div className="space-y-5">
            <InfoGrid>
              <InfoItem
                label={isMandataire ? "Mandataire" : "Nom / prénoms"}
                value={joinNames(formData.civilite, formData.prenoms, formData.nom)}
              />
              <InfoItem label={t("alignment.cin_passeport")} value={formData.cinPasseport} mono />
              <InfoItem
                label="Statut / qualité"
                value={`${t("alignment.particulier")} · ${isMandataire ? "Mandataire" : "Propriétaire"}`}
              />
              <InfoItem label={t("alignment.fonction")} value={formData.fonction} />
              <InfoItem label={t("alignment.nationalite")} value={formData.nationalite} />
            </InfoGrid>
            {isMandataire && (
              <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-4">
                <InfoGrid>
                  <InfoItem
                    label="Propriétaire représenté (mandant)"
                    value={joinNames(
                      formData.civilite2,
                      formData.prenom_mandataire || formData.prenoms2,
                      formData.nom_demandaire || formData.nom2
                    )}
                  />
                  <InfoItem
                    label={t("alignment.cin_passeport")}
                    value={formData.cin_passeport_demandaire || formData.cinPasseport2}
                    mono
                  />
                  <InfoItem
                    label={t("alignment.fonction")}
                    value={formData.fonction_demandaire || formData.fonction2}
                  />
                  <InfoItem
                    label={t("alignment.nationalite")}
                    value={formData.nationalite_demandaire || formData.nationalite2}
                  />
                  <InfoItem
                    label={t("alignment.age")}
                    value={formData.age_demandaire || formData.age2}
                  />
                </InfoGrid>
              </div>
            )}
          </div>
        )}
      </Section>

      <Section
        title="Documents joints à la demande"
        subtitle={`${files.length} ${files.length > 1 ? "pièces jointes" : "pièce jointe"}`}
        editLabel="Documents"
        onEdit={() => setCurrentStep(STEP.documents)}
      >
        {files.length === 0 ? (
          <p className="text-[13px] font-normal text-slate-500 dark:text-gray-400">
            {t("alignment.aucun_fichier_selectionne")}
          </p>
        ) : (
          <ul className="divide-y divide-gray-200 dark:divide-gray-700">
            {files.map((file) => (
              <li key={file.type} className="flex items-center gap-4 py-3.5">
                <span className="w-9 h-9 shrink-0 rounded-md bg-green-50 dark:bg-green-900/30 text-[#269745] flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-slate-900 dark:text-white">
                    {DOCUMENT_LABELS[file.type] || file.type}
                  </span>
                  <span className="block mt-1 text-[11px] font-normal text-slate-500 dark:text-gray-400 break-all">
                    {file.name}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleConsult(file)}
                  className="shrink-0 py-2 text-xs font-semibold text-green-800 dark:text-green-400 hover:underline"
                >
                  Consulter
                </button>
              </li>
            ))}
          </ul>
        )}
        {consultError && (
          <p role="alert" className="mt-3 text-xs text-red-700 dark:text-red-300">
            {consultError}
          </p>
        )}
      </Section>

      {/* Paiement : présentation seule, aucun service de paiement n'est relié au parcours */}
      <Section title="Paiement des droits">
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-lg px-4 py-3.5 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span className="min-w-0 text-xs leading-5">
              Le paiement en ligne est indisponible pour le moment. Vous pouvez soumettre votre demande sans paiement.
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-5 rounded-lg bg-gray-50 dark:bg-gray-700/30 p-4">
            {["Droit de voirie", "Droit de dossier", "Total à régler"].map((label) => (
              <div key={label}>
                <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">{label}</dt>
                <dd className="mt-2 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                  Indisponible
                </dd>
              </div>
            ))}
          </dl>

          <fieldset disabled className="min-w-0 space-y-5 opacity-60">
            <button
              type="button"
              className="w-full sm:w-auto min-h-11 px-4 rounded-lg border border-gray-200 dark:border-gray-600 text-sm font-semibold text-slate-900 dark:text-white cursor-not-allowed"
            >
              Calculer les droits
            </button>
            <div>
              <h4 className="mb-3 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Mode de paiement · Mobile Money
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {["MVola", "Orange Money", "Airtel Money"].map((method) => (
                  <label
                    key={method}
                    className="flex items-center gap-3 min-h-12 px-3.5 rounded-lg border border-gray-200 dark:border-gray-600 text-[13px] font-semibold text-slate-900 dark:text-white cursor-not-allowed"
                  >
                    <input
                      type="radio"
                      name="modePaiement"
                      value={method}
                      className="w-4 h-4 accent-[#269745]"
                    />
                    {method}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label
                htmlFor="recap-telephone-payeur"
                className="block mb-2 text-xs font-medium text-slate-900 dark:text-gray-200"
              >
                Numéro de téléphone du payeur
              </label>
              <input
                id="recap-telephone-payeur"
                type="tel"
                className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 px-3.5 text-sm cursor-not-allowed"
              />
            </div>
          </fieldset>
        </div>
      </Section>
    </div>
  );
};

export default Step7Recapitulatif;
