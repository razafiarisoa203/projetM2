// src/pages/AlignmentListPage.jsx
import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import Sidebar from '../components/Sidebar';
import HeaderDashboard from '../components/HeaderDashboard';
import { alignmentService } from '../services/api/alignmentService';
import {
  Eye,
  FileText,
  Download,
  AlertCircle,
  ChevronRight,
  Plus,
  Search,
  Filter,
  FolderOpen,
  CheckCircle2,
  Clock,
  XCircle,
  MoreHorizontal,
  ChevronLeft,
  X
} from 'lucide-react';
import { authService } from "../services/api/authService";
import { jsPDF } from "jspdf";

/* ====================== CONFIG ====================== */

// Statuts normalisés : clé -> libellé + couleurs (classes Tailwind statiques)
const STATUS_CONFIG = {
  en_attente: {
    label: 'En attente',
    bg: 'bg-blue-50 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-300',
    ring: 'ring-blue-600/20',
    dot: 'bg-blue-500',
    activeRing: 'ring-blue-500',
  },
  en_cours: {
    label: 'En cours',
    bg: 'bg-amber-50 dark:bg-amber-900/30',
    text: 'text-amber-700 dark:text-amber-300',
    ring: 'ring-amber-600/20',
    dot: 'bg-amber-500',
    activeRing: 'ring-amber-500',
  },
  approuve: {
    label: 'Validé',
    bg: 'bg-emerald-50 dark:bg-emerald-900/30',
    text: 'text-emerald-700 dark:text-emerald-300',
    ring: 'ring-emerald-600/20',
    dot: 'bg-emerald-500',
    activeRing: 'ring-emerald-500',
  },
  rejete: {
    label: 'Rejeté',
    bg: 'bg-red-50 dark:bg-red-900/30',
    text: 'text-red-700 dark:text-red-300',
    ring: 'ring-red-600/20',
    dot: 'bg-red-500',
    activeRing: 'ring-red-500',
  },
  inconnu: {
    label: 'Inconnu',
    bg: 'bg-gray-50 dark:bg-gray-700',
    text: 'text-gray-700 dark:text-gray-300',
    ring: 'ring-gray-600/20',
    dot: 'bg-gray-400',
    activeRing: 'ring-gray-400',
  },
};

// Ordre d'affichage dans le select et les puces
const STATUS_ORDER = ['en_attente', 'en_cours', 'approuve', 'rejete'];

const PERIODES = [
  { value: 'Tous', label: 'Période Tous' },
  { value: 'mois', label: 'Ce mois' },
  { value: '3mois', label: '3 derniers mois' },
  { value: 'annee', label: 'Cette année' },
];

const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// L'API envoie l'heure "mur" de Madagascar (UTC+3) avec un Z trompeur
const MG_OFFSET_MS = 3 * 60 * 60 * 1000;

/* ====================== HELPERS ====================== */

// Minuscules, sans accents, sans espaces superflus
const normalize = (v) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

// Convertit la date API en "temps mur" (ms) en ignorant le Z
const toWallMs = (dateString) => {
  if (!dateString) return null;
  const s = String(dateString).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) {
    const [, y, mo, d, h = '00', mi = '00', sec = '00'] = m;
    return Date.UTC(+y, +mo - 1, +d, +h, +mi, +sec);
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? null : t + MG_OFFSET_MS;
};

const nowWallMs = () => Date.now() + MG_OFFSET_MS;

const formatDate = (dateString) => {
  const ms = toWallMs(dateString);
  if (ms === null) return 'N/A';
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, '0')} ${MONTHS_FR[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

// Valeur brute du statut d'un alignement
const getRawStatus = (a) => a?.statut_alignement || a?.status || '';

// Transforme n'importe quelle valeur de statut en clé normalisée
const getStatusKey = (value) => {
  const n = normalize(value).replace(/[_\-\s]+/g, ' ');
  if (!n) return 'en_attente'; // même comportement qu'avant : sans statut = en attente
  if (n.includes('rejet') || n.includes('refus')) return 'rejete';
  if (n.includes('approuv') || n.includes('valid') || n.includes('trait')) return 'approuve';
  if (n.includes('cours') || n.includes('recu')) return 'en_cours';
  if (n.includes('attente')) return 'en_attente';
  return 'inconnu';
};

const matchesPeriod = (ms, periode) => {
  if (periode === 'Tous') return true;
  if (ms === null) return false;

  const d = new Date(ms);
  const now = new Date(nowWallMs());

  if (periode === 'mois') {
    return (
      d.getUTCFullYear() === now.getUTCFullYear() &&
      d.getUTCMonth() === now.getUTCMonth()
    );
  }
  if (periode === '3mois') {
    const limit = new Date(nowWallMs());
    limit.setUTCMonth(limit.getUTCMonth() - 3);
    return ms >= limit.getTime();
  }
  if (periode === 'annee') {
    return d.getUTCFullYear() === now.getUTCFullYear();
  }
  return true;
};

/* ====================== COMPOSANT ====================== */

const AlignmentListPage = () => {
  const [alignments, setAlignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filtres
  const [searchInput, setSearchInput] = useState('');   // saisie immédiate
  const [searchTerm, setSearchTerm] = useState('');     // valeur "debounced"
  const [selectedStatus, setSelectedStatus] = useState('tous');
  const [selectedPeriode, setSelectedPeriode] = useState('Tous');
  const [currentPage, setCurrentPage] = useState(1);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const navigate = useNavigate();

  const itemsPerPage = 6;

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen(prev => !prev);
  };

  const userData = authService.getUserInfo();
  const id_citizen = userData?.id_citizen;
  const mandataireId = id_citizen;

  const fetchAlignments = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await alignmentService.getAllAlignment(mandataireId);
      setAlignments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Erreur de récupération des alignements");
      console.error("Erreur:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlignments();
  }, []);

  // Debounce de la recherche (250 ms)
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Retour page 1 à chaque changement de filtre
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStatus, selectedPeriode]);

  /* ---------- Données enrichies (calculées une seule fois) ---------- */
  const records = useMemo(
    () =>
      alignments.map((a) => {
        const ref = `al-${String(a.id_align).padStart(4, '0')}`;
        const key = getStatusKey(getRawStatus(a));
        const cin = String(a.cin_passeport_demandaire ?? '');
        const terrain = a.terrain || {};

        const haystack = normalize(
          [
            ref,
            ref.replace('-', ''),
            a.id_align,
            a.nom_demandaire,
            a.prenom_mandataire,
            a.qualite_demandeur,
            cin,
            cin.replace(/\s/g, ''),
            a.telephone_demandaire,
            a.email_demandaire,
            a.adresse_demandaire,
            terrain.adresse,
            a.adresse_terrain,
            terrain.commune || a.commune,
            terrain.fokontany || a.fokontany,
            STATUS_CONFIG[key].label,
          ]
            .filter(Boolean)
            .join(' ')
        );

        return { item: a, key, haystack, time: toWallMs(a.created_at) };
      }),
    [alignments]
  );

  /* ---------- Filtrage ---------- */
  // 1) Recherche + période (sert aussi aux compteurs des puces)
  const baseFiltered = useMemo(() => {
    const terms = normalize(searchTerm).split(/\s+/).filter(Boolean);

    return records.filter((r) => {
      if (terms.length && !terms.every((t) => r.haystack.includes(t))) return false;
      if (!matchesPeriod(r.time, selectedPeriode)) return false;
      return true;
    });
  }, [records, searchTerm, selectedPeriode]);

  // 2) Compteurs par statut
  const statusCounts = useMemo(() => {
    const counts = {};
    baseFiltered.forEach((r) => {
      counts[r.key] = (counts[r.key] || 0) + 1;
    });
    return counts;
  }, [baseFiltered]);

  // 3) Filtre statut + tri du plus récent au plus ancien
  const filtered = useMemo(() => {
    const list =
      selectedStatus === 'tous'
        ? baseFiltered
        : baseFiltered.filter((r) => r.key === selectedStatus);
    return [...list].sort((a, b) => (b.time || 0) - (a.time || 0));
  }, [baseFiltered, selectedStatus]);

  /* ---------- Stats globales ---------- */
  const totalDemandes = records.length;
  const enCours = records.filter((r) => r.key === 'en_cours').length;
  const valides = records.filter((r) => r.key === 'approuve').length;
  const rejetes = records.filter((r) => r.key === 'rejete').length;

  /* ---------- Pagination ---------- */
  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginated = filtered.slice(startIndex, startIndex + itemsPerPage);

  /* ---------- Filtres actifs / reset ---------- */
  const activeFiltersCount =
    (searchTerm.trim() ? 1 : 0) +
    (selectedStatus !== 'tous' ? 1 : 0) +
    (selectedPeriode !== 'Tous' ? 1 : 0);

  const resetFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setSelectedStatus('tous');
    setSelectedPeriode('Tous');
    setCurrentPage(1);
  };

  /* ---------- Badge de statut (cliquable = filtre) ---------- */
  const renderStatusBadge = (statusKey) => {
    const config = STATUS_CONFIG[statusKey] || STATUS_CONFIG.inconnu;
    const isActive = selectedStatus === statusKey;
    const clickable = statusKey !== 'inconnu';

    return (
      <button
        type="button"
        disabled={!clickable}
        onClick={() => setSelectedStatus(isActive ? 'tous' : statusKey)}
        title={clickable ? (isActive ? 'Retirer le filtre' : `Filtrer : ${config.label}`) : undefined}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-all ${config.bg} ${config.text} ${config.ring} ${
          clickable ? 'cursor-pointer hover:brightness-95 hover:shadow-sm' : 'cursor-default'
        } ${isActive ? `ring-2 ${config.activeRing}` : ''}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </button>
    );
  };

  /**
   * Génère réellement un PDF à partir des données de l'alignement sélectionné.
   */
  const generatePDF = (alignment) => {
    try {
      if (!alignment) {
        throw new Error("Aucun alignement sélectionné.");
      }

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 18;
      const contentWidth = pageWidth - margin * 2;
      let y = 20;

      const value = (v) => {
        if (v === null || v === undefined || v === "") return "N/A";
        if (typeof v === "boolean") return v ? "Oui" : "Non";
        if (typeof v === "object") return JSON.stringify(v);
        return String(v);
      };

      const addPageNumber = () => {
        const pageCount = doc.getNumberOfPages();
        for (let page = 1; page <= pageCount; page += 1) {
          doc.setPage(page);
          doc.setFontSize(8);
          doc.setTextColor(110, 110, 110);
          doc.text(
            `Alignement #${value(alignment.id_align)} - Page ${page}/${pageCount}`,
            pageWidth / 2,
            pageHeight - 8,
            { align: "center" }
          );
        }
      };

      const ensureSpace = (height = 12) => {
        if (y + height > pageHeight - 18) {
          doc.addPage();
          y = 20;
        }
      };

      const addSection = (title) => {
        ensureSpace(18);
        doc.setFillColor(22, 101, 52);
        doc.roundedRect(margin, y - 5, contentWidth, 9, 1.5, 1.5, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(255, 255, 255);
        doc.text(title, margin + 4, y + 1);
        y += 13;
        doc.setTextColor(35, 35, 35);
      };

      const addField = (label, fieldValue) => {
        const textValue = value(fieldValue);
        const labelWidth = 58;
        const valueWidth = contentWidth - labelWidth - 4;
        const lines = doc.splitTextToSize(textValue, valueWidth);
        const rowHeight = Math.max(7, lines.length * 5 + 2);

        ensureSpace(rowHeight + 2);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(70, 70, 70);
        doc.text(label, margin, y);

        doc.setFont("helvetica", "normal");
        doc.setTextColor(35, 35, 35);
        doc.text(lines, margin + labelWidth, y);

        y += rowHeight;
        doc.setDrawColor(225, 225, 225);
        doc.line(margin, y - 2, margin + contentWidth, y - 2);
        y += 2;
      };

      // En-tête
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(22, 101, 52);
      doc.text("DOSSIER D'ALIGNEMENT", margin, y);
      y += 8;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(90, 90, 90);
      doc.text(
        `Document généré le ${new Date().toLocaleString("fr-FR")}`,
        margin,
        y
      );
      y += 9;

      doc.setDrawColor(22, 101, 52);
      doc.setLineWidth(0.6);
      doc.line(margin, y, pageWidth - margin, y);
      y += 10;

      // Identification
      addSection("1. Identification de l'alignement");
      addField("N° dossier", `#${value(alignment.id_align)}`);
      addField(
        "Statut",
        alignment.statut_alignement || alignment.status || "N/A"
      );
      addField("Date de création", formatDate(alignment.created_at));
      addField("Statut propriétaire", alignment.status_proprietaire);
      addField("Qualité demandeur", alignment.qualite_demandeur);

      // Demandeur
      addSection("2. Informations du demandeur");
      addField("Nom", alignment.nom_demandaire);
      addField("Prénom / mandataire", alignment.prenom_mandataire);
      addField("CIN / Passeport", alignment.cin_passeport_demandaire);
      addField("Adresse", alignment.adresse_demandaire);
      addField("Téléphone", alignment.telephone_demandaire);
      addField("Email", alignment.email_demandaire);

      // Terrain
      addSection("3. Informations du terrain");
      const terrain = alignment.terrain || {};
      addField("Adresse du terrain", terrain.adresse || alignment.adresse_terrain);
      addField("Référence terrain", terrain.reference || terrain.reference_fonciere);
      addField("Lot", terrain.lot || alignment.lot);
      addField("Parcelle", terrain.parcelle || alignment.parcelle);
      addField("Commune", terrain.commune || alignment.commune);
      addField("Fokontany", terrain.fokontany || alignment.fokontany);

      if (terrain.superficie !== undefined || alignment.superficie !== undefined) {
        addField(
          "Superficie",
          terrain.superficie !== undefined
            ? terrain.superficie
            : alignment.superficie
        );
      }

      if (terrain.latitude !== undefined || alignment.latitude !== undefined) {
        addField(
          "Latitude",
          terrain.latitude !== undefined ? terrain.latitude : alignment.latitude
        );
      }

      if (terrain.longitude !== undefined || alignment.longitude !== undefined) {
        addField(
          "Longitude",
          terrain.longitude !== undefined
            ? terrain.longitude
            : alignment.longitude
        );
      }

      // Informations complémentaires
      const excludedKeys = new Set([
        "id_align",
        "statut_alignement",
        "status",
        "created_at",
        "nom_demandaire",
        "prenom_mandataire",
        "cin_passeport_demandaire",
        "adresse_demandaire",
        "telephone_demandaire",
        "email_demandaire",
        "qualite_demandeur",
        "status_proprietaire",
        "terrain",
        "adresse_terrain",
        "lot",
        "parcelle",
        "commune",
        "fokontany",
        "superficie",
        "latitude",
        "longitude",
      ]);

      const extraEntries = Object.entries(alignment).filter(
        ([key, val]) =>
          !excludedKeys.has(key) &&
          val !== null &&
          val !== undefined &&
          val !== "" &&
          (typeof val !== "object" || Array.isArray(val))
      );

      if (extraEntries.length > 0) {
        addSection("4. Informations complémentaires");
        extraEntries.forEach(([key, val]) => {
          const label = key
            .replace(/_/g, " ")
            .replace(/\b\w/g, (letter) => letter.toUpperCase());

          addField(label, Array.isArray(val) ? val.join(", ") : val);
        });
      }

      // Pied de document
      ensureSpace(20);
      y += 5;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text(
        "Document généré automatiquement à partir des données de l'alignement.",
        margin,
        y
      );

      addPageNumber();

      const fileName = `alignement_${value(alignment.id_align)
        .replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

      doc.save(fileName);
    } catch (err) {
      console.error("Erreur lors de la génération du PDF :", err);
      setError(
        err?.message ||
          "Une erreur est survenue lors de la génération du PDF."
      );
    }
  };

  const viewDetails = (alignmentId) => {
    navigate(`/alignment-details/${alignmentId}`);
  };

  // ====================== LOADING ======================
  if (loading) {
    return (
      <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-200">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
        {isMobile && isSidebarOpen && (
          <div
            onClick={toggleSidebar}
            className="fixed inset-0 bg-transparent z-30 lg:hidden"
            style={{ pointerEvents: 'all' }}
          />
        )}
        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mx-auto"></div>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">Chargement des alignements...</p>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // ====================== RENDER ======================
  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-200">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />

      {isMobile && isSidebarOpen && (
        <div
          onClick={toggleSidebar}
          className="fixed inset-0 bg-transparent z-30 lg:hidden"
          style={{ pointerEvents: 'all' }}
        />
      )}

      <div className="lg:ml-65 flex-1 flex flex-col overflow-hidden">
        <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />

        <main className="flex-1 overflow-y-auto p-0 mt-25">
          {/* Header section */}
          <div className="bg-green-50 dark:bg-gray-900 p-6 mb-8 -mt-6">
            {/* Breadcrumb */}
            <nav className="flex items-center text-sm text-gray-600 dark:text-gray-400 mb-6" aria-label="Breadcrumb">
              <Link to="/" className="hover:text-green-600 dark:hover:text-green-400 transition-colors">
                Accueil
              </Link>
              <ChevronRight className="w-4 h-4 mx-2 text-gray-400 dark:text-gray-500" />
              <Link to="/dashboard" className="hover:text-green-600 dark:hover:text-green-400 transition-colors">
                Dashboard
              </Link>
              <ChevronRight className="w-4 h-4 mx-2 text-gray-400 dark:text-gray-500" />
              <span className="text-gray-900 dark:text-gray-200 font-medium">
                Liste des alignements
              </span>
            </nav>

            {/* Title */}
            <div className="mb-2 ml-4 mr-4 lg:ml-14 lg:mr-16">
              <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">
                Gestion des Alignements
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Suivi et analyse des demandes d'alignement à travers le territoire national.
              </p>
            </div>
          </div>

          {/* Contenu principal */}
          <div className="space-y-6 bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12 transition-colors duration-200">

            {/* ——— Stats Cards ——— */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {[
                { title: 'Total Demandes', value: totalDemandes.toLocaleString(), icon: FolderOpen },
                { title: 'En cours', value: enCours, icon: Clock },
                { title: 'Validés', value: valides, icon: CheckCircle2 },
                { title: 'Rejetés', value: rejetes, icon: XCircle },
              ].map((stat) => (
                <div
                  key={stat.title}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col justify-between min-h-[110px]"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{stat.title}</span>
                    <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                      <stat.icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight mt-2">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* ——— Filtres ——— */}
            <div className="flex flex-col lg:flex-row gap-3 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {/* Recherche optimisée */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Rechercher un alignement"
                  placeholder="Rechercher (n°, nom, CIN, adresse, téléphone, statut...)"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchInput('');
                      setSearchTerm('');
                    }
                  }}
                  className="w-full h-11 pl-10 pr-10 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-emerald-500/40 outline-none shadow-sm"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setSearchTerm('');
                    }}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-3">
                {/* Période */}
                <select
                  value={selectedPeriode}
                  onChange={(e) => setSelectedPeriode(e.target.value)}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[130px]"
                >
                  {PERIODES.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>

                {/* Statut */}
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[150px]"
                >
                  <option value="tous">Statut Tous</option>
                  {STATUS_ORDER.map((key) => (
                    <option key={key} value={key}>
                      {STATUS_CONFIG[key].label} ({statusCounts[key] || 0})
                    </option>
                  ))}
                </select>

                {/* Réinitialiser */}
                <button
                  type="button"
                  onClick={resetFilters}
                  disabled={activeFiltersCount === 0}
                  className="h-11 px-5 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-medium border border-gray-200 dark:border-gray-700 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Filter className="w-4 h-4" />
                  Réinitialiser
                  {activeFiltersCount > 0 && (
                    <span className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 rounded-full bg-[#269745] text-white text-xs font-semibold">
                      {activeFiltersCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* ——— Tableau ——— */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden ml-4 mr-4 lg:ml-20 lg:mr-20">
              {/* Header tableau */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 sm:px-6 py-5 border-b border-gray-100 dark:border-gray-700">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Dossiers Récents
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                    {filtered.length.toLocaleString()} résultat{filtered.length > 1 ? 's' : ''}
                    {activeFiltersCount > 0 && ` sur ${totalDemandes.toLocaleString()}`}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-gray-200 dark:border-gray-600 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    <Download className="w-4 h-4" />
                    Exporter
                  </button>
                  <button
                    onClick={() => navigate('/alignement')}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#269745] text-white text-sm font-medium hover:bg-[#1e7a38] transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Nouvel Alignement
                  </button>
                </div>
              </div>

              {/* Puces de statut (badges filtrants avec compteurs) */}
              <div className="flex flex-wrap items-center gap-2 px-4 sm:px-6 py-3 border-b border-gray-100 dark:border-gray-700">
                <button
                  type="button"
                  onClick={() => setSelectedStatus('tous')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition-all ${
                    selectedStatus === 'tous'
                      ? 'bg-gray-900 text-white ring-gray-900 dark:bg-white dark:text-gray-900 dark:ring-white'
                      : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 ring-gray-200 dark:ring-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
                  }`}
                >
                  Tous
                  <span className="opacity-70">{baseFiltered.length}</span>
                </button>

                {STATUS_ORDER.map((key) => {
                  const config = STATUS_CONFIG[key];
                  const active = selectedStatus === key;
                  const count = statusCounts[key] || 0;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedStatus(active ? 'tous' : key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ring-1 ring-inset transition-all ${
                        active
                          ? `${config.bg} ${config.text} ring-2 ${config.activeRing} shadow-sm`
                          : count === 0
                          ? 'bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 ring-gray-200 dark:ring-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700'
                          : `${config.bg} ${config.text} ${config.ring} hover:brightness-95`
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
                      {config.label}
                      <span className="opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Erreur */}
              {error && (
                <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-4 mx-4 sm:mx-6 mt-4 rounded-r-lg">
                  <div className="flex">
                    <AlertCircle className="h-5 w-5 text-red-500 dark:text-red-400 flex-shrink-0" />
                    <div className="ml-3">
                      <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                      <button
                        onClick={fetchAlignments}
                        className="mt-2 text-sm text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 font-medium"
                      >
                        Réessayer
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Empty state */}
              {filtered.length === 0 ? (
                <div className="text-center py-16 px-6">
                  <FileText className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-500" />
                  <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">Aucun alignement trouvé</h3>
                  <p className="mt-1 text-gray-500 dark:text-gray-400">
                    {activeFiltersCount > 0
                      ? "Aucun alignement ne correspond à vos critères de recherche."
                      : "Aucun alignement n'a été créé pour le moment."}
                  </p>
                  {activeFiltersCount > 0 && (
                    <button
                      onClick={resetFilters}
                      className="mt-6 inline-flex items-center px-4 py-2 rounded-xl text-sm font-medium text-white bg-[#269745] hover:bg-[#1e7a38] transition-colors"
                    >
                      Réinitialiser les filtres
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {/* Table */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-gray-100 dark:border-gray-700">
                          <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Référence
                          </th>
                          <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Demandeur
                          </th>
                          <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider hidden sm:table-cell">
                            Adresse terrain
                          </th>
                          <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider hidden md:table-cell">
                            Date de dépôt
                          </th>
                          <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            Statut
                          </th>
                          <th className="px-4 sm:px-6 py-3.5 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            {/* Actions */}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                        {paginated.map(({ item: alignment, key: statusKey }) => (
                          <tr
                            key={alignment.id_align}
                            className="hover:bg-gray-50/80 dark:hover:bg-gray-700/50 transition-colors"
                          >
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                AL-{String(alignment.id_align).padStart(4, '0')}
                              </span>
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <div className="text-gray-900 dark:text-white font-medium">
                                {alignment.nom_demandaire || 'N/A'}
                                {alignment.prenom_mandataire ? ` ${alignment.prenom_mandataire}` : ''}
                              </div>
                              {alignment.qualite_demandeur && (
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  {alignment.qualite_demandeur}
                                </div>
                              )}
                            </td>

                            <td className="px-4 sm:px-6 py-4 text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                              <div className="max-w-[200px] truncate">
                                {alignment.terrain?.adresse || alignment.adresse_demandaire || 'N/A'}
                              </div>
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden md:table-cell">
                              {formatDate(alignment.created_at)}
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              {renderStatusBadge(statusKey)}
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => viewDetails(alignment.id_align)}
                                  className="p-1.5 rounded-lg text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 dark:hover:text-emerald-400 transition-colors"
                                  title="Voir détails"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => generatePDF(alignment)}
                                  className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 dark:hover:text-red-400 transition-colors"
                                  title="Télécharger PDF"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                                <button className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 transition-colors">
                                  <MoreHorizontal className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 py-4 border-t border-gray-100 dark:border-gray-700">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      Affichage de{" "}
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {startIndex + 1}
                      </span>
                      –
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {Math.min(startIndex + itemsPerPage, filtered.length)}
                      </span>{" "}
                      sur{" "}
                      <span className="font-medium text-gray-700 dark:text-gray-300">
                        {filtered.length.toLocaleString()}
                      </span>{" "}
                      demandes
                    </p>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                        let pageNum;
                        if (totalPages <= 5) {
                          pageNum = i + 1;
                        } else if (currentPage <= 3) {
                          pageNum = i + 1;
                        } else if (currentPage >= totalPages - 2) {
                          pageNum = totalPages - 4 + i;
                        } else {
                          pageNum = currentPage - 2 + i;
                        }

                        return (
                          <button
                            key={pageNum}
                            onClick={() => setCurrentPage(pageNum)}
                            className={`h-8 w-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                              currentPage === pageNum
                                ? 'bg-[#269745] text-white'
                                : 'border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}

                      <button
                        onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        className="h-8 w-8 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default AlignmentListPage;