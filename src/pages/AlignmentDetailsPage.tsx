// src/pages/AlignmentDetailsPage.jsx
import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Sidebar from '../components/Sidebar';
import HeaderDashboard from '../components/HeaderDashboard';
import { alignmentService } from '../services/api/alignmentService';
import { terrainService, type TerrainRecord } from '../services/api/terrainService';
import { downloadPvAndCroquis } from '../utils/alignement/clientDownload';
import axiosConfig from '../services/api/axios.config';
import { DEFAULT_COMMUNE_GRIDS } from '../services/tariffs/defaultCommuneGrids';
import { evaluateTariffGrid } from '../services/tariffs/engine/evaluator';
import { PaymentNoticeModal } from '../components/alignements/PaymentNoticeModal';
import {
  Eye,
  Download,
  AlertCircle,
  MapPin,
  ChevronRight,
  ArrowLeft,
  User,
  FileText,
  Home,
  IdCard,
  Building,
  Briefcase
} from 'lucide-react';
import { Link } from "react-router-dom";
import { viewJoinFiles } from "../services/api/uploadService";

const AlignmentDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [alignment, setAlignment] = useState(null);
  const [terrain, setTerrain] = useState<TerrainRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState('general');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [backendSnapshot, setBackendSnapshot] = useState(null);
  const [calculationSource, setCalculationSource] = useState<'backend' | 'official_grid'>('official_grid');

  useEffect(() => {
    if (!alignment) return;
    let cancelled = false;
    async function loadCalculation() {
      try {
        const res = await axiosConfig.post('/api/tariffs/calculate/', {
          communeId: terrain?.commune_id || '101',
          serviceCode: 'ALIGNEMENT',
          preRequestId: String(alignment.id_align || id || ''),
          inputs: {
            surfaceTerrain: Number(terrain?.superficie || 0),
            longueurLineaire: 0,
          },
        });
        if (!cancelled && res.data?.traces) {
          setBackendSnapshot(res.data);
          setCalculationSource('backend');
        }
      } catch {
        if (!cancelled) {
          setCalculationSource('official_grid');
        }
      }
    }
    loadCalculation();
    return () => {
      cancelled = true;
    };
  }, [alignment, terrain, id]);

  const officialSnapshot = useMemo(() => {
    if (backendSnapshot) return backendSnapshot;
    const grid =
      DEFAULT_COMMUNE_GRIDS.find(
        (g) => g.serviceCode === 'ALIGNEMENT' && g.status === 'PUBLISHED'
      ) || DEFAULT_COMMUNE_GRIDS[0];
    return evaluateTariffGrid(
      grid,
      {
        dossierId: String(alignment?.id_align || id || 'DOSSIER'),
        dossierReference: String(alignment?.reference || alignment?.id_align || id || 'DOSSIER'),
        communeId: terrain?.commune_id || grid?.communeId || '101',
        communeName: grid?.communeName || 'Commune',
        serviceCode: 'ALIGNEMENT',
        measurements: {
          surfaceTerrain: Number(terrain?.superficie || 0),
          longueurLineaire: 0,
        },
        categories: {
          zoneImplantation: 'Centre-ville',
          typeAffectation: 'Habitation',
        },
      },
      { ignoreValidityDates: true, calculatedBy: 'Barème communal officiel' }
    );
  }, [backendSnapshot, alignment, terrain, id]);

  const attachedDocuments = useMemo(() => {
    const terrainDocuments = (terrain?.documents ?? []).map((document) => ({
      ...document,
      source: "terrain" as const,
    }));
    const rawAlignmentDocuments = Array.isArray(alignment?.documents)
      ? alignment.documents
      : [];
    const alignmentDocuments = rawAlignmentDocuments.map((document) => ({
      id_document: Number(document.id_document),
      id_terrain: String(alignment?.id_terrain ?? ""),
      type_document: String(document.type_document ?? ""),
      object_name: String(document.object_name ?? ""),
      original_name:
        document.original_name == null ? null : String(document.original_name),
      mime_type: document.mime_type == null ? null : String(document.mime_type),
      size_bytes:
        document.size_bytes == null ? null : String(document.size_bytes),
      created_at: String(document.created_at ?? ""),
      source: "alignement" as const,
    }));
    return [...terrainDocuments, ...alignmentDocuments];
  }, [terrain, alignment]);

  // Gestion du responsive (sidebar)
  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) {
      setIsSidebarOpen(prev => !prev);
    }
  };

  // Fonction pour récupérer les détails de l'alignement
  const fetchAlignmentDetails = async () => {
    try {
      setLoading(true);
      const response = await alignmentService.getAlignmentById(id);
      const alignmentData = response?.data ?? response;
      setAlignment(alignmentData);

      const terrainId = alignmentData?.id_terrain ?? alignmentData?.terrain?.id_terrain;
      if (terrainId) {
        const terrainRecord = await terrainService.getTerrainById(String(terrainId));
        setTerrain(terrainRecord);
      } else {
        setTerrain(null);
      }
    } catch (err) {
      setError(err.message || "Erreur de récupération des détails de l'alignement");
      console.error("Erreur:", err);
    } finally {
      setLoading(false);
    }
  };

  // Charger les détails au montage du composant
  useEffect(() => {
    if (id) {
      fetchAlignmentDetails();
    }
  }, [id]);

  // Fonction pour obtenir le badge de statut
  const getStatusBadge = (status) => {
    const statusConfig = {
      'en_cours': { color: 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800', text: 'En cours' },
      'approuve': { color: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800', text: 'Validé' },
      'rejete': { color: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800', text: 'Rejeté' },
      'en_attente': { color: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800', text: 'En attente' }
    };
    const config = statusConfig[status] || { color: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700', text: status || 'Inconnu' };
    return (
      <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-semibold border ${config.color}`}>
        {config.text}
      </span>
    );
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };


  /**
   * Télécharge le PV officiel + le croquis d'alignement.
   */
  const handleDownloadOfficial = async () => {
    try {
      if (!alignment) {
        window.alert("Aucune donnée d'alignement disponible.");
        return;
      }
      await downloadPvAndCroquis(alignment);
    } catch (err) {
      console.error("Erreur téléchargement PV/croquis:", err);
      window.alert(
        err?.message || "Impossible de générer le PV et le croquis."
      );
    }
  };

  // Fonction pour générer le PDF
  const generatePDF = async () => {
    if (!alignment) {
      alert("Aucune donnée d'alignement disponible pour générer le PDF.");
      return;
    }

    try {
      // Import dynamique : évite de charger jsPDF tant que l'utilisateur
      // n'a pas demandé la génération du document.
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable")
      ]);

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      const margin = 15;
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Couleur principale
      const green = [101, 163, 13];
      const dark = [31, 41, 55];
      const gray = [107, 114, 128];

      const safe = (value) => {
        if (value === null || value === undefined || value === "") return "N/A";
        return String(value);
      };

      const addHeader = () => {
        doc.setFillColor(...green);
        doc.rect(0, 0, pageWidth, 28, "F");

        doc.setTextColor(255, 255, 255);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(16);
        doc.text("DÉTAILS DE L'ALIGNEMENT", margin, 12);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(
          `Alignement #${safe(alignment.id_align)}`,
          margin,
          20
        );

        doc.setTextColor(...dark);
      };

      const addFooter = () => {
        const pageCount = doc.internal.getNumberOfPages();

        for (let page = 1; page <= pageCount; page++) {
          doc.setPage(page);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(...gray);

          doc.text(
            `Alignement #${safe(alignment.id_align)}`,
            margin,
            pageHeight - 8
          );

          doc.text(
            `Page ${page} / ${pageCount}`,
            pageWidth - margin,
            pageHeight - 8,
            { align: "right" }
          );
        }
      };

      addHeader();

      // Informations générales
      autoTable(doc, {
        startY: 35,
        margin: { left: margin, right: margin },
        head: [["INFORMATIONS GÉNÉRALES", "VALEUR"]],
        body: [
          ["Identifiant", safe(alignment.id_align)],
          ["Statut", safe(alignment.status || "en_attente")],
          ["Statut propriétaire", safe(alignment.status_proprietaire)],
          ["Qualité du demandeur", safe(alignment.qualite_demandeur)],
          ["Raison sociale", safe(alignment.raison_social)],
          ["NIF", safe(alignment.nif)],
          ["Date de création", formatDate(alignment.created_at)],
          ["Dernière mise à jour", formatDate(alignment.updated_at)],
          ["ID Mandataire", safe(alignment.id_mandataire)],
          ["Numéro carte statistique", safe(alignment.num_carte_stat)]
        ],
        theme: "grid",
        headStyles: {
          fillColor: green,
          textColor: [255, 255, 255],
          fontStyle: "bold"
        },
        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 3,
          overflow: "linebreak"
        },
        columnStyles: {
          0: { cellWidth: 65, fontStyle: "bold" },
          1: { cellWidth: 115 }
        }
      });

      // Demandeur
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        margin: { left: margin, right: margin },
        head: [["INFORMATIONS DU DEMANDEUR", "VALEUR"]],
        body: [
          ["Nom", safe(alignment.nom_demandaire)],
          ["Prénom", safe(alignment.prenom_mandataire)],
          ["CIN / Passeport", safe(alignment.cin_passeport_demandaire)],
          ["Âge", safe(alignment.age_demandaire)],
          ["Nationalité", safe(alignment.nationalite_demandaire)],
          ["Adresse", safe(alignment.adresse_demandaire)],
          ["Fonction", safe(alignment.fonction_demandaire)],
          ["Qualité du demandeur", safe(alignment.qualite_demandeur)]
        ],
        theme: "grid",
        headStyles: {
          fillColor: green,
          textColor: [255, 255, 255],
          fontStyle: "bold"
        },
        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 3,
          overflow: "linebreak"
        },
        columnStyles: {
          0: { cellWidth: 65, fontStyle: "bold" },
          1: { cellWidth: 115 }
        }
      });

      // Terrain
      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        margin: { left: margin, right: margin },
        head: [["INFORMATIONS DU TERRAIN", "VALEUR"]],
        body: [
          ["Adresse du terrain", safe(terrain?.localisation_adresse)],
          ["ID Terrain", safe(alignment.id_terrain)],
          ["Commune", safe(terrain?.commune)],
          ["Région", safe(terrain?.region)],
          ["Fokontany", safe(terrain?.fokontany)],
          [
            "Superficie",
            terrain?.superficie
              ? `${terrain.superficie} m²`
              : "N/A"
          ],
          ["Type de terrain", safe(terrain?.type_terrain)],
          ["Nature du terrain", safe(terrain?.nature_terrain)],
          ["Statut foncier", safe(terrain?.statut_foncier)],
          ["Usage actuel", safe(terrain?.usage_actuel)],
          ["Désignation", safe(terrain?.designation_terrain)],
        ],
        theme: "grid",
        headStyles: {
          fillColor: green,
          textColor: [255, 255, 255],
          fontStyle: "bold"
        },
        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 3,
          overflow: "linebreak"
        },
        columnStyles: {
          0: { cellWidth: 65, fontStyle: "bold" },
          1: { cellWidth: 115 }
        }
      });

      // Documents et références
      const documentRows = (terrain?.documents ?? []).map((document) => [
        document.type_document.replace(/_/g, " "),
        safe(document.original_name || document.object_name),
      ]);
      const referenceRows = [
        ...(alignment.id_cert_sit_jur
          ? [["Certificat de situation juridique", safe(alignment.id_cert_sit_jur)]]
          : []),
        ...(alignment.id_plan_off
          ? [["Plan officiel", safe(alignment.id_plan_off)]]
          : []),
        ["NIF", safe(alignment.nif)],
        ["Numéro carte statistique", safe(alignment.num_carte_stat)],
      ];

      autoTable(doc, {
        startY: doc.lastAutoTable.finalY + 8,
        margin: { left: margin, right: margin },
        head: [["DOCUMENTS ET RÉFÉRENCES", "VALEUR"]],
        body: [...documentRows, ...referenceRows],
        theme: "grid",
        headStyles: {
          fillColor: green,
          textColor: [255, 255, 255],
          fontStyle: "bold"
        },
        styles: {
          font: "helvetica",
          fontSize: 9,
          cellPadding: 3,
          overflow: "linebreak"
        },
        columnStyles: {
          0: { cellWidth: 65, fontStyle: "bold" },
          1: { cellWidth: 115 }
        }
      });

      addFooter();

      // Nom de fichier propre et compatible Windows/Linux
      const fileName = `alignement_${safe(alignment.id_align)
        .replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

      doc.save(fileName);

      console.log("PDF généré avec succès :", fileName);
    } catch (error) {
      console.error("Erreur lors de la génération du PDF :", error);
      alert(
        "Impossible de générer le PDF. Vérifiez que les dépendances jsPDF et jspdf-autotable sont installées."
      );
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />

        {isMobile && isSidebarOpen && (
          <div
            onClick={toggleSidebar}
            className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          ></div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#269745] mx-auto"></div>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">Chargement des détails de l'alignement...</p>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />

        {isMobile && isSidebarOpen && (
          <div
            onClick={toggleSidebar}
            className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          ></div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 p-4 mb-6 rounded-r-lg">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <AlertCircle className="h-5 w-5 text-red-500" />
                  </div>
                  <div className="ml-3">
                    <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                    <button
                      onClick={fetchAlignmentDetails}
                      className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline font-medium"
                    >
                      Réessayer
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (!alignment) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />

        {isMobile && isSidebarOpen && (
          <div
            onClick={toggleSidebar}
            className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          ></div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="text-center py-12">
                <FileText className="mx-auto h-12 w-12 text-gray-400" />
                <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">Alignement non trouvé</h3>
                <p className="mt-1 text-gray-500 dark:text-gray-400">
                  L'alignement demandé n'existe pas.
                </p>
                <div className="mt-6">
                  <button
                    onClick={() => navigate('/alignement-list')}
                    className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-lg text-white bg-[#269745] hover:bg-[#1e7a38] transition-colors"
                  >
                    Retour à la liste
                  </button>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />

      {isMobile && isSidebarOpen && (
        <div
          onClick={toggleSidebar}
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
        ></div>
      )}

      <div className="lg:ml-64 flex-1 flex flex-col overflow-hidden">
        <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />

        <main className="flex-1 overflow-y-auto p-0">
          {/* Header avec breadcrumb */}
          <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 p-6">
            <nav className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-6" aria-label="Breadcrumb">
              <Link to="/" className="hover:text-[#269745] transition-colors">Accueil</Link>
              <ChevronRight className="w-4 h-4 mx-2" />
              <Link to="/dashboard-client" className="hover:text-[#269745] transition-colors">Dashboard</Link>
              <ChevronRight className="w-4 h-4 mx-2" />
              <Link to="/alignement-list" className="hover:text-[#269745] transition-colors">Alignements</Link>
              <ChevronRight className="w-4 h-4 mx-2" />
              <span className="text-gray-900 dark:text-white">Détails de l'alignement #{alignment.id_align}</span>
            </nav>

            {/* En-tête avec informations principales */}
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate('/alignement-list')}
                  className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                </button>
                <div>
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                    Alignement #{alignment.id_align}
                  </h1>
                  <div className="flex items-center gap-3 mt-2">
                    {getStatusBadge(alignment.status || 'en_attente')}
                    <span className="text-sm text-gray-600 dark:text-gray-400">
                      Créé le {formatDate(alignment.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  
                  onClick={() => setNoticeModalOpen(true)}
                  className="inline-flex items-center px-4 py-2.5 rounded-lg bg-[#269745] hover:bg-[#1e7a38] text-white text-sm font-medium transition-colors"
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Avis de paiement
                </button>
                <button
                  onClick={handleDownloadOfficial}
                  type="button"
                  className="inline-flex items-center px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-sm font-medium rounded-lg text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Télécharger PV + croquis
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-800">
            {/* Navigation par onglets */}
            <div className="border-b border-gray-200 dark:border-gray-700">
              <nav className="-mb-px flex space-x-8 px-6">
                <button
                  onClick={() => setActiveTab('general')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'general'
                    ? 'border-[#269745] text-[#269745]'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300'
                    }`}
                >
                  <MapPin className="w-4 h-4 inline mr-2" />
                  Informations Générales
                </button>
                <button
                  onClick={() => setActiveTab('demandeur')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'demandeur'
                    ? 'border-[#269745] text-[#269745]'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300'
                    }`}
                >
                  <User className="w-4 h-4 inline mr-2" />
                  Informations du Demandeur
                </button>
                <button
                  onClick={() => setActiveTab('terrain')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'terrain'
                    ? 'border-[#269745] text-[#269745]'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300'
                    }`}
                >
                  <Home className="w-4 h-4 inline mr-2" />
                  Informations du Terrain
                </button>
                <button
                  onClick={() => setActiveTab('documents')}
                  className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'documents'
                    ? 'border-[#269745] text-[#269745]'
                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300'
                    }`}
                >
                  <FileText className="w-4 h-4 inline mr-2" />
                  Documents et Références
                </button>
              </nav>
            </div>

            {/* Contenu des onglets */}
            <div className="p-6 lg:p-8">

              {/* Onglet Informations Générales */}
              {activeTab === 'general' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <MapPin className="w-5 h-5 mr-2 text-[#269745]" />
                      Identification de la Demande
                    </h3>
                    <div className="space-y-4">
                      <InfoRow label="Statut propriétaire" value={alignment.status_proprietaire} />
                      <InfoRow label="Qualité du demandeur" value={alignment.qualite_demandeur} />
                      <InfoRow label="Raison sociale" value={alignment.raison_social} />
                      <InfoRow label="NIF" value={alignment.nif} />
                    </div>
                  </div>

                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <Briefcase className="w-5 h-5 mr-2 text-[#269745]" />
                      Informations Administratives
                    </h3>
                    <div className="space-y-4">
                      <InfoRow label="Date de création" value={formatDate(alignment.created_at)} />
                      <InfoRow label="Dernière mise à jour" value={formatDate(alignment.updated_at)} />
                      <InfoRow label="ID Mandataire" value={alignment.id_mandataire} />
                      <InfoRow label="Numéro carte statistique" value={alignment.num_carte_stat} />
                    </div>
                  </div>
                </div>
              )}

              {/* Onglet Informations du Demandeur */}
              {activeTab === 'demandeur' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <User className="w-5 h-5 mr-2 text-[#269745]" />
                      Identité du Demandeur
                    </h3>
                    <div className="space-y-4">
                      <InfoRow label="Nom" value={alignment.nom_demandaire} />
                      <InfoRow label="Prénom" value={alignment.prenom_mandataire} />
                      <InfoRow label="CIN/Passeport" value={alignment.cin_passeport_demandaire} />
                      <InfoRow label="Âge" value={alignment.age_demandaire} />
                      <InfoRow label="Nationalité" value={alignment.nationalite_demandaire} />
                    </div>
                  </div>

                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <IdCard className="w-5 h-5 mr-2 text-[#269745]" />
                      Coordonnées et Profession
                    </h3>
                    <div className="space-y-4">
                      <InfoRow label="Adresse" value={alignment.adresse_demandaire} />
                      <InfoRow label="Fonction" value={alignment.fonction_demandaire} />
                      <InfoRow label="Qualité du demandeur" value={alignment.qualite_demandeur} />
                    </div>
                  </div>
                </div>
              )}

              {/* Onglet Informations du Terrain */}
              {activeTab === 'terrain' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <Home className="w-5 h-5 mr-2 text-[#269745]" />
                      Localisation du Terrain
                    </h3>
                    <div className="space-y-4">
                      <InfoRow label="Adresse du terrain" value={terrain?.localisation_adresse} />
                      <InfoRow label="ID Terrain" value={alignment.id_terrain} />
                      {terrain ? (
                        <>
                          <InfoRow label="Commune" value={terrain.commune} />
                          <InfoRow label="Région" value={terrain.region} />
                          <InfoRow label="Fokontany" value={terrain.fokontany} />
                          <InfoRow label="Superficie" value={terrain.superficie ? `${terrain.superficie} m²` : 'N/A'} />
                        </>
                      ) : (
                        <p className="text-gray-500 dark:text-gray-400 text-sm">Aucune information de terrain disponible</p>
                      )}
                    </div>
                  </div>

                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <Building className="w-5 h-5 mr-2 text-[#269745]" />
                      Caractéristiques du Terrain
                    </h3>
                    <div className="space-y-4">
                      {terrain ? (
                        <>
                          <InfoRow label="Type de terrain" value={terrain.type_terrain} />
                          <InfoRow label="Nature du terrain" value={terrain.nature_terrain} />
                          <InfoRow label="Statut foncier" value={terrain.statut_foncier} />
                          <InfoRow label="Usage actuel" value={terrain.usage_actuel} />
                          <InfoRow label="Désignation" value={terrain.designation_terrain} />
                          <InfoRow label="Identifiant topographique" value={terrain.id_topo} />
                          <InfoRow label="Identifiant domaine" value={terrain.id_domaine} />
                        </>
                      ) : (
                        <p className="text-gray-500 dark:text-gray-400 text-sm">Aucune information de terrain disponible</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Onglet Documents et Références */}
              {activeTab === 'documents' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <FileText className="w-5 h-5 mr-2 text-[#269745]" />
                      Références Administratives
                    </h3>
                    <div className="space-y-4">
                      <InfoRow label="NIF" value={alignment.nif} />
                      <InfoRow label="Numéro carte statistique" value={alignment.num_carte_stat} />
                      {alignment.id_cert_sit_jur && (
                        <InfoRow
                          label="Certificat de situation juridique (hérité)"
                          value={alignment.id_cert_sit_jur.split('.')[0]}
                        />
                      )}
                      {alignment.id_plan_off && (
                        <InfoRow
                          label="Plan officiel (hérité)"
                          value={alignment.id_plan_off.split('.')[0]}
                        />
                      )}
                    </div>
                  </div>

                  <div className="bg-gray-50 dark:bg-gray-700/30 rounded-xl p-6 border border-gray-200 dark:border-gray-600">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center">
                      <FileText className="w-5 h-5 mr-2 text-[#269745]" />
                      Pièces Jointes
                    </h3>
                    <div className="space-y-4">
                      {attachedDocuments.length > 0 ? (
                        <div className="space-y-3">
                          {attachedDocuments.map((document) => (
                            <div
                              key={`${document.source}-${document.id_document}-${document.object_name}`}
                              className="flex justify-between items-center gap-3 py-2 border-b border-gray-200 dark:border-gray-600 last:border-b-0"
                            >
                              <span className="min-w-0">
                                <span className="block break-all text-sm font-medium text-gray-900 dark:text-white">
                                  {document.original_name ||
                                    document.object_name.split("/").pop() ||
                                    `Document ${document.id_document}`}
                                </span>
                                <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">
                                  {document.type_document.replace(/_/g, " ")}
                                  {document.source === "alignement" && " · demande"}
                                  {document.created_at &&
                                    ` · ${formatDate(document.created_at)}`}
                                </span>
                              </span>
                              <a
                                href={viewJoinFiles({ filePath: document.object_name })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="shrink-0 text-[#269745] hover:text-[#1e7a38] text-sm font-medium transition-colors"
                              >
                                Télécharger
                              </a>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500 dark:text-gray-400 text-sm">Aucune pièce jointe disponible</p>
                      )}
                    </div>
                  </div>

                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {alignment && (
        <PaymentNoticeModal
          isOpen={noticeModalOpen}
          onClose={() => setNoticeModalOpen(false)}
          snapshot={officialSnapshot}
          calculationSource={calculationSource}
          meta={{
            dossierNumber: String(alignment.reference || alignment.id_align || id || ''),
            applicantName:
              [alignment.nom_demandaire, alignment.prenom_mandataire].filter(Boolean).join(' ') ||
              undefined,
            applicantEmail: alignment.email || undefined,
            applicantPhone: alignment.telephone || undefined,
            applicantAddress: terrain?.localisation_adresse || undefined,
            parcelReference: terrain?.id_terrain
              ? String(terrain.id_terrain)
              : undefined,
          }}
        />
      )}
    </div>
  );
};

// Composant pour afficher une ligne d'information
const InfoRow = ({ label, value }) => (
  <div className="flex justify-between items-start py-2 border-b border-gray-200 dark:border-gray-600 last:border-b-0">
    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">{label}</span>
    <span className="text-sm text-gray-900 dark:text-white text-right max-w-xs">{value || 'N/A'}</span>
  </div>
);

export default AlignmentDetailsPage;