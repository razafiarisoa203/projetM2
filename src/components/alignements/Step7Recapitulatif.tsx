import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle, CreditCard, FileText, Info, Lock, Map as MapIcon } from "lucide-react";
import { territoireService } from "../../services/api/territoireService";
import { dataURLtoFile } from "../../utils/uploadUtils";
import axiosConfig from "../../services/api/axios.config";
import { DEFAULT_COMMUNE_GRIDS } from "../../services/tariffs/defaultCommuneGrids";
import { evaluateTariffGrid } from "../../services/tariffs/engine/evaluator";
import { formatMGA } from "../../services/tariffs/engine/calculators";
import { PaymentNoticeModal } from "./PaymentNoticeModal";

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
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [backendSnapshot, setBackendSnapshot] = useState<any>(null);
  const [calculationSource, setCalculationSource] = useState<"backend" | "official_grid">("official_grid");
  const [paymentChannel, setPaymentChannel] = useState<string>("TREASURY_CASH");
  const [payerPhone, setPayerPhone] = useState<string>(formData?.telephone || "");
  const [paymentStatus, setPaymentStatus] = useState<string>("PENDING");
  const [preRequestId, setPreRequestId] = useState<string | null>(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<{ type: "info" | "error"; text: string } | null>(null);

  const superficieValue = Number(formData?.superficie || 0);
  const longueurValue = Number(formData?.longueurLineaire || formData?.longueur || 0);

  // Calcul officiel côté serveur (avec repli sur le barème communal officiel si l'endpoint n'est pas joignable)
  useEffect(() => {
    let cancelled = false;
    async function loadCalculation() {
      try {
        const res = await axiosConfig.post("/api/tariffs/calculate/", {
          communeId: selectedCommune || "101",
          serviceCode: "ALIGNEMENT",
          inputs: {
            surfaceTerrain: superficieValue,
            longueurLineaire: longueurValue,
          },
        });
        if (!cancelled && res.data?.traces) {
          setBackendSnapshot(res.data);
          setCalculationSource("backend");
        }
      } catch {
        if (!cancelled) {
          setCalculationSource("official_grid");
        }
      }
    }
    loadCalculation();
    return () => {
      cancelled = true;
    };
  }, [selectedCommune, superficieValue, longueurValue]);

  const officialSnapshot = useMemo(() => {
    if (backendSnapshot) return backendSnapshot;
    const grid =
      DEFAULT_COMMUNE_GRIDS.find(
        (g) => g.serviceCode === "ALIGNEMENT" && g.status === "PUBLISHED"
      ) || DEFAULT_COMMUNE_GRIDS[0];

    return evaluateTariffGrid(
      grid,
      {
        dossierId: formData?.num_parcelle || formData?.num_titre || "DOSSIER",
        dossierReference: formData?.num_parcelle || formData?.num_titre || "DOSSIER",
        communeId: selectedCommune || grid?.communeId || "101",
        communeName: communeName || grid?.communeName || "Commune",
        serviceCode: "ALIGNEMENT",
        measurements: {
          surfaceTerrain: superficieValue,
          longueurLineaire: longueurValue,
        },
        categories: {
          zoneImplantation: "Centre-ville",
          typeAffectation: "Habitation",
        },
      },
      { ignoreValidityDates: true, calculatedBy: "Barème communal officiel" }
    );
  }, [backendSnapshot, formData, selectedCommune, communeName, superficieValue, longueurValue]);

  const applicantFullName =
    qualiteDemandeur === "mandataire"
      ? [formData?.nom_demandaire || formData?.nom2, formData?.prenom_mandataire || formData?.prenoms2]
          .filter(Boolean)
          .join(" ")
      : [formData?.nom, formData?.prenoms].filter(Boolean).join(" ");

  const dossierFeesTotal = useMemo(() => {
    return officialSnapshot.traces
      .filter((tr: any) => String(tr.feeCategory || "").toLowerCase().includes("dossier"))
      .reduce((acc: number, tr: any) => acc + Number(tr.finalAmount || 0), 0);
  }, [officialSnapshot]);

  const voirieFeesTotal = useMemo(() => {
    return Math.max(0, Number(officialSnapshot.totalFinalAmount || 0) - dossierFeesTotal);
  }, [officialSnapshot, dossierFeesTotal]);

  const handleProceedToPayment = async () => {
    setPaymentLoading(true);
    setPaymentMessage(null);
    try {
      let activePreReqId = preRequestId;
      if (!activePreReqId) {
        const preReqRes = await axiosConfig.post("/api/pre-requests/", {
          communeId: String(selectedCommune || "101"),
          serviceCode: "ALIGNEMENT",
          serviceName: "Demande de PV d'alignement",
          citizenName: applicantFullName || formData?.nom_proprietaire || "Demandeur",
          citizenEmail: formData?.email || undefined,
          citizenPhone: payerPhone || formData?.telephone || undefined,
          citizenAddress: formData?.adresse || undefined,
          parcelReference: formData?.num_parcelle || formData?.num_titre || undefined,
          inputs: {
            surfaceTerrain: superficieValue,
            longueurLineaire: longueurValue,
          },
        });
        activePreReqId = preReqRes.data?.id;
        setPreRequestId(activePreReqId);
      }

      const payRes = await axiosConfig.post("/api/payments/", {
        preRequestId: activePreReqId,
        snapshotId: officialSnapshot.snapshotId,
        method: paymentChannel,
        payerPhone: payerPhone || undefined,
      });

      const nextStatus = payRes.data?.status || "TO_VERIFY";
      setPaymentStatus(nextStatus);
      setPaymentMessage({
        type: "info",
        text: `Paiement enregistré (${payRes.data?.transactionReference || nextStatus}). En attente de confirmation par la Trésorerie communale.`,
      });
    } catch (err: any) {
      const status = err?.response?.status;
      setPaymentMessage({
        type: "error",
        text:
          status === 404 || status === 501 || !status
            ? "Service de paiement backend non joignable (/api/payments/)."
            : err?.response?.data?.message || "Impossible d'initier le paiement.",
      });
    } finally {
      setPaymentLoading(false);
    }
  };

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

      {/* Paiement et Avis de paiement */}
      <Section
        title="Paiement des droits"
        subtitle="Consultez votre avis de paiement avant de procéder au règlement et au dépôt officiel."
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 bg-green-50 dark:bg-green-900/20 text-green-900 dark:text-green-200 border border-green-200 dark:border-green-800">
            <div className="flex items-start gap-2.5 min-w-0">
              {paymentStatus === "CONFIRMED" ? (
                <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#269745]" />
              ) : (
                <Lock className="w-4 h-4 mt-0.5 shrink-0 text-[#269745]" />
              )}
              <span className="min-w-0 text-xs leading-5">
                {paymentStatus === "CONFIRMED"
                  ? "Paiement confirmé. Vous pouvez maintenant finaliser le dépôt officiel de votre demande."
                  : "Le règlement des droits communaux est requis avant la mise en instruction officielle du dossier."}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setNoticeModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#269745] hover:bg-[#1e7a38] text-white text-[13px] font-semibold transition-colors shrink-0"
            >
              <FileText className="w-4 h-4" />
              Avis de paiement
            </button>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-5 rounded-lg bg-gray-50 dark:bg-gray-700/30 p-4">
            <div>
              <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">
                Frais de dossier
              </dt>
              <dd className="mt-2 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                {formatMGA(dossierFeesTotal)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">
                Frais techniques &amp; voirie
              </dt>
              <dd className="mt-2 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                {formatMGA(voirieFeesTotal)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">
                Total à régler
              </dt>
              <dd className="mt-2 text-sm sm:text-base font-bold text-[#269745]">
                {formatMGA(officialSnapshot.totalFinalAmount)}
              </dd>
            </div>
          </dl>

          <div className="space-y-4">
            <div>
              <h4 className="mb-3 text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                Mode de paiement
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="flex items-center gap-3 min-h-12 px-3.5 py-2 rounded-lg border border-[#269745] bg-green-50/40 dark:bg-green-900/10 text-[13px] font-semibold text-slate-900 dark:text-white cursor-pointer">
                  <input
                    type="radio"
                    name="modePaiement"
                    value="TREASURY_CASH"
                    checked={paymentChannel === "TREASURY_CASH"}
                    onChange={() => setPaymentChannel("TREASURY_CASH")}
                    className="w-4 h-4 accent-[#269745]"
                  />
                  <span>Espèces (Trésorerie)</span>
                </label>

                {[
                  { id: "MVOLA", label: "MVola" },
                  { id: "ORANGE_MONEY", label: "Orange Money" },
                  { id: "AIRTEL_MONEY", label: "Airtel Money" },
                ].map((method) => (
                  <label
                    key={method.id}
                    className="flex items-center justify-between gap-2 min-h-12 px-3.5 py-2 rounded-lg border border-gray-200 dark:border-gray-600 text-[13px] font-medium text-slate-500 dark:text-gray-400 opacity-70 cursor-not-allowed"
                    title="Identifiants opérateur requis côté backend"
                  >
                    <span className="flex items-center gap-2.5">
                      <input
                        type="radio"
                        name="modePaiement"
                        value={method.id}
                        disabled
                        className="w-4 h-4 accent-[#269745]"
                      />
                      {method.label}
                    </span>
                    <span className="text-[11px] font-normal">(Non connecté)</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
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
                  value={payerPhone}
                  onChange={(e) => setPayerPhone(e.target.value)}
                  placeholder="Ex. 034 00 000 00"
                  className="w-full h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#269745]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3">
                <span className="text-xs text-slate-500 dark:text-gray-400">
                  Statut : <strong className="text-slate-900 dark:text-white">{paymentStatus}</strong>
                </span>
                {paymentStatus !== "CONFIRMED" && (
                  <button
                    type="button"
                    disabled={paymentLoading || paymentStatus === "TO_VERIFY" || paymentStatus === "INITIATED"}
                    onClick={handleProceedToPayment}
                    className="inline-flex items-center gap-2 min-h-11 px-5 rounded-lg bg-[#269745] hover:bg-[#1e7a38] disabled:opacity-50 text-white text-[13px] font-semibold transition-colors"
                  >
                    <CreditCard className="w-4 h-4" />
                    {paymentLoading ? "Enregistrement..." : "Procéder au paiement"}
                  </button>
                )}
              </div>
            </div>

            {paymentMessage && (
              <div
                role="status"
                className={`rounded-lg px-4 py-3 text-xs border ${
                  paymentMessage.type === "error"
                    ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800"
                    : "bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-200 border-green-200 dark:border-green-800"
                }`}
              >
                {paymentMessage.text}
              </div>
            )}
          </div>
        </div>
      </Section>

      <PaymentNoticeModal
        isOpen={noticeModalOpen}
        onClose={() => setNoticeModalOpen(false)}
        snapshot={officialSnapshot}
        calculationSource={calculationSource}
        meta={{
          dossierNumber: formData?.num_parcelle || formData?.num_titre || undefined,
          applicantName: applicantFullName || formData?.nom_proprietaire || undefined,
          applicantEmail: formData?.email || undefined,
          applicantPhone: payerPhone || formData?.telephone || undefined,
          applicantAddress: formData?.adresse || undefined,
          parcelReference: formData?.num_parcelle || formData?.num_titre || undefined,
          place: communeName || undefined,
        }}
        inputs={{
          ...(superficieValue > 0 ? { "Superficie du terrain": `${superficieValue} m²` } : {}),
          ...(longueurValue > 0 ? { "Longueur de façade": `${longueurValue} ml` } : {}),
        }}
      />
    </div>
  );
};

export default Step7Recapitulatif;
