import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Swal from "sweetalert2";
import { useFormData } from '../hooks/useFormData';
import { useFileUpload } from '../hooks/useFileUpload';
import { useParcelleImplantation } from '../hooks/useParcelleImplantation';
import { alignmentService } from '../services/api/alignmentService';
import { citoyenService } from '../services/api/citoyenService';
import { authService } from '../services/api/authService';
import { notificationService } from '../services/api/notificationService';
import {
  buildConfirmationEmail,
  buildProcessorMessage,
  getAlignmentReference,
} from '../utils/alignmentNotifications';

import AppSidebar from '../components/Sidebar';
import HeaderDashboard from '../components/HeaderDashboard';
import Step1Implantation from '../components/alignements/Step1Implantation';
import Step2Demandeur from '../components/alignements/Step2Demandeur';
import Step3Proprietaire from '../components/alignements/Step3Proprietaire';
import Step4Terrain from '../components/alignements/Step4Terrain';
import Step6Documents from '../components/alignements/Step6Documents';
import Step7Recapitulatif from '../components/alignements/Step7Recapitulatif';
import NavigationButtons from '../components/alignements/NavigationButtons';
import MessageDisplay from '../components/alignements/MessageDisplay';
import { notifyServiceTechniqueOnSubmission } from "../services/api/communeNotificationService";

const INITIAL_FORM_DATA = {
  id_mandataire: authService.getUserId() || null,
  status_proprietaire: null,
  qualite_demandeur: null,
  nif: null,
  id_cert_sit_jur: null,
  id_plan_off: null,
  id_terrain: null,
  num_titre: '',
  indice: '',
  nom_proprietaire: '',
  adresse: '',
  superficie: '',
  num_parcelle: '',
  section_dite: '',
  canton: '',
  num_karatany: '',
  fokotany: '',
  longitude: '',
  latitude: '',
  statut_terrain: 1,
  civilite: '',
  nom: '',
  prenoms: '',
  cinPasseport: '',
  fonction: '',
  nationalite: '',
  raisonSociale: '',
  carteStatistique: '',
  civiliteRepresentant: '',
  nomRepresentant: '',
  prenomsRepresentant: '',
  adresseRepresentant: '',
  cinPasseportRepresentant: '',
  adresse_proprietaire: '',
  contact_proprietaire: '',
  email_proprietaire: '',
  age: '',
  xv_laborde: '',
  yv_laborde: '',
  yv_laborde_cadastre: '',
  civilite2: '',
  nom2: '',
  prenoms2: '',
  cinPasseport2: '',
  fonction2: '',
  nationalite2: '',
  age2: '',
  nom_demandaire: '',
  prenom_mandataire: '',
  cin_passeport_demandaire: '',
  fonction_demandaire: '',
  nationalite_demandaire: '',
  age_demandaire: '',
};

function Allignement() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { files, isUploadingFile, fileInputRef, uploadFile, clearFiles, setFiles } = useFileUpload();
  const [statutTerrain, setStatutTerrain] = useState('titre');
  const [currentStep, setCurrentStep] = useState(1);
  const [terrainVerified, setTerrainVerified] = useState(false);
  const [statutProprietaire, setStatutProprietaire] = useState('particulier');
  const [qualiteDemandeur, setQualiteDemandeur] = useState('proprietaire');
  const { formData, setFormData, handleInputChange, updateFormData } = useFormData(INITIAL_FORM_DATA);
  const [selectedRegion, setSelectedRegion] = useState('');
  const [selectedCommune, setSelectedCommune] = useState('');
  // Parcelle choisie à l'étape 1 : source de la région et de la commune (étape 2)
  const [selectedParcelleId, setSelectedParcelleId] = useState('');
  const [selectedParcelle, setSelectedParcelle] = useState(null);
  const implantation = useParcelleImplantation(selectedParcelle, setSelectedRegion, setSelectedCommune);
  const [isLoadingUserData, setIsLoadingUserData] = useState(false);
  const [userDataLoaded, setUserDataLoaded] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  // Identification de l'utilisateur connecté
  const currentUserId = authService.getUserId();
  const userData = authService.getUserInfo();
  const id_citizen = userData?.id_citizen || userData?.id || currentUserId;

  const loadUserData = useCallback(async () => {
    if (
      isLoadingUserData ||
      userDataLoaded ||
      !id_citizen
    ) {
      return;
    }

    setIsLoadingUserData(true);

    try {
      const citizenData =
        await citoyenService.getCitizenData(id_citizen);

      const formattedData = {
        civilite: 'M',
        nom: citizenData?.citizen_lastname || '',
        prenoms: citizenData?.citizen_name || '',
        cinPasseport: String(citizenData?.citizen_national_card_number || ''),
        fonction: citizenData?.citizen_work || 'Particulier',
        nationalite: 'Malagasy',
        adresse: citizenData?.citizen_adress || '',
        email: citizenData?.user_email || '',
        telephone: '',
        adresse_proprietaire: citizenData?.citizen_adress || '',
        contact_proprietaire: userData?.user_phone || '',
        email_proprietaire: userData?.user_email || '',
        age: '',
        id_mandataire: currentUserId || id_citizen,
      };

      setFormData((prev) => ({ ...prev, ...formattedData }));
      setUserDataLoaded(true);
    } catch (error) {
      console.error(
        "Erreur lors du chargement des données citoyen :",
        error
      );

      const fallbackData = {
        civilite: 'M',
        nom: '',
        prenoms: '',
        cinPasseport: '',
        fonction: 'Particulier',
        nationalite: 'Malagasy',
        adresse: '',
        telephone: '',
        adresse_proprietaire: '',
        contact_proprietaire: '',
        email_proprietaire: '',
        age: '',
        id_mandataire: currentUserId || id_citizen,
      };

      setFormData((prev) => ({ ...prev, ...fallbackData }));
      setUserDataLoaded(true);
    } finally {
      setIsLoadingUserData(false);
    }
  }, [isLoadingUserData, userDataLoaded, id_citizen, currentUserId, userData?.user_phone, userData?.user_email, setFormData]);

  useEffect(() => {
    const shouldAutoFill =
      statutProprietaire === 'particulier' &&
      qualiteDemandeur === 'proprietaire' &&
      !userDataLoaded &&
      !isLoadingUserData;
    if (shouldAutoFill) {
      loadUserData();
    }
  }, [
    statutProprietaire,
    qualiteDemandeur,
    userDataLoaded,
    isLoadingUserData,
    loadUserData,
  ]);

  // ============================================================
  // VALIDATION DU FORMULAIRE
  // ============================================================

  const validatePersonalForm = useCallback(() => {
    if (statutProprietaire === 'particulier') {
      if (qualiteDemandeur === 'proprietaire') {
        return formData.civilite && formData.nom && formData.prenoms && formData.cinPasseport && formData.nationalite;
      } else if (qualiteDemandeur === 'mandataire') {
        return (
          formData.civilite && formData.nom && formData.prenoms && formData.cinPasseport && formData.nationalite &&
          (formData.civilite2 || true) &&
          (formData.nom_demandaire || formData.nom2) &&
          (formData.prenom_mandataire || formData.prenoms2) &&
          (formData.cin_passeport_demandaire || formData.cinPasseport2)
        );
      }
    } else if (statutProprietaire === 'personne_morale' || statutProprietaire === 'personne-morale') {
      return (
        formData.raisonSociale && formData.carteStatistique && formData.civiliteRepresentant &&
        formData.nomRepresentant && formData.prenomsRepresentant && formData.cinPasseportRepresentant
      );
    }

    if (statutProprietaire === "personne_morale") {
      return (
        formData.raisonSociale &&
        formData.carteStatistique &&
        formData.civiliteRepresentant &&
        formData.nomRepresentant &&
        formData.prenomsRepresentant &&
        formData.cinPasseportRepresentant
      );
    }

    return false;
  }, [
    statutProprietaire,
    qualiteDemandeur,
    formData,
  ]);

  // ============================================================
  // NAVIGATION
  // ============================================================

  const handleNext = () => {
    switch (currentStep) {
      case 1:
        // Étape 1 = Identité terrain : uniquement si terrain vérifié / disponible
        if (terrainVerified) {
          setCurrentStep(currentStep + 1);
        }
        break;

      case 2:
        // Étape 2 = Choix implantation
        if (selectedRegion && selectedCommune) {
          setCurrentStep(currentStep + 1);
        }
        break;

      case 3:
        // Étape 3 = Renseignement demandeur
        if (validatePersonalForm()) {
          setCurrentStep(currentStep + 1);
        }
        break;

      case 4:
      case 5:
        setCurrentStep(currentStep + 1);
        break;

      default:
        break;
    }
  };

  const handleStepClick = (stepNumber) => {
    // Empêcher d'aller aux étapes suivantes si le terrain n'est pas vérifié
    if (stepNumber > 1 && !terrainVerified) {
      return;
    }
    setCurrentStep(stepNumber);
  };

  // ============================================================
  // UPLOAD FICHIER
  // ============================================================

  const handleFileUpload = async (file) => {
    try {
      const result = await uploadFile(file);
      setSubmitMessage('Fichier uploadé avec succès!');
      setTimeout(() => setSubmitMessage(''), 3000);
      return result;

    } catch (error) {
      console.error(
        "Erreur lors de l'upload :",
        error
      );

      setSubmitMessage(
        `Erreur lors de l'upload du fichier : ${
          error.message
        }`
      );

      throw error;
    }
  };

  const sendSubmissionNotifications = async (reference) => {
    const applicantEmail = userData?.user_email || formData.email_proprietaire;
    const fullName =
      `${formData.prenoms || ""} ${formData.nom || ""}`.trim() || "un citoyen";

    const emailTask = applicantEmail
      ? notificationService.sendNotif({
          to: applicantEmail,
          ...buildConfirmationEmail({ reference }),
        })
      : Promise.reject(new Error("Aucune adresse email pour le demandeur"));

    // Notifie TOUS les Service Technique de la commune (plus un seul admin)
    const processorTask = notifyServiceTechniqueOnSubmission({
      message: buildProcessorMessage(fullName, reference),
      domain: "alignement",
      dossierId: reference,
      authorId: id_citizen,
    });

    const [emailResult, processorResult] = await Promise.allSettled([
      emailTask,
      processorTask,
    ]);

    return {
      emailSent: emailResult.status === "fulfilled",
      processorNotified:
        processorResult.status === "fulfilled" &&
        (processorResult.value?.notified || 0) > 0,
    };
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitMessage('');

    try {
      const baseTerrainData = {
        adresse: formData.adresse || 'Adresse par défaut',
        superficie: parseFloat(formData.superficie) || 0,
        longitude: formData.longitude ? parseFloat(formData.longitude) : 0,
        latitude: formData.latitude ? parseFloat(formData.latitude) : 0,
        statut_terrain: statutTerrain,
      };

      const terrainData = { ...baseTerrainData };

      if (statutTerrain === 'titre') {
        terrainData.num_titre = formData.num_titre || 'TITRE-' + Date.now();
        terrainData.nom_proprietaire = formData.nom_proprietaire || 'Propriétaire';
        terrainData.num_parcelle = formData.num_parcelle || 'PARC-' + Date.now();
        terrainData.section_dite = formData.section_dite || 'Section';
        terrainData.canton = formData.canton || 'Canton';
        terrainData.indice = formData.indice || '';
      } else if (statutTerrain === 'cadastre') {
        terrainData.num_titre = formData.num_titre || 'CADASTRE-' + Date.now();
        terrainData.nom_proprietaire = formData.nom_proprietaire || 'Propriétaire cadastre';
        terrainData.num_parcelle = formData.num_parcelle || 'PARC-' + Date.now();
        terrainData.section_dite = formData.section_dite || 'Section cadastre';
        terrainData.canton = formData.canton || 'Canton';
      } else if (statutTerrain === 'certificat-foncier') {
        terrainData.num_titre = formData.num_titre || 'CERT-FONCIER-' + Date.now();
        terrainData.nom_proprietaire = formData.nom_proprietaire || 'Propriétaire certificat foncier';
        terrainData.num_parcelle = formData.num_parcelle || 'CF-' + Date.now();
        terrainData.section_dite = formData.section_dite || 'Section CF';
        terrainData.canton = formData.canton || 'Canton';
        terrainData.num_karatany = formData.num_karatany || '';
        terrainData.fokotany = formData.fokotany || '';
      }

      const terrainResult = await alignmentService.createTerrain(terrainData);

      if (!terrainResult) {
        console.error('Erreur : terrain non créé ou id_terrain manquant', terrainResult);
        setSubmitMessage('Erreur interne : impossible de créer le terrain.');
        return;
      }

      const certFile = files.find((f) => f.type === 'certificat');
      const planFile = files.find((f) => f.type === 'plan');

      // ID de l'utilisateur connecté enregistré dans id_mandataire
      const activeUserId = authService.getUserId() || id_citizen;

      const alignmentData = {
        id_mandataire: activeUserId,
        status_proprietaire: statutProprietaire || 'particulier',
        qualite_demandeur: qualiteDemandeur || 'proprietaire',
        nif: formData.nif || '000000000000',
        id_cert_sit_jur: certFile ? certFile.name : null,
        id_plan_off: planFile ? planFile.name : null,
        id_terrain: terrainResult?.id_terrain ?? terrainResult?.data?.id_terrain ?? formData.id_terrain,
        nom_demandaire: qualiteDemandeur === 'mandataire' ? (formData.nom_demandaire || formData.nom2 || ' ') : (formData.nom || ' '),
        prenom_mandataire: qualiteDemandeur === 'mandataire' ? (formData.prenom_mandataire || formData.prenoms2 || ' ') : (formData.prenoms || ' '),
        cin_passeport_demandaire: qualiteDemandeur === 'mandataire' ? (formData.cin_passeport_demandaire || formData.cinPasseport2 || ' ') : (formData.cinPasseport || ' '),
      };

      const alignmentResult = await alignmentService.createAlignment(alignmentData);

      const { emailSent } = await sendSubmissionNotifications(
        getAlignmentReference(alignmentResult)
      );

      // Pas d'alert() navigateur, pas de message en haut de page
      setSubmitMessage("");

      console.log(
        "Alignement créé :",
        alignmentResult
      );

      if (!alignmentResult) {
        throw new Error(
          "Impossible de créer l'alignement."
        );
      }

      // ========================================================
      // 9. SWEETALERT SUCCÈS
      // ========================================================

      setSubmitMessage("");

      Swal.fire({
        icon: "success",
        title: "Soumission réussie",
        text: "Votre dossier a été créé avec succès.",
        confirmButtonText: "OK",
        confirmButtonColor: "#2563eb",

        width: "360px",
        padding: "1.2rem",

        allowOutsideClick: false,
        allowEscapeKey: false,
      }).then(() => {
        setCurrentStep(1);

        clearFiles();
        setSubmitMessage('');
        navigate('/alignement-list');
      }, 3000);
    } catch (error) {

      // ========================================================
      // ERREUR DE SOUMISSION
      // ========================================================

      console.error(
        "Erreur lors de la soumission :",
        error
      );

      setSubmitMessage("");

      Swal.fire({
        icon: "error",
        title: "Soumission échouée",
        text: "Impossible de soumettre votre dossier. Veuillez réessayer.",
        confirmButtonText: "Fermer",
        confirmButtonColor: "#dc2626",

        width: "360px",
        padding: "1.2rem",

        allowOutsideClick: true,
        allowEscapeKey: true,
      });

    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================
  // RESET DES DONNÉES
  // ============================================================

  const resetFormData = () => {
    const shouldPreserveData = statutProprietaire === 'particulier' && qualiteDemandeur === 'proprietaire';
    if (!shouldPreserveData) {
      updateFormData({
        civilite: '', nom: '', prenoms: '', cinPasseport: '', fonction: '', nationalite: '',
        raisonSociale: '', carteStatistique: '', nif: '', civiliteRepresentant: '', nomRepresentant: '',
        prenomsRepresentant: '', adresseRepresentant: '', cinPasseportRepresentant: '',
        civilite2: '', nom2: '', prenoms2: '', cinPasseport2: '', fonction2: '', nationalite2: '', age: '', age2: '',
        nom_demandaire: '', prenom_mandataire: '', cin_passeport_demandaire: '', fonction_demandaire: '',
        nationalite_demandaire: '', age_demandaire: '',
        id_mandataire: authService.getUserId() || id_citizen,
      });

      setUserDataLoaded(false);
    }
  };

  // ============================================================
  // ÉTAPES
  // ============================================================

  const steps = [
    { number: 1, title: 'Identité du Terrain', active: true },
    { number: 2, title: 'Choix d\'implantation', active: false },
    { number: 3, title: 'Renseignement du Demandeur', active: false },
    { number: 4, title: 'Coordonnées du propriétaire', active: false },
    { number: 5, title: 'Documents administratifs', active: false },
    { number: 6, title: 'Récapitulatif & Paiement', active: false },
  ];

  // ============================================================
  // AFFICHAGE
  // ============================================================

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
      <AppSidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isMobile={isMobile}
      />

      {isMobile && isSidebarOpen && (
        <div
          onClick={toggleSidebar}
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
        />
      )}

      <div className="lg:ml-64 flex-1 min-w-0 flex flex-col">
        <HeaderDashboard
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
          isMobile={isMobile}
        />

        <main className="flex-1 pt-[72px]">
          <div className="px-4 sm:px-8 lg:px-10 py-5 space-y-4">
            {/* ——— En-tête compact + Quitter le parcours ——— */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
                {t('alignment.soumettre_dossier')}
              </h1>

              <button
                type="button"
                onClick={() => navigate('/dashboard')}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs sm:text-sm font-medium border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-gray-500" />
                <span>Quitter le parcours</span>
              </button>
            </div>

            {/* ——— Barre d'étapes (Stepper) ——— */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 px-4 sm:px-6 py-4">
              <ol className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                {steps.map((step, index) => {
                  const isCurrent = currentStep === step.number;
                  const isCompleted = currentStep > step.number;
                  const isClickable = step.number === 1 || terrainVerified;

                  return (
                    <li key={step.number} className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStepClick(step.number)}
                        disabled={!isClickable}
                        className={`flex items-center gap-2.5 text-left transition-all ${
                          isClickable ? "cursor-pointer" : "cursor-not-allowed opacity-50"
                        }`}
                      >
                        <span
                          className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-sm sm:text-base font-bold shrink-0 transition-all ${
                            isCurrent
                              ? "bg-[#269745] text-white shadow-md"
                              : isCompleted
                              ? "bg-emerald-100 dark:bg-emerald-900/50 text-[#269745] dark:text-emerald-400 border-2 border-[#269745]"
                             : "bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500 border-2 border-gray-200 dark:border-gray-600"
                          }`}
                        >
                          {isCompleted ? <Check className="w-4 h-4 sm:w-5 sm:h-5" /> : step.number}
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-medium ${
                            isCurrent
                              ? "text-gray-900 dark:text-white font-semibold"
                              : isCompleted
                              ? "text-[#269745] dark:text-emerald-400"
                              : "text-gray-500 dark:text-gray-400"
                          }`}
                        >
                          {step.title}
                        </span>
                      </button>

                      {index < steps.length - 1 && (
                        <span className="hidden sm:inline-block w-6 h-px bg-gray-300 dark:bg-gray-600 ml-1" />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>

            {/* ——— Carte du formulaire ——— */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 p-5 sm:p-6">
              <div className="max-w-3xl">
                {/* MESSAGE */}
                <MessageDisplay submitMessage={submitMessage} />

                {/* ÉTAPE 1 — Identité du terrain */}
                {currentStep === 1 && (
                  <Step4Terrain
                    statutTerrain={statutTerrain}
                    setStatutTerrain={setStatutTerrain}
                    formData={formData}
                    setFormData={setFormData}
                    handleInputChange={handleInputChange}
                    terrainVerified={terrainVerified}
                    setTerrainVerified={setTerrainVerified}
                    selectedTerrainId={selectedParcelleId}
                    setSelectedTerrainId={setSelectedParcelleId}
                    selectedTerrain={selectedParcelle}
                    setSelectedTerrain={setSelectedParcelle}
                  />
                )}

                {/* ÉTAPE 2 — Choix d'implantation */}
                {currentStep === 2 && (
                  <Step1Implantation
                    parcelle={selectedParcelle}
                    implantation={implantation}
                    selectedRegion={selectedRegion}
                    selectedCommune={selectedCommune}
                    setSelectedRegion={setSelectedRegion}
                    setSelectedCommune={setSelectedCommune}
                  />
                )}

                {/* ÉTAPE 3 — Renseignement demandeur */}
                {currentStep === 3 && (
                  <Step2Demandeur
                    statutProprietaire={statutProprietaire}
                    setStatutProprietaire={setStatutProprietaire}
                    qualiteDemandeur={qualiteDemandeur}
                    setQualiteDemandeur={setQualiteDemandeur}
                    formData={formData}
                    handleInputChange={handleInputChange}
                    isLoadingUserData={isLoadingUserData}
                    userDataLoaded={userDataLoaded}
                    resetFormData={resetFormData}
                    loadUserData={loadUserData}
                  />
                )}

                {/* ÉTAPE 4 — Coordonnées propriétaire */}
                {currentStep === 4 && (
                  <Step3Proprietaire
                    formData={formData}
                    handleInputChange={handleInputChange}
                  />
                )}

                {/* ÉTAPE 5 — Documents administratifs */}
                {currentStep === 5 && (
                  <Step6Documents
                    files={files}
                    isUploadingFile={isUploadingFile}
                    fileInputRef={fileInputRef}
                    handleFileUpload={handleFileUpload}
                    setFiles={setFiles}
                  />
                )}

                {/* ÉTAPE 6 — Récapitulatif & Paiement */}
                {currentStep === 6 && (
                  <Step7Recapitulatif
                    formData={formData}
                    files={files}
                    statutTerrain={statutTerrain}
                    statutProprietaire={statutProprietaire}
                    qualiteDemandeur={qualiteDemandeur}
                    selectedRegion={selectedRegion}
                    selectedCommune={selectedCommune}
                    setCurrentStep={setCurrentStep}
                  />
                )}

                {/* BOUTONS DE NAVIGATION */}
                <NavigationButtons
                  currentStep={currentStep}
                  setCurrentStep={setCurrentStep}
                  handleNext={handleNext}
                  handleSubmit={handleSubmit}
                  isSubmitting={isSubmitting}
                  selectedRegion={selectedRegion}
                  selectedCommune={selectedCommune}
                  terrainVerified={terrainVerified}
                />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Allignement;