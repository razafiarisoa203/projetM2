// components/PermisConstruction.jsx
import { useEffect, useState } from 'react';
import { steps } from './PermisConst/stepsConfig';
import { sidebarItems } from './PermisConst/sidebarItemsConfig';
import { validateField } from './PermisConst/validation';
import MaterialIcon from './PermisConst/MaterialIcon';
import PermisSidebar from './PermisConst/PermisSidebar';
import PermisHeader from './PermisConst/PermisHeader';
import DynamicPieceManager from './PermisConst/DynamicPieceManager';
import InputField from './PermisConst/InputField';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { constructionService } from '../services/api/constructionSercvice';
import { useFileUpload } from '../hooks/useFileUpload';
import { toast } from 'react-toastify';
import { alignmentService } from '../services/api/alignmentService';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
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

const PermisConstruction = () => {
  const navigate = useNavigate(); // Initialisation de la navigation
  const [currentStep, setCurrentStep] = useState(1);
  const [currentSection, setCurrentSection] = useState(1);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [completedSections, setCompletedSections] = useState({});
  const [errors, setErrors] = useState({});
  const [pieces, setPieces] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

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
    if (!referenceAlignement) return null;

    try {
      const alignmentData = await alignmentService.getConstructionByReference(referenceAlignement);
      if (alignmentData && alignmentData.referenceAlignement) {
        return alignmentData; 
      } else {
        toast.error("⚠️ Aucun alignement trouvé pour cette Réference d'alignement.");
        return null;
      }
    } catch (error) {
      console.error('Erreur lors de la vérification de l’alignement :', error);
      if (error.response?.status === 404) {
        toast.error('⚠️ Aucun alignement trouvé pour cet reference.');
      } else {
        toast.error('❌ Erreur serveur lors de la vérification.');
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
    if (!referenceAlignement) return null;

    try {
      const constructionData =
        await constructionService.getConstructionByReferenceAlignement(
          referenceAlignement
        );

      if (!constructionData) return null;

      toast.warning(
        "⚠️ Vous avez déjà une construction associée à cet alignement."
      );
      return constructionData;
    } catch (error) {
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
          newErrors[file.name] = `${file.label} est requis`;
          valid = false;
        }
      });
    }

    setErrors(newErrors);
    return valid;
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
      emailSent: emailResult.status === "fulfilled",
      processorNotified:
        processorResult.status === "fulfilled" &&
        (processorResult.value?.notified || 0) > 0,
    };
  };

  const handleSubmit = async () => {
    try {
      setIsSubmitting(true);
      
      const permisData = {
        formData,
        pieces: pieces.filter(piece => 
          piece.destination || piece.niveau || piece.surface
        ),
        uploadedFiles
      };

      console.log('Envoi des données au backend:', permisData);

      const result = await constructionService.submitPermisConstruction(permisData);
      
      console.log('Réponse du serveur:', result);

      const reference = getConstructionReference(result);
      const { emailSent } = await sendSubmissionNotifications(reference);
      
      const finalData = {
        ...permisData,
        submittedAt: new Date().toISOString(),
        submissionId: result.id || result.data?.id,
        reference: reference || result.reference || result.data?.reference,
        serverResponse: result,
        emailSent
      };

      localStorage.setItem('permis_construction_data_final', JSON.stringify(finalData));
      localStorage.removeItem('permis_construction_data');

      const successMessage = emailSent
        ? 'Dossier soumis avec succès. Un email de confirmation vous a été adressé.'
        : "Dossier soumis avec succès, mais l'email de confirmation n'a pas pu être envoyé.";

      setSubmissionResult({
        success: true,
        reference: reference || `REF-${Date.now()}`,
        message: successMessage,
        submissionId: result.id || result.data?.id
      });
      setShowConfirmation(true);

    } catch (error) {
      console.error('Erreur lors de la soumission:', error);
      
      let errorMessage = 'Erreur lors de l\'envoi du dossier. ';
      
      if (error.response) {
        const serverError = error.response.data;
        errorMessage += `Code: ${error.response.status}. `;
        
        if (serverError.message) {
          errorMessage += `Message: ${serverError.message}`;
        } else if (serverError.errors) {
          const validationErrors = Object.values(serverError.errors).join(', ');
          errorMessage += `Erreurs: ${validationErrors}`;
        }
      } else if (error.request) {
        errorMessage += 'Impossible de contacter le serveur. Vérifiez votre connexion internet.';
      } else {
        errorMessage += error.message;
      }
      
      setSubmissionResult({
        success: false,
        message: errorMessage
      });
      setShowConfirmation(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmationClose = () => {
    const wasSuccess = submissionResult?.success;

    setShowConfirmation(false);

    if (wasSuccess) {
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
      setSubmissionResult(null);

      // Redirection vers la liste des permis
      navigate("/permis-list");
    }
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
                ? 'Ajoutez les caractéristiques de chaque pièce (Optionnel)'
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
    const total = Object.values(sidebarItems).flat().length;
    const done = Object.keys(completedSections).length;
    return total > 0 ? Math.round((done / total) * 100) : 0;
  };

  const handleNext = async () => {
    if (!validateCurrentSection()) {
      return;
    }

    const isInReferenceAlignementSection = currentStep === 1 && currentSection === 2;

    if (isInReferenceAlignementSection) {
      if (!formData.referenceAlignement || formData.referenceAlignement.trim() === "") {
        setErrors(prev => ({
          ...prev,
          referenceAlignement: "Ce champ est obligatoire."
        }));
        return;
      }

      const alignmentData = await handleVerifyAlignementExiste(formData.referenceAlignement);
      const constructionData = await handleVerifyConstructionExiste(formData.referenceAlignement);

      if (!alignmentData || constructionData) {
        setErrors(prev => ({
          ...prev,
          referenceAlignement: "La référence d’alignement est invalide ou introuvable."
        }));
        return;
      }

      const {
        nom_demandaire,
        prenom_mandataire,
        cin_passeport_demandaire,
        adresse_demandaire
      } = alignmentData;

      const nomComplet = [prenom_mandataire, nom_demandaire]
        .filter(x => x && x.trim() !== "")
        .join(" ");

      setFormData(prev => ({
        ...prev,
        nomProprietaire: nomComplet || prev.nomProprietaire,
        cinProprietaire: cin_passeport_demandaire ? String(cin_passeport_demandaire) : prev.cinProprietaire,
        adresseProprietaire: adresse_demandaire || prev.adresseProprietaire
      }));
    }

    setCompletedSections(prev => ({
      ...prev,
      [`${currentStep}-${currentSection}`]: true
    }));

    const isLastStep = currentStep === steps.length;
    const isLastSection = currentSection === (sidebarItems[currentStep]?.length || 1);

    if (isLastStep && isLastSection) {
      const allSectionsCompleted = steps.every((step) =>
        (sidebarItems[step.id] || []).every((section) =>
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
      const maxSections = sidebarItems[currentStep]?.length || 0;
      if (currentSection < maxSections) {
        setCurrentSection(currentSection + 1);
      } else if (currentStep < steps.length) {
        setCurrentStep(currentStep + 1);
        setCurrentSection(1);
      }
    }
  };

  const handlePrevious = () => {
    if (currentSection > 1) {
      setCurrentSection(currentSection - 1);
    } else if (currentStep > 1) {
      const previousStep = currentStep - 1;
      const maxSections = sidebarItems[previousStep]?.length || 1;
      setCurrentStep(previousStep);
      setCurrentSection(maxSections);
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

  const ConfirmationModal = () => {
    if (!showConfirmation) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg p-6 max-w-md w-full mx-auto">
          <div className="text-center">
            {submissionResult?.success ? (
              <>
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Dossier soumis avec succès !</h2>
                <p className="text-gray-600 mb-4">{submissionResult.message}</p>
                {submissionResult.reference && (
                  <div className="bg-gray-50 rounded p-3 mb-4">
                    <p className="text-sm text-gray-600">Numéro de référence</p>
                    <p className="font-mono text-lg font-bold text-gray-900">
                      {submissionResult.reference}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Erreur de soumission</h2>
                <p className="text-gray-600 mb-4">{submissionResult?.message}</p>
              </>
            )}
            
            <button
              onClick={handleConfirmationClose}
              className={`w-full py-2 px-4 rounded font-medium transition-colors ${
                submissionResult?.success 
                  ? 'bg-green-500 text-white hover:bg-green-600' 
                  : 'bg-gray-500 text-white hover:bg-gray-600'
              }`}
            >
              {submissionResult?.success ? 'Fermer' : 'Réessayer'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <PermisHeader
        steps={steps}
        currentStep={currentStep}
        getStepProgress={getStepProgress}
        onReset={clearAllData}
        onStepChange={handleStepChange}
        completedSections={completedSections}
        sidebarItems={sidebarItems}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="flex flex-col lg:flex-row min-h-[600px]">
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
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  Demande de Permis de Construction
                </h1>
                <p className="text-gray-600">
                  Remplissez toutes les sections pour soumettre votre demande
                </p>
              </div>

              {renderSection()}

              <div className="mt-8 pt-6 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                <button
                  onClick={handlePrevious}
                  disabled={currentStep === 1 && currentSection === 1}
                  className="flex items-center gap-2 px-6 py-2 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ArrowBackIcon />
                  Précédent
                </button>

                <div className="text-center">
                  <span className="text-gray-700 font-medium">
                    Étape {currentStep} sur {steps.length} • 
                    Section {currentSection} sur {sidebarItems[currentStep]?.length || 1}
                  </span>
                </div>

                <button
                  onClick={handleNext}
                  disabled={isSubmitting || isUploadingFile}
                  className={`flex items-center gap-2 px-6 py-2 text-white rounded-lg transition-colors ${
                    (isSubmitting || isUploadingFile)
                      ? 'bg-gray-400 cursor-not-allowed' 
                      : 'bg-green-500 hover:bg-green-600'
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
                      <ArrowForwardIcon />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmationModal />
    </div>
  );
};

export default PermisConstruction;