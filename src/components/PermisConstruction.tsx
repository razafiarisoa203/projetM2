// components/PermisConstruction.jsx
import { useEffect, useState } from 'react';
import { steps } from './PermisConst/stepsConfig';
import { sidebarItems } from './PermisConst/sidebarItemsConfig';
import { validateField } from './PermisConst/validation';
import MaterialIcon from './PermisConst/MaterialIcon';
import PermisSidebar from './PermisConst/PermisSidebar';
import DynamicPieceManager from './PermisConst/DynamicPieceManager';
import InputField from './PermisConst/InputField';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { constructionService } from '../services/api/constructionSercvice';
import { useFileUpload } from '../hooks/useFileUpload';
import { toast } from 'react-toastify';
import { alignmentService } from '../services/api/alignmentService';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import AppSidebar from './Sidebar';
import HeaderDashboard from './HeaderDashboard';
import Swal from "sweetalert2";

// === Notifications ===
import { notificationService } from '../services/api/notificationService';
import { authService } from '../services/api/authService';
import {
  buildConfirmationEmail,
  buildProcessorMessage,
  getConstructionReference,
} from '../utils/constructionNotifications';
import { notifyServiceTechniqueOnSubmission } from "../services/api/communeNotificationService";
import { citoyenService } from "../services/api/citoyenService";
import { buildAutofillFromAlignment } from "../utils/permisAutofill";

const PermisConstruction = () => {
  const navigate = useNavigate(); // Initialisation de la navigation
  const [currentStep, setCurrentStep] = useState(1);
  const [currentSection, setCurrentSection] = useState(1);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [completedSections, setCompletedSections] = useState({});
  const [errors, setErrors] = useState({});
  const [pieces, setPieces] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(typeof window !== 'undefined' ? window.innerWidth < 1024 : false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };


  const {
    files,
    uploadedPieceJointes,
    isUploadingFile,
    fileInputRef,
    handleFileChange,
    uploadFile,
    removeFile,
    removeUploadedFile,
    clearFiles
  } = useFileUpload();

  const [uploadedFiles, setUploadedFiles] = useState({
    planTerrain: [],
    droitPropriete: [],
    planLimiteTerrain: [],
    planMasse: [],
    planFacade: []
  });

  // Charger les données sauvegardées
  useEffect(() => {
    const saved = localStorage.getItem('permis_construction_data');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setFormData(parsed.formData || {});
        setCompletedSections(parsed.completedSections || {});
        setCurrentStep(parsed.currentStep || 1);
        setCurrentSection(parsed.currentSection || 1);
        setUploadedFiles(parsed.uploadedFiles || {
          planTerrain: [],
          droitPropriete: [],
          planLimiteTerrain: [],
          planMasse: [],
          planFacade: []
        });
        setPieces(parsed.pieces || []);
      } catch (error) {
        console.error('Erreur lors du chargement des données sauvegardées:', error);
      }
    }
  }, []);

  // Sauvegarder les données automatiquement
  useEffect(() => {
    const dataToSave = {
      formData,
      completedSections,
      currentStep,
      currentSection,
      uploadedFiles,
      pieces,
      lastSaved: new Date().toISOString()
    };
    
    try {
      localStorage.setItem('permis_construction_data', JSON.stringify(dataToSave));
    } catch (error) {
      console.error('Erreur lors de la sauvegarde des données:', error);
    }
  }, [formData, completedSections, currentStep, currentSection, uploadedFiles, pieces]);

  // Préremplir les renseignements du propriétaire depuis le compte connecté
  useEffect(() => {
    let isMounted = true;

    const loadOwnerInformation = async () => {
      try {
        const profile = await authService.getUserProfile();
        const cachedProfile = authService.getUserInfo();

        if (profile) {
          authService.setUserProfile(
            profile?.data?.user ||
            profile?.user ||
            profile?.data ||
            profile
          );
        }

        const profileSources = [
          profile,
          profile?.user,
          profile?.data,
          profile?.data?.user,
          profile?.citizen,
          cachedProfile,
        ].filter(Boolean);

        const resolvedProfile = Object.assign(
          {},
          ...profileSources,
        );

        let citizen =
          profile?.citizen ||
          profile?.data?.citizen ||
          profile?.user?.citizen ||
          resolvedProfile?.citizen ||
          resolvedProfile?.citizenData ||
          {};

        const citizenId =
          resolvedProfile?.id_citizen ||
          resolvedProfile?.citizen_id ||
          resolvedProfile?.citizen?.id_citizen ||
          profile?.id_citizen ||
          profile?.citizen_id ||
          profile?.citizen?.id_citizen ||
          cachedProfile?.id_citizen ||
          cachedProfile?.citizen_id;

        if (citizenId) {
          try {
            const citizenResponse = await citoyenService.getCitizenData(citizenId);
            const directCitizen =
              citizenResponse?.citizen ||
              citizenResponse?.data?.citizen ||
              citizenResponse?.data?.data?.citizen ||
              citizenResponse?.data ||
              citizenResponse ||
              {};

            citizen = { ...citizen, ...directCitizen };
          } catch (error) {
            console.warn('Impossible de charger les données citoyennes complémentaires:', error);
          }
        }

        const tokenUser = (authService.decodedToken() || {}) as Record<string, any>;

        const normalizedText = (value: unknown) =>
          String(value ?? '').trim();

        const findProfileValue = (
          sources: unknown[],
          aliases: string[],
        ): string => {
          const visited = new Set<unknown>();
          const phoneKeyPattern = /(phone|telephone|mobile|tel|contact)/i;

          const search = (value: unknown): string => {
            if (!value || typeof value !== 'object' || visited.has(value)) {
              return '';
            }

            visited.add(value);

            if (Array.isArray(value)) {
              for (const item of value) {
                const found = search(item);
                if (found) return found;
              }
              return '';
            }

            const record = value as Record<string, unknown>;

            for (const alias of aliases) {
              if (Object.prototype.hasOwnProperty.call(record, alias)) {
                const found = normalizedText(record[alias]);
                if (found) return found;
              }

              const matchingKey = Object.keys(record).find(
                (key) => key.toLowerCase() === alias.toLowerCase()
              );
              if (matchingKey) {
                const found = normalizedText(record[matchingKey]);
                if (found) return found;
              }
            }

            const phoneKey = Object.keys(record).find((key) =>
              phoneKeyPattern.test(key)
            );
            if (phoneKey) {
              const found = normalizedText(record[phoneKey]);
              if (found) return found;
            }

            for (const nestedValue of Object.values(record)) {
              const found = search(nestedValue);
              if (found) return found;
            }

            return '';
          };

          for (const source of sources) {
            const found = search(source);
            if (found) return found;
          }

          return '';
        };

        const accountPhoneNumber = findProfileValue(
          [cachedProfile, tokenUser, profile],
          [
            'user_phone',
            'phone_number',
            'phone',
            'telephone',
            'telephone_contact',
            'telephoneContact',
            'contact',
            'contact_proprietaire',
            'tel',
            'mobile',
            'mobile_phone',
          ],
        );

        const citizenPhoneNumber = findProfileValue(
          [citizen],
          [
            'citizen_phone',
            'citizen_telephone',
            'citizen_tel',
            'citizen_phone_number',
            'citizen_mobile',
            'user_phone',
            'phone_number',
            'phone',
            'telephone',
            'tel',
            'mobile',
          ],
        );

        const phoneNumber = accountPhoneNumber || citizenPhoneNumber;

        console.info('[PermisConstruction] Préremplissage téléphone:', {
          phoneNumber,
          profile,
          cachedProfile,
          citizen,
        });

        const civilite =
          citizen?.civilite ||
          citizen?.citizen_civilite ||
          citizen?.sexe ||
          resolvedProfile?.civilite ||
          resolvedProfile?.sexe ||
          resolvedProfile?.gender ||
          '';

        const nomComplet =
          citizen?.nomComplet ||
          citizen?.nom_complet ||
          [citizen?.citizen_name, citizen?.citizen_lastname]
            .filter(Boolean)
            .join(' ') ||
          [resolvedProfile?.prenom, resolvedProfile?.nom]
            .filter(Boolean)
            .join(' ') ||
          resolvedProfile?.nomComplet ||
          resolvedProfile?.nom_complet ||
          resolvedProfile?.name ||
          resolvedProfile?.user_pseudo ||
          '';

        const ownerData = {
          civiliteProprietaire:
            civilite === 'Madame' || civilite === 'Monsieur'
              ? civilite
              : '',
          nomProprietaire: nomComplet,
          telProprietaire: String(phoneNumber),
          emailProprietaire:
            citizen?.citizen_email ||
            citizen?.email ||
            resolvedProfile?.user_email ||
            resolvedProfile?.email ||
            resolvedProfile?.mail ||
            '',
          cinProprietaire:
            citizen?.citizen_national_card_number ||
            citizen?.cin ||
            citizen?.CIN ||
            resolvedProfile?.citizen_national_card_number ||
            resolvedProfile?.cin ||
            resolvedProfile?.CIN ||
            '',
          adresseProprietaire:
            citizen?.citizen_adress ||
            citizen?.adresse ||
            citizen?.address ||
            resolvedProfile?.citizen_adress ||
            resolvedProfile?.adresse ||
            resolvedProfile?.address ||
            '',
        };

        if (isMounted) {
          setFormData((prev) => {
            const merged = { ...prev };

            Object.entries(ownerData).forEach(([fieldName, value]) => {
              if (fieldName === 'telProprietaire' && phoneNumber) {
                merged[fieldName] = String(phoneNumber);
              } else if (!String(merged[fieldName] ?? '').trim() && value) {
                merged[fieldName] = value;
              }
            });

            return merged;
          });
        }
      } catch (error) {
        console.error('Erreur lors du chargement des renseignements du propriétaire:', error);
      }
    };

    loadOwnerInformation();

    return () => {
      isMounted = false;
    };
  }, []);

  const isFieldVisible = (field) => {
    if (!field.showWhen) return true;

    const { field: sourceName, value: sourceValue, values } = field.showWhen;
    const currentValue = formData[sourceName];

    if (values) {
      return values.includes(currentValue);
    }

    return currentValue === sourceValue;
  };

  const handleChange = (name) => (e) => {
    const value = e.target ? e.target.value : e;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: null }));
  };

  const handleStepChange = (stepId) => {
    if (stepId === currentStep) {
      return;
    }

    if (stepId < currentStep) {
      setCurrentStep(stepId);
      setCurrentSection(1);
      return;
    }

    for (let step = 1; step < stepId; step += 1) {
      const stepSections = sidebarItems[step] || [];
      const stepIncomplete = stepSections.some(
        (section) => !completedSections[`${step}-${section.id}`]
      );

      if (stepIncomplete) {
        toast.warning(`Complétez toutes les sections obligatoires de l’étape ${step}.`);
        setCurrentStep(step);
        setCurrentSection(
          stepSections.find(
            (section) => !completedSections[`${step}-${section.id}`]
          )?.id || 1
        );
        return;
      }
    }

    setCurrentStep(stepId);
    setCurrentSection(1);
  };

  const handleFileUpload = async (fileType, file) => {
    try {
      const uploadedFile = await uploadFile(file);
      
      setUploadedFiles(prev => ({
        ...prev,
        [fileType]: [...prev[fileType], {
          ...uploadedFile,
          fileType: fileType,
          uploadDate: new Date().toISOString()
        }]
      }));

      return uploadedFile;
    } catch (error) {
      console.error(`Erreur lors de l'upload du fichier ${fileType}:`, error);
      throw error;
    }
  };

  const handleFileRemove = (fileType, index) => {
    setUploadedFiles(prev => {
      const updatedFiles = [...prev[fileType]];
      updatedFiles.splice(index, 1);
      return { ...prev, [fileType]: updatedFiles };
    });
  };

  const handleVerifyAlignementExiste = async (referenceAlignement) => {
    const ref = String(referenceAlignement || "").trim();
    if (!ref) return null;

    try {
      const alignmentData = await alignmentService.getConstructionByReference(ref);
      // Accepter toute réponse objet exploitable (référence normalisée côté service)
      if (alignmentData && typeof alignmentData === "object") {
        const hasId =
          alignmentData.id_align != null ||
          alignmentData.id != null ||
          alignmentData.referenceAlignement ||
          alignmentData.reference;
        if (hasId) return alignmentData;
      }
      toast.error("⚠️ Aucun alignement trouvé pour cette référence.");
      return null;
    } catch (error) {
      console.error("Erreur lors de la vérification de l'alignement :", error);
      if (error.response?.status === 404) {
        toast.error("⚠️ Aucun alignement trouvé pour cette référence.");
      } else {
        toast.error("❌ Erreur serveur lors de la vérification de l'alignement.");
      }
      return null;
    }
  };

  const handleFileSelect = async (fileType, selectedFiles) => {
    for (const file of selectedFiles) {
      try {
        await handleFileUpload(fileType, file);
      } catch (error) {
        console.error(`Erreur lors de l'upload du fichier ${file.name}:`, error);
      }
    }
  };

  const handleVerifyConstructionExiste = async (referenceAlignement) => {
    const ref = String(referenceAlignement || "").trim();
    if (!ref) return null;

    try {
      // 404 côté API = aucune construction liée → null (référence encore libre)
      const constructionData =
        await constructionService.getConstructionByReferenceAlignement(ref);

      if (!constructionData) return null;

      toast.warning(
        "⚠️ Cette référence d'alignement est déjà utilisée pour un permis de construction."
      );
      return constructionData;
    } catch (error) {
      // Ne pas bloquer le parcours sur une erreur réseau non 404
      console.error("Erreur lors de la vérification de la construction:", error);
      return null;
    }
  };

  const validateCurrentSection = () => {
    const section = getCurrentSection();
    if (!section) return true;

    const newErrors = {};
    let valid = true;

    if (section.fields) {
      section.fields.forEach(field => {
        // Champs hidden = gérés en statique côté API, pas de validation UI
        if (field.hidden) return;
        if (field.required && isFieldVisible(field)) {
          const err = validateField(field.name, formData[field.name], field);
          if (err) {
            newErrors[field.name] = err;
            valid = false;
          }
        }
      });
    }

    if (section.files) {
      section.files.forEach(file => {
        if (file.required && (!uploadedFiles[file.name] || uploadedFiles[file.name].length === 0)) {
          newErrors[file.name] = 'Ce document est obligatoire';
          valid = false;
        }
      });
    }

    setErrors(newErrors);
    if (!valid) {
      toast.warning('Veuillez remplir les champs obligatoires avant de continuer.');
      const firstName = Object.keys(newErrors)[0];
      setTimeout(() => {
        try {
          const el =
            document.getElementById(firstName) ||
            document.querySelector(`[name="${firstName}"]`);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {
          /* pas de scroll */
        }
      }, 50);
    }
    return valid;
  };

  // Validation à la sortie du champ (message « Ce champ est obligatoire » immédiat)
  const handleBlur = (field) => () => {
    if (field.hidden || !isFieldVisible(field)) return;
    const err = validateField(field.name, formData[field.name], field);
    setErrors(prev => ({ ...prev, [field.name]: err }));
  };

  const sendSubmissionNotifications = async (reference) => {
    const userData = authService.getUserInfo();
    const id_citizen =
      userData?.id_citizen || userData?.id || authService.getUserId();

    const applicantEmail =
      userData?.user_email || formData.emailProprietaire || formData.email;

    const fullName =
      formData.nomProprietaire ||
      `${formData.prenoms || ""} ${formData.nom || ""}`.trim() ||
      "un citoyen";

    const emailTask = applicantEmail
      ? notificationService.sendNotif({
          to: applicantEmail,
          ...buildConfirmationEmail({ reference }),
        })
      : Promise.reject(new Error("Aucune adresse email pour le demandeur"));

    const processorTask = notifyServiceTechniqueOnSubmission({
      message: buildProcessorMessage(fullName, reference),
      domain: "construction",
      dossierId: reference,
      authorId: id_citizen,
    });

    const [emailResult, processorResult] = await Promise.allSettled([
      emailTask,
      processorTask,
    ]);

    return {
      emailTo: applicantEmail || '',
      emailSent: emailResult.status === "fulfilled",
      processorNotified:
        processorResult.status === "fulfilled" &&
        (processorResult.value?.notified || 0) > 0,
    };
  };

  /** Message d'erreur lisible (vraie cause renvoyée par le serveur / la validation) */
  const describeSubmissionError = (error) => {
    const fieldLabels = {
      nomProprietaire: 'Nom du propriétaire',
      cinProprietaire: 'CIN',
      natureTravaux: 'Nature des travaux',
      typeAffectation: "Type d'affectation",
    };
    const serverData = error?.response?.data;
    let message = '';
    if (serverData?.message) message = String(serverData.message);
    else if (serverData?.errors && typeof serverData.errors === 'object')
      message = Object.values(serverData.errors).join(', ');
    else if (error?.response) message = `Erreur du serveur (code ${error.response.status}).`;
    else if (error?.request)
      message = 'Impossible de contacter le serveur. Vérifiez votre connexion internet.';
    else message = error?.message || 'Erreur inconnue.';
    Object.entries(fieldLabels).forEach(([k, label]) => {
      message = message.split(k).join(label);
    });
    return message;
  };

  const resetFormAfterSubmission = () => {
    setFormData({});
    setCompletedSections({});
    setUploadedFiles({
      planTerrain: [],
      droitPropriete: [],
      planLimiteTerrain: [],
      planMasse: [],
      planFacade: [],
    });
    setPieces([]);
    setCurrentStep(1);
    setCurrentSection(1);
    setErrors({});
  };

  const escapeHtml = (v) =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  /** Pop-up de résultat, même présentation que l'alignement (SweetAlert) avec l'état réel */
  const showSubmissionPopup = async (outcome) => {
    const line = (ok, text) =>
      `<div style="display:flex;gap:8px;align-items:flex-start;text-align:left;font-size:13px;margin:5px 0">
         <span style="color:${ok ? '#16a34a' : '#dc2626'};font-weight:700">${ok ? '✔' : '✖'}</span>
         <span>${text}</span>
       </div>`;

    if (outcome.saved) {
      const refBlock = outcome.reference
        ? `<div style="background:#f3f4f6;border-radius:8px;padding:8px;margin:10px 0">
             <div style="font-size:12px;color:#6b7280">Numéro de référence</div>
             <div style="font-family:monospace;font-weight:700;font-size:15px">${escapeHtml(outcome.reference)}</div>
           </div>`
        : `<div style="font-size:12px;color:#6b7280;margin:8px 0">Retrouvez votre dossier dans « Permis de construction ».</div>`;
      const mailLine = outcome.emailSent
        ? line(true, `E-mail de confirmation envoyé${outcome.emailTo ? ` à ${escapeHtml(outcome.emailTo)}` : ''}`)
        : line(false, "E-mail de confirmation non envoyé");
      const techLine = outcome.processorNotified
        ? line(true, 'Service technique de la commune notifié')
        : line(false, "Service technique non notifié (il verra le dossier dans sa liste)");

      await Swal.fire({
        icon: 'success',
        title: 'Soumission réussie',
        html: `<div style="font-size:14px;color:#374151">Votre dossier a été enregistré.</div>
               ${refBlock}${line(true, 'Dossier enregistré dans le système')}${mailLine}${techLine}`,
        confirmButtonText: 'OK',
        confirmButtonColor: '#2563eb',
        width: '360px',
        padding: '1.2rem',
        allowOutsideClick: false,
        allowEscapeKey: false,
      });
      resetFormAfterSubmission();
      navigate('/permis-list');
      return;
    }

    await Swal.fire({
      icon: 'error',
      title: 'Soumission échouée',
      html: `<div style="font-size:14px;color:#374151;margin-bottom:8px">Votre dossier n'a pas été enregistré.</div>
             ${line(false, escapeHtml(outcome.errorMessage))}
             <div style="font-size:12px;color:#6b7280;margin-top:10px">Vos informations sont conservées : corrigez puis réessayez.</div>`,
      confirmButtonText: 'Fermer',
      confirmButtonColor: '#dc2626',
      width: '360px',
      padding: '1.2rem',
      allowOutsideClick: true,
      allowEscapeKey: true,
    });
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    let outcome;
    try {
      setIsSubmitting(true);

      const permisData = {
        formData,
        pieces: pieces.filter(piece =>
          piece.destination || piece.niveau || piece.surface
        ),
        uploadedFiles
      };

      const result = await constructionService.submitPermisConstruction(permisData);

      // Réponse JSend « fail / error » = dossier NON enregistré
      const serverStatus = String(result?.status ?? '').toLowerCase();
      if (serverStatus === 'fail' || serverStatus === 'error') {
        throw new Error(result?.message || 'Le serveur a refusé le dossier.');
      }

      const reference = getConstructionReference(result);
      const notif = await sendSubmissionNotifications(reference);

      try {
        localStorage.setItem('permis_construction_data_final', JSON.stringify({
          ...permisData,
          submittedAt: new Date().toISOString(),
          reference,
          serverResponse: result,
          emailSent: notif.emailSent
        }));
        localStorage.removeItem('permis_construction_data');
      } catch {
        /* stockage indisponible : sans conséquence */
      }

      outcome = { saved: true, reference, ...notif };
    } catch (error) {
      console.error('Erreur lors de la soumission:', error);
      outcome = { saved: false, errorMessage: describeSubmissionError(error) };
    } finally {
      setIsSubmitting(false);
    }
    await showSubmissionPopup(outcome);
  };

  const getVisibleSections = (stepId = currentStep) =>
    (sidebarItems[stepId] || []).filter((s) => !s.hidden);

  const getNextVisibleSection = (stepId, sectionId) => {
    const visible = getVisibleSections(stepId);
    const idx = visible.findIndex((s) => s.id === sectionId);
    if (idx >= 0 && idx < visible.length - 1) return { step: stepId, section: visible[idx + 1].id };
    // next step first visible
    const stepIds = Object.keys(sidebarItems).map(Number).sort((a, b) => a - b);
    const si = stepIds.indexOf(stepId);
    for (let i = si + 1; i < stepIds.length; i++) {
      const vis = getVisibleSections(stepIds[i]);
      if (vis.length) return { step: stepIds[i], section: vis[0].id };
    }
    return null;
  };

  const getPrevVisibleSection = (stepId, sectionId) => {
    const visible = getVisibleSections(stepId);
    const idx = visible.findIndex((s) => s.id === sectionId);
    if (idx > 0) return { step: stepId, section: visible[idx - 1].id };
    const stepIds = Object.keys(sidebarItems).map(Number).sort((a, b) => a - b);
    const si = stepIds.indexOf(stepId);
    for (let i = si - 1; i >= 0; i--) {
      const vis = getVisibleSections(stepIds[i]);
      if (vis.length) return { step: stepIds[i], section: vis[vis.length - 1].id };
    }
    return null;
  };

  const getCurrentSection = () => {
    return sidebarItems[currentStep]?.[currentSection - 1];
  };

  const renderSection = () => {
    const section = getCurrentSection();
    if (!section) return null;

    const commonHeader = (
      <div className="flex items-center space-x-3 mb-8">
        <div className="w-12 h-12 bg-[#269745] bg-opacity-10 rounded-lg flex items-center justify-center">
          <MaterialIcon name={section.icon} size={24} className="text-[#269745]" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{section.title}</h2>
          <p className="text-gray-600">
            {section.files
              ? 'Téléchargez les documents requis (Optionnel)'
              : section.isDynamic
                ? 'Ajoutez les niveaux du projet (Optionnel)'
                : 'Remplissez les informations demandées'}
          </p>
        </div>
      </div>
    );

    if (section.files) {
      return (
        <div className="space-y-6">
          {commonHeader}
          {section.files.map(file => (
            <div key={file.name} className="border rounded-lg p-4 bg-gray-50">
              <label className="block text-gray-700 font-medium mb-3">
                {file.label}
                {file.required && <span className="text-red-500 ml-1">*</span>}
              </label>
              
              <div className="space-y-4">
                <input
                  type="file"
                  onChange={async (e) => {
                    const selectedFiles = Array.from(e.target.files);
                    if (selectedFiles.length > 0) {
                      await handleFileSelect(file.name, selectedFiles);
                    }
                    e.target.value = '';
                  }}
                  accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                  className="block w-full text-sm text-gray-500 border rounded px-3 py-2"
                  multiple
                />

                {uploadedFiles[file.name]?.length > 0 && (
                  <div className="mt-4">
                    <h4 className="font-medium text-gray-700 mb-2">Fichiers uploadés:</h4>
                    <div className="space-y-2">
                      {uploadedFiles[file.name].map((uploadedFile, index) => (
                        <div key={index} className="flex items-center justify-between bg-white p-3 rounded border">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-green-100 rounded flex items-center justify-center">
                              <MaterialIcon name="description" size={16} className="text-green-600" />
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">{uploadedFile.name}</p>
                              <p className="text-sm text-gray-500">
                                {uploadedFile.size ? `${(uploadedFile.size / 1024 / 1024).toFixed(2)} MB` : 'Taille inconnue'} • 
                                {uploadedFile.uploaded ? ' Uploadé' : ' En attente'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleFileRemove(file.name, index)}
                            className="text-red-500 hover:text-red-700 p-1"
                            disabled={isUploadingFile}
                          >
                            <MaterialIcon name="delete" size={20} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (section.isDynamic) {
      return (
        <div className="space-y-6">
          {commonHeader}
          <DynamicPieceManager
            pieces={pieces}
            onPiecesChange={setPieces}
            errors={errors}
          />
          <div className="mb-4 p-4 border rounded-lg bg-gray-50">
            <label className="block text-gray-700 font-medium mb-2">Sous-sol (Optionnel)</label>
            <div className="flex gap-6">
              {['Oui', 'Non'].map(option => (
                <label key={option} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="pieceSousSol"
                    value={option}
                    checked={formData.pieceSousSol === option}
                    onChange={handleChange('pieceSousSol')}
                    className="accent-green-500 w-4 h-4"
                  />
                  <span className="text-gray-700">{option}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        {commonHeader}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {section.fields?.map(field => {
            // Masqués UI (API reçoit des valeurs statiques)
            if (field.hidden) return null;
            if (!isFieldVisible(field)) {
              return null;
            }

            if (field.type === 'radio') {
              return (
                <div key={field.name} className="md:col-span-2 p-4 border rounded-lg bg-gray-50">
                  <label className="block text-gray-700 font-medium mb-3">
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  <div className="flex gap-6 flex-wrap">
                    {field.placeholder.map(option => (
                      <label key={option} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name={field.name}
                          value={option}
                          checked={formData[field.name] === option}
                          onChange={handleChange(field.name)}
                          className="accent-green-500 w-4 h-4"
                        />
                        <span className="text-gray-700">{option}</span>
                      </label>
                    ))}
                  </div>
                  {errors[field.name] && (
                    <p className="text-red-500 text-xs mt-2">{errors[field.name]}</p>
                  )}
                </div>
              );
            }

            return (
              <InputField
                key={field.name}
                label={field.label}
                type={field.type === 'select' ? 'select' : field.type}
                value={formData[field.name] || ''}
                onChange={handleChange(field.name)}
                onBlur={handleBlur(field)}
                placeholder={field.placeholder}
                options={field.options}
                required={field.required}
                error={errors[field.name]}
                inputMode={field.inputMode}
                className="p-4 border rounded-lg bg-gray-50"
              />
            );
          })}
        </div>
      </div>
    );
  };

  const getStepProgress = () => {
    const allVisible = Object.values(sidebarItems).flat().filter((s) => !s.hidden);
    const total = allVisible.length || 1;
    const done = Object.keys(completedSections).filter((key) => {
      const [stepStr, secStr] = key.split('-');
      const stepId = Number(stepStr);
      const secId = Number(secStr);
      const sec = (sidebarItems[stepId] || []).find((s) => s.id === secId);
      return sec && !sec.hidden && completedSections[key];
    }).length;
    return Math.min(100, Math.round((done / total) * 100));
  };

  const handleNext = async () => {
    if (!validateCurrentSection()) {
      return;
    }

    const isInReferenceAlignementSection = currentStep === 1 && currentSection === 2;

    if (isInReferenceAlignementSection) {
      const ref = String(formData.referenceAlignement || "").trim();
      if (!ref) {
        setErrors(prev => ({
          ...prev,
          referenceAlignement: "Ce champ est obligatoire."
        }));
        return;
      }

      // Normaliser la saisie (espaces)
      if (ref !== formData.referenceAlignement) {
        setFormData(prev => ({ ...prev, referenceAlignement: ref }));
      }

      const alignmentData = await handleVerifyAlignementExiste(ref);
      if (!alignmentData) {
        setErrors(prev => ({
          ...prev,
          referenceAlignement: "Aucun alignement trouvé pour cette référence."
        }));
        return;
      }

      const constructionData = await handleVerifyConstructionExiste(ref);
      if (constructionData) {
        setErrors(prev => ({
          ...prev,
          referenceAlignement: "Cette référence d'alignement est déjà utilisée pour un permis de construction."
        }));
        return;
      }

      // Alignement + terrain + topographie (mêmes API que la commune)
      let fullContext = alignmentData;
      const alignId = alignmentData.id_align ?? alignmentData.id;
      if (alignId != null && /^\d+$/.test(String(alignId))) {
        try {
          fullContext = (await alignmentService.getFullDossierForDocuments(alignId)) || alignmentData;
        } catch (e) {
          console.warn('[PermisConstruction] terrain/topographie indisponibles:', e?.message || e);
        }
      }
      const { values: apiValues, idAlign, idMandataire } = buildAutofillFromAlignment(fullContext);

      // Nouvelle référence → les données API remplacent les anciennes ; même référence → on ne
      // touche pas à ce que l'utilisateur a déjà modifié.
      const sameRef = formData._autofillRef === ref;
      const filledNames = Object.keys(apiValues).filter(
        (k) => !sameRef || !String(formData[k] ?? '').trim()
      );

      setFormData(prev => {
        const merged = { ...prev, referenceAlignement: ref, _autofillRef: ref };
        if (idAlign != null) merged.id_align = idAlign;
        if (idMandataire) merged.id_mandataire = idMandataire;
        filledNames.forEach((k) => {
          merged[k] = apiValues[k];
        });
        return merged;
      });
      if (filledNames.length > 0) {
        toast.info('Informations récupérées automatiquement depuis votre alignement (propriétaire et terrain).');
      }
    }

    setCompletedSections(prev => {
      const next = {
        ...prev,
        [`${currentStep}-${currentSection}`]: true,
      };
      // Sections masquées de l'étape courante : considérées complétées (données statiques API)
      (sidebarItems[currentStep] || [])
        .filter((s) => s.hidden)
        .forEach((s) => {
          next[`${currentStep}-${s.id}`] = true;
        });
      return next;
    });

    const visibleHere = getVisibleSections(currentStep);
    const isLastStep = currentStep === steps.length;
    const isLastSection =
      visibleHere.length > 0 &&
      visibleHere[visibleHere.length - 1].id === currentSection;

    if (isLastStep && isLastSection) {
      const allSectionsCompleted = steps.every((step) =>
        (sidebarItems[step.id] || [])
          .filter((section) => !section.hidden)
          .every((section) =>
            section.isDynamic ||
            section.files ||
            completedSections[`${step.id}-${section.id}`] ||
            (step.id === currentStep && section.id === currentSection)
          )
      );

      if (!allSectionsCompleted) {
        toast.warning('Toutes les étapes obligatoires doivent être complétées avant la soumission.');
        return;
      }

      await handleSubmit();
    } else {
      const next = getNextVisibleSection(currentStep, currentSection);
      if (next) {
        setCurrentStep(next.step);
        setCurrentSection(next.section);
      }
    }
  };

  const handlePrevious = () => {
    const prev = getPrevVisibleSection(currentStep, currentSection);
    if (prev) {
      setCurrentStep(prev.step);
      setCurrentSection(prev.section);
    }
  };

  const clearAllData = () => {
    if (window.confirm('Êtes-vous sûr de vouloir effacer toutes les données ? Cette action est irréversible.')) {
      localStorage.removeItem('permis_construction_data');
      localStorage.removeItem('permis_construction_data_final');
      setFormData({});
      setCompletedSections({});
      setUploadedFiles({
        planTerrain: [],
        droitPropriete: [],
        planLimiteTerrain: [],
        planMasse: [],
        planFacade: []
      });
      setPieces([]);
      setCurrentStep(1);
      setCurrentSection(1);
      setErrors({});
    }
  };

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
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
                Demande de Permis de Construction
              </h1>

              <button
                type="button"
                onClick={() => navigate('/dashboard-client')}
                className="inline-flex items-center gap-2 h-9 px-3.5 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs sm:text-sm font-medium border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-gray-500" />
                <span>Quitter le parcours</span>
              </button>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 px-4 sm:px-6 py-4">
              <ol className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                {steps.map((step, index) => {
                  const isCurrent = currentStep === step.id;
                  const isCompleted = currentStep > step.id;
                  return (
                    <li key={step.id} className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStepChange(step.id)}
                        className={`flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors ${
                          isCurrent
                            ? 'bg-[#269745]/10 dark:bg-[#269745]/20'
                            : 'hover:bg-gray-50 dark:hover:bg-gray-700/50'
                        }`}
                      >
                        <span
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold transition-colors ${
                            isCompleted
                              ? 'bg-[#269745] text-white'
                              : isCurrent
                                ? 'bg-[#269745] text-white ring-4 ring-[#269745]/20'
                                : 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400'
                          }`}
                        >
                          {isCompleted ? <Check className="w-4 h-4" /> : step.id}
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-medium max-w-[9rem] sm:max-w-none leading-tight ${
                            isCurrent
                              ? 'text-[#269745]'
                              : isCompleted
                                ? 'text-gray-800 dark:text-gray-200'
                                : 'text-gray-500 dark:text-gray-400'
                          }`}
                        >
                          {step.title}
                        </span>
                      </button>
                      {index < steps.length - 1 && (
                        <div
                          className={`hidden sm:block h-0.5 w-6 lg:w-10 rounded-full ${
                            isCompleted ? 'bg-[#269745]' : 'bg-gray-200 dark:bg-gray-600'
                          }`}
                        />
                      )}
                    </li>
                  );
                })}
              </ol>
              <div className="mt-3 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>Progression globale</span>
                <span className="font-medium text-[#269745]">{getStepProgress()}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#269745] transition-all duration-300"
                  style={{ width: `${getStepProgress()}%` }}
                />
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 overflow-hidden">
              <div className="flex flex-col lg:flex-row min-h-[560px]">
                <PermisSidebar
                  steps={steps}
                  currentStep={currentStep}
                  currentSection={currentSection}
                  sidebarItems={sidebarItems}
                  completedSections={completedSections}
                  onSectionChange={setCurrentSection}
                />

                <div className="flex-1 p-6 lg:p-8">
                  <div className="mb-6">
                    <p className="text-gray-600 dark:text-gray-400 text-sm">
                      Remplissez toutes les sections pour soumettre votre demande
                    </p>
                  </div>

                  {renderSection()}

                  <div className="mt-8 pt-6 border-t border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={handlePrevious}
                      disabled={currentStep === 1 && currentSection === 1}
                      className="inline-flex items-center gap-2 h-10 px-5 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm font-medium border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowBackIcon fontSize="small" />
                      Précédent
                    </button>

                    <div className="text-center text-sm text-gray-600 dark:text-gray-400">
                      <span className="font-medium text-gray-800 dark:text-gray-200">
                        Étape {currentStep} sur {steps.length}
                      </span>
                      <span className="mx-1.5">•</span>
                      <span>
                        Section {getVisibleSections(currentStep).findIndex((s) => s.id === currentSection) + 1} sur {getVisibleSections(currentStep).length || 1}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleNext}
                      disabled={isSubmitting || isUploadingFile}
                      className={`inline-flex items-center gap-2 h-10 px-5 rounded-xl text-sm font-medium text-white transition-colors ${
                        (isSubmitting || isUploadingFile)
                          ? 'bg-gray-400 cursor-not-allowed'
                          : 'bg-[#269745] hover:bg-[#1e7a38]'
                      }`}
                    >
                      {(isSubmitting || isUploadingFile) ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          {isUploadingFile ? 'Upload en cours...' : 'Envoi en cours...'}
                        </>
                      ) : (
                        <>
                          {currentStep === steps.length && currentSection === (sidebarItems[currentStep]?.length || 1)
                            ? 'Soumettre le dossier'
                            : 'Suivant'}
                          <ArrowForwardIcon fontSize="small" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

    </div>
  );
};


export default PermisConstruction;