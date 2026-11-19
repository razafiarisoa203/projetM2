import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import Sidebar from '../components/Sidebar';
import HeaderDashboard from '../components/HeaderDashboard';
import { constructionService } from '../services/api/constructionSercvice';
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
import { authService } from '../services/api/authService';

/* ====================== CONFIG ====================== */

// Champs possibles contenant la commune dans l'objet construction (adapte si besoin)
const COMMUNE_FIELDS = [
  'commune',
  'commune_terrain',
  'communeTerrain',
  'commune_construction',
  'communeConstruction',
  'commune_proprietaire',
  'communeProprietaire',
  'ville',
];

// Statuts normalisés : clé -> libellé + couleurs (classes Tailwind statiques)
const STATUS_CONFIG = {
  recu: {
    label: 'Reçu',
    bg: 'bg-violet-50 dark:bg-violet-900/30',
    text: 'text-violet-700 dark:text-violet-300',
    ring: 'ring-violet-600/20',
    dot: 'bg-violet-500',
    activeRing: 'ring-violet-500',
  },
  en_cours: {
    label: 'En cours de traitement',
    bg: 'bg-amber-50 dark:bg-amber-900/30',
    text: 'text-amber-700 dark:text-amber-300',
    ring: 'ring-amber-600/20',
    dot: 'bg-amber-500',
    activeRing: 'ring-amber-500',
  },
  attente_validation: {
    label: 'En attente de validation',
    bg: 'bg-blue-50 dark:bg-blue-900/30',
    text: 'text-blue-700 dark:text-blue-300',
    ring: 'ring-blue-600/20',
    dot: 'bg-blue-500',
    activeRing: 'ring-blue-500',
  },
  attente_regularisation: {
    label: 'En attente de régularisation',
    bg: 'bg-orange-50 dark:bg-orange-900/30',
    text: 'text-orange-700 dark:text-orange-300',
    ring: 'ring-orange-600/20',
    dot: 'bg-orange-500',
    activeRing: 'ring-orange-500',
  },
  traite: {
    label: 'Traité',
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
const STATUS_ORDER = [
  'recu',
  'en_cours',
  'attente_validation',
  'attente_regularisation',
  'traite',
  'rejete',
];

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

// Transforme n'importe quelle valeur de statut de la base en clé normalisée
const getStatusKey = (value) => {
  const n = normalize(value).replace(/[_\-\s]+/g, ' ');
  if (!n) return 'inconnu';
  if (n.includes('regularisation')) return 'attente_regularisation';
  if (n.includes('attente')) return 'attente_validation';
  if (n.includes('rejet') || n.includes('refus')) return 'rejete';
  if (n.includes('cours')) return 'en_cours';
  if (n.includes('trait') || n.includes('approuv') || n.includes('valid')) return 'traite';
  if (n.includes('recu')) return 'recu';
  return 'inconnu';
};

const getCommune = (c) => {
  for (const field of COMMUNE_FIELDS) {
    if (c?.[field]) return String(c[field]).trim();
  }
  return '';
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

const ConstructionListPage = () => {
  const [constructions, setConstructions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filtres
  const [searchInput, setSearchInput] = useState('');   // saisie immédiate
  const [searchTerm, setSearchTerm] = useState('');     // valeur "debounced"
  const [selectedStatus, setSelectedStatus] = useState('tous');
  const [selectedPeriode, setSelectedPeriode] = useState('Tous');
  const [selectedCommune, setSelectedCommune] = useState('tous');
  const [currentPage, setCurrentPage] = useState(1);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const navigate = useNavigate();

  const itemsPerPage = 6;

  const resolveMandataireId = () => {
    try {
      const fromAuth = authService.getUserInfo() || {};
      const fromProfile = JSON.parse(sessionStorage.getItem("user_profile") || "{}");

      return (
        fromAuth.id_citizen ||
        fromAuth.citizen_id ||
        fromAuth.citizen?.id_citizen ||
        fromProfile.id_citizen ||
        fromProfile.citizen?.id_citizen ||
        null
      );
    } catch {
      return null;
    }
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  const fetchConstructions = async () => {
    try {
      setLoading(true);
      setError("");

      const idMandataire = resolveMandataireId();

      if (!idMandataire) {
        setConstructions([]);
        setError("Utilisateur non identifié. Reconnectez-vous.");
        return;
      }

      const list = await constructionService.getConstructionMandataire(idMandataire);
      setConstructions(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error("Erreur:", err);
      setError("Impossible de charger les permis de construction.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConstructions();
  }, []);

  // Debounce de la recherche (250 ms)
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(searchInput), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Retour page 1 à chaque changement de filtre
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStatus, selectedPeriode, selectedCommune]);

  /* ---------- Données enrichies (calculées une seule fois) ---------- */
  const records = useMemo(
    () =>
      constructions.map((c) => {
        const ref = `pc-${String(c.id_const).padStart(4, '0')}`;
        const key = getStatusKey(c.statut_construction);
        const commune = getCommune(c);
        const cin = String(c.cinProprietaire ?? '');

        const haystack = normalize(
          [
            ref,
            ref.replace('-', ''),
            c.id_const,
            c.nomProprietaire,
            c.civiliteProprietaire,
            cin,
            cin.replace(/\s/g, ''),
            c.adresseProprietaire,
            c.natureTravaux,
            c.typeAffectation,
            commune,
            STATUS_CONFIG[key].label,
          ]
            .filter(Boolean)
            .join(' ')
        );

        return { item: c, key, commune, haystack, time: toWallMs(c.created_at) };
      }),
    [constructions]
  );

  // Liste dynamique des communes présentes dans les données
  const communeOptions = useMemo(() => {
    const map = new Map();
    records.forEach((r) => {
      if (r.commune) map.set(normalize(r.commune), r.commune);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [records]);

  /* ---------- Filtrage ---------- */
  // 1) Recherche + période + commune (sert aussi aux compteurs des puces)
  const baseFiltered = useMemo(() => {
    const terms = normalize(searchTerm).split(/\s+/).filter(Boolean);
    const communeNorm = normalize(selectedCommune);

    return records.filter((r) => {
      if (terms.length && !terms.every((t) => r.haystack.includes(t))) return false;
      if (!matchesPeriod(r.time, selectedPeriode)) return false;
      if (selectedCommune !== 'tous' && normalize(r.commune) !== communeNorm) return false;
      return true;
    });
  }, [records, searchTerm, selectedPeriode, selectedCommune]);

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
  const traitesMois = records.filter((r) => r.key === 'traite').length;
  const rejetes = records.filter((r) => r.key === 'rejete').length;
  const tauxRejet = totalDemandes > 0 ? ((rejetes / totalDemandes) * 100).toFixed(1) : '0';

  /* ---------- Pagination ---------- */
  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginated = filtered.slice(startIndex, startIndex + itemsPerPage);

  /* ---------- Filtres actifs / reset ---------- */
  const activeFiltersCount =
    (searchTerm.trim() ? 1 : 0) +
    (selectedStatus !== 'tous' ? 1 : 0) +
    (selectedPeriode !== 'Tous' ? 1 : 0) +
    (selectedCommune !== 'tous' ? 1 : 0);

  const resetFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setSelectedStatus('tous');
    setSelectedPeriode('Tous');
    setSelectedCommune('tous');
    setCurrentPage(1);
  };

  const generatePDF = (construction) => {
    console.log("Génération du PDF pour le permis:", construction.id_const);
    alert(`Génération du PDF pour le permis #${construction.id_const}`);
  };

  const viewDetails = (constructionId) => {
    navigate(`/permis-details/${constructionId}`);
  };

  /* ---------- Badge de statut (cliquable = filtre) ---------- */
  const StatusBadge = ({ statusKey }) => {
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

  // ====================== LOADING ======================
  if (loading) {
    return (
      <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex">
        <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
        {isMobile && isSidebarOpen && (
          <div onClick={toggleSidebar} className="fixed inset-0 bg-black/40 z-30 lg:hidden" />
        )}
        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mx-auto"></div>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">
                    Chargement des permis de construction...
                  </p>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  // ====================== MAIN RENDER ======================
  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
      {isMobile && isSidebarOpen && (
        <div onClick={toggleSidebar} className="fixed inset-0 bg-black/40 z-30 lg:hidden" />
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
                Liste des permis de construction
              </span>
            </nav>

            {/* Title */}
            <div className="mb-2 ml-4 mr-4 lg:ml-14 lg:mr-16">
              <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">
                Gestion des Permis de Construire
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Suivi et analyse des demandes d'autorisation à travers le territoire national.
              </p>
            </div>
          </div>

          {/* Contenu principal */}
          <div className="space-y-6 bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12">

            {/* ——— Stats Cards ——— */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {[
                { title: 'Total Demandes', value: totalDemandes.toLocaleString(), icon: FolderOpen },
                { title: 'Traités (Mois)', value: traitesMois, icon: CheckCircle2 },
                { title: 'Temps de réponse', value: '12j', icon: Clock },
                { title: 'Taux de rejet', value: `${tauxRejet}%`, icon: XCircle },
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
                  aria-label="Rechercher un permis"
                  placeholder="Rechercher (n°, nom, CIN, adresse, travaux, statut...)"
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

                {/* Commune (liste générée depuis les données) */}
                <select
                  value={selectedCommune}
                  onChange={(e) => setSelectedCommune(e.target.value)}
                  disabled={communeOptions.length === 0}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[160px] disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="tous">
                    {communeOptions.length === 0 ? 'Commune non renseignée' : 'Commune Toutes'}
                  </option>
                  {communeOptions.map((commune) => (
                    <option key={commune} value={commune}>{commune}</option>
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
                    onClick={() => navigate('/permis')}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#269745] text-white text-sm font-medium hover:bg-[#1e7a38] transition-colors shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    Nouveau Permis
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
                        onClick={fetchConstructions}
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
                  <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">Aucun permis trouvé</h3>
                  <p className="mt-1 text-gray-500 dark:text-gray-400">
                    {activeFiltersCount > 0
                      ? "Aucun permis ne correspond à vos critères de recherche."
                      : "Aucun permis de construction n'a été créé pour le moment."}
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
                            Type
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
                        {paginated.map(({ item: construction, key: statusKey }) => (
                          <tr
                            key={construction.id_const}
                            className="hover:bg-gray-50/80 dark:hover:bg-gray-700/50 transition-colors"
                          >
                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                PC-{String(construction.id_const).padStart(4, '0')}
                              </span>
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <div className="text-gray-900 dark:text-white font-medium">
                                {construction.nomProprietaire || 'N/A'}
                              </div>
                              {construction.civiliteProprietaire && (
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  {construction.civiliteProprietaire}
                                </div>
                              )}
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                              {construction.typeAffectation || construction.natureTravaux || 'N/A'}
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden md:table-cell">
                              {formatDate(construction.created_at)}
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                              <StatusBadge statusKey={statusKey} />
                            </td>

                            <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  onClick={() => viewDetails(construction.id_const)}
                                  className="p-1.5 rounded-lg text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 dark:hover:text-emerald-400 transition-colors"
                                  title="Voir détails"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => generatePDF(construction)}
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

export default ConstructionListPage;