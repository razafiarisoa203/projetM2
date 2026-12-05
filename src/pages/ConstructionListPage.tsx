import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import { constructionService } from "../services/api/constructionSercvice";
import { alignmentService } from "../services/api/alignmentService";
import { authService } from "../services/api/authService";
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
  X,
} from "lucide-react";
import { generateArreteAttachment } from "../utils/arreteConstruction";

/* ====================== CONFIG ====================== */

// Champs possibles contenant la commune dans l'objet construction (adapte si besoin)
const COMMUNE_FIELDS = [
  "commune",
  "commune_terrain",
  "communeTerrain",
  "commune_construction",
  "communeConstruction",
  "commune_proprietaire",
  "communeProprietaire",
  "ville",
];

// Statuts normalisés : clé -> libellé + couleurs (classes Tailwind statiques)
const STATUS_CONFIG = {
  recu: {
    label: "Reçu",
    bg: "bg-violet-50 dark:bg-violet-900/30",
    text: "text-violet-700 dark:text-violet-300",
    ring: "ring-violet-600/20",
    dot: "bg-violet-500",
    activeRing: "ring-violet-500",
  },
  en_cours: {
    label: "En cours de traitement",
    bg: "bg-amber-50 dark:bg-amber-900/30",
    text: "text-amber-800 dark:text-amber-300",
    ring: "ring-amber-600/20",
    dot: "bg-amber-500",
    activeRing: "ring-amber-500",
  },
  attente_validation: {
    label: "En attente de validation",
    bg: "bg-blue-50 dark:bg-blue-900/30",
    text: "text-blue-700 dark:text-blue-300",
    ring: "ring-blue-600/20",
    dot: "bg-blue-500",
    activeRing: "ring-blue-500",
  },
  attente_regularisation: {
    label: "En attente de régularisation",
    bg: "bg-orange-50 dark:bg-orange-900/30",
    text: "text-orange-700 dark:text-orange-300",
    ring: "ring-orange-600/20",
    dot: "bg-orange-500",
    activeRing: "ring-orange-500",
  },
  traite: {
    label: "Traité",
    bg: "bg-emerald-50 dark:bg-emerald-900/30",
    text: "text-emerald-700 dark:text-emerald-300",
    ring: "ring-emerald-600/20",
    dot: "bg-emerald-500",
    activeRing: "ring-emerald-500",
  },
  rejete: {
    label: "Rejeté",
    bg: "bg-red-50 dark:bg-red-900/30",
    text: "text-red-700 dark:text-red-300",
    ring: "ring-red-600/20",
    dot: "bg-red-500",
    activeRing: "ring-red-500",
  },
  inconnu: {
    label: "Inconnu",
    bg: "bg-gray-100 dark:bg-gray-700",
    text: "text-gray-700 dark:text-gray-300",
    ring: "ring-gray-600/20",
    dot: "bg-gray-400",
    activeRing: "ring-gray-400",
  },
};

// Ordre d'affichage dans le select et les puces
const STATUS_ORDER = [
  "recu",
  "en_cours",
  "attente_validation",
  "attente_regularisation",
  "traite",
  "rejete",
];

const PERIODES = [
  { value: "Tous", label: "Période Tous" },
  { value: "mois", label: "Ce mois" },
  { value: "3mois", label: "3 derniers mois" },
  { value: "annee", label: "Cette année" },
];

const MONTHS_FR = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

// L'API envoie l'heure "mur" de Madagascar (UTC+3) avec un Z trompeur
const MG_OFFSET_MS = 3 * 60 * 60 * 1000;

/* ====================== HELPERS ====================== */

// Minuscules, sans accents, sans espaces superflus
const normalize = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

// Convertit la date API en "temps mur" (ms) en ignorant le Z
const toWallMs = (dateString) => {
  if (!dateString) return null;
  const s = String(dateString).trim();
  const m = s.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (m) {
    const [, y, mo, d, h = "00", mi = "00", sec = "00"] = m;
    return Date.UTC(+y, +mo - 1, +d, +h, +mi, +sec);
  }
  const t = new Date(s).getTime();
  return Number.isNaN(t) ? null : t + MG_OFFSET_MS;
};

const nowWallMs = () => Date.now() + MG_OFFSET_MS;

const formatDate = (dateString) => {
  const ms = toWallMs(dateString);
  if (ms === null) return "N/A";
  const d = new Date(ms);
  return `${String(d.getUTCDate()).padStart(2, "0")} ${
    MONTHS_FR[d.getUTCMonth()]
  } ${d.getUTCFullYear()}`;
};

// Transforme n'importe quelle valeur de statut de la base en clé normalisée
const getStatusKey = (value) => {
  const n = normalize(value).replace(/[_\-\s]+/g, " ");
  if (!n) return "inconnu";
  if (n.includes("regularisation")) return "attente_regularisation";
  if (n.includes("attente")) return "attente_validation";
  if (n.includes("rejet") || n.includes("refus")) return "rejete";
  if (n.includes("cours")) return "en_cours";
  if (n.includes("trait") || n.includes("approuv") || n.includes("valid"))
    return "traite";
  if (n.includes("recu")) return "recu";
  return "inconnu";
};

const getCommune = (c) => {
  for (const field of COMMUNE_FIELDS) {
    if (c?.[field]) return String(c[field]).trim();
  }
  return "";
};

const matchesPeriod = (ms, periode) => {
  if (periode === "Tous") return true;
  if (ms === null) return false;

  const d = new Date(ms);
  const now = new Date(nowWallMs());

  if (periode === "mois") {
    return (
      d.getUTCFullYear() === now.getUTCFullYear() &&
      d.getUTCMonth() === now.getUTCMonth()
    );
  }
  if (periode === "3mois") {
    const limit = new Date(nowWallMs());
    limit.setUTCMonth(limit.getUTCMonth() - 3);
    return ms >= limit.getTime();
  }
  if (periode === "annee") {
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
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("tous");
  const [selectedPeriode, setSelectedPeriode] = useState("Tous");
  const [selectedCommune, setSelectedCommune] = useState("tous");
  const [currentPage, setCurrentPage] = useState(1);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const navigate = useNavigate();

  const itemsPerPage = 6;

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  /**
   * Les permis sont liés à un alignement.
   * On part des alignements du mandataire (demandeur) connecté,
   * puis on ne garde que les constructions dont la référence d'alignement
   * correspond à l'un de ces alignements.
   */
  const fetchConstructions = async () => {
    try {
      setLoading(true);
      setError("");

      // 1) Alignements du citoyen connecté (contiennent id_mandataire + référence)
      const alignments = await alignmentService.getAllAlignment();
      const alignmentList = Array.isArray(alignments) ? alignments : [];

      const refSet = new Set();
      const idAlignSet = new Set();

      alignmentList.forEach((a) => {
        const ref =
          a?.referenceAlignement ||
          a?.reference ||
          a?.ref_alignement ||
          a?.refAlignement ||
          null;
        if (ref) refSet.add(String(ref).trim().toUpperCase());

        const idAlign = a?.id_align ?? a?.id ?? null;
        if (idAlign != null && idAlign !== "") {
          idAlignSet.add(String(idAlign));
        }
      });

      // Aucun alignement pour ce demandeur → aucune construction à afficher
      if (refSet.size === 0 && idAlignSet.size === 0) {
        setConstructions([]);
        return;
      }

      // 2) Récupérer les constructions (endpoint global) puis filtrer côté client
      //    via la référence d'alignement / id_align (lien métier réel)
      let all = [];
      try {
        all = await constructionService.getConstructions();
      } catch (e) {
        console.warn("[ConstructionList] getConstructions a échoué, repli par références:", e);
        all = [];
      }
      all = Array.isArray(all) ? all : [];

      // Repli : si l'API globale est vide, tenter une recherche par référence
      if (all.length === 0 && refSet.size > 0) {
        const byRef = await Promise.all(
          [...refSet].map(async (ref) => {
            try {
              const row = await constructionService.getConstructionByReferenceAlignement(ref);
              if (!row) return [];
              return Array.isArray(row) ? row : [row];
            } catch {
              return [];
            }
          })
        );
        all = byRef.flat();
      }

      const mine = all.filter((c) => {
        const cRef = String(
          c?.referenceAlignement ||
            c?.reference_alignement ||
            c?.reference ||
            c?.ref_alignement ||
            ""
        )
          .trim()
          .toUpperCase();
        const cIdAlign = c?.id_align != null ? String(c.id_align) : "";

        if (cRef && refSet.has(cRef)) return true;
        if (cIdAlign && idAlignSet.has(cIdAlign)) return true;
        return false;
      });

      // Dédupliquer par id_const si présent
      const seen = new Set();
      const unique = [];
      for (const c of mine) {
        const key = c?.id_const ?? c?.id ?? JSON.stringify(c);
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(c);
      }

      setConstructions(unique);
    } catch (err) {
      console.error("Erreur:", err);
      setError(
        err?.message || "Impossible de charger les permis de construction."
      );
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
        const ref = `pc-${String(c.id_const).padStart(4, "0")}`;
        const key = getStatusKey(c.statut_construction);
        const commune = getCommune(c);
        const cin = String(c.cinProprietaire ?? "");

        const haystack = normalize(
          [
            ref,
            ref.replace("-", ""),
            c.id_const,
            c.nomProprietaire,
            c.civiliteProprietaire,
            cin,
            cin.replace(/\s/g, ""),
            c.adresseProprietaire,
            c.natureTravaux,
            c.typeAffectation,
            commune,
            STATUS_CONFIG[key].label,
          ]
            .filter(Boolean)
            .join(" ")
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
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, "fr"));
  }, [records]);

  /* ---------- Filtrage ---------- */
  const baseFiltered = useMemo(() => {
    const terms = normalize(searchTerm).split(/\s+/).filter(Boolean);
    const communeNorm = normalize(selectedCommune);

    return records.filter((r) => {
      if (terms.length && !terms.every((t) => r.haystack.includes(t)))
        return false;
      if (!matchesPeriod(r.time, selectedPeriode)) return false;
      if (selectedCommune !== "tous" && normalize(r.commune) !== communeNorm)
        return false;
      return true;
    });
  }, [records, searchTerm, selectedPeriode, selectedCommune]);

  const statusCounts = useMemo(() => {
    const counts = {};
    baseFiltered.forEach((r) => {
      counts[r.key] = (counts[r.key] || 0) + 1;
    });
    return counts;
  }, [baseFiltered]);

  const filtered = useMemo(() => {
    const list =
      selectedStatus === "tous"
        ? baseFiltered
        : baseFiltered.filter((r) => r.key === selectedStatus);
    return [...list].sort((a, b) => (b.time || 0) - (a.time || 0));
  }, [baseFiltered, selectedStatus]);

  /* ---------- Stats globales ---------- */
  const totalDemandes = records.length;
  const traitesMois = records.filter((r) => r.key === "traite").length;
  const rejetes = records.filter((r) => r.key === "rejete").length;
  const tauxRejet =
    totalDemandes > 0 ? ((rejetes / totalDemandes) * 100).toFixed(1) : "0";

  /* ---------- Pagination ---------- */
  const totalPages = Math.ceil(filtered.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginated = filtered.slice(startIndex, startIndex + itemsPerPage);

  /* ---------- Filtres actifs / reset ---------- */
  const activeFiltersCount =
    (searchTerm.trim() ? 1 : 0) +
    (selectedStatus !== "tous" ? 1 : 0) +
    (selectedPeriode !== "Tous" ? 1 : 0) +
    (selectedCommune !== "tous" ? 1 : 0);

  const resetFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setSelectedStatus("tous");
    setSelectedPeriode("Tous");
    setSelectedCommune("tous");
    setCurrentPage(1);
  };

  const [arreteLoadingId, setArreteLoadingId] = useState(null);

  /** Arrêté téléchargeable uniquement si le dossier est traité */
  const canDownloadArrete = (statusKey) => statusKey === "traite";

  const generatePDF = async (construction, statusKey) => {
    if (!canDownloadArrete(statusKey)) {
      alert("L'arrêté d'autorisation de construire n'est disponible que pour les dossiers traités.");
      return;
    }
    const id = construction?.id_const ?? construction?.id;
    if (id == null) return;
    const loadingKey = String(id);
    if (arreteLoadingId) return;
    setArreteLoadingId(loadingKey);
    try {
      // Dossier détaillé pour le PDF (même principe que côté commune)
      let dossier = { _raw: construction, id, status: construction?.statut_construction };
      try {
        const detail = await constructionService.getConstructionById(id);
        if (detail) {
          dossier = detail?._raw
            ? detail
            : { _raw: detail, id, status: detail?.statut_construction || construction?.statut_construction };
        }
      } catch (e) {
        console.warn("[ConstructionList] détail KO, fallback liste:", e);
      }
      const out = await generateArreteAttachment(dossier);
      const url = URL.createObjectURL(out.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = out.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("[ConstructionList] génération arrêté échouée:", e);
      alert("Impossible de générer l'arrêté. Réessayez.");
    } finally {
      setArreteLoadingId(null);
    }
  };

  const viewDetails = (constructionId) => {
    navigate(`/permis-details/${constructionId}`);
  };

  /* ---------- Badge de statut (cliquable = filtre) ---------- */
  const StatusBadge = ({ statusKey }) => {
    const config = STATUS_CONFIG[statusKey] || STATUS_CONFIG.inconnu;
    const isActive = selectedStatus === statusKey;
    const clickable = statusKey !== "inconnu";

    return (
      <button
        type="button"
        disabled={!clickable}
        onClick={() => setSelectedStatus(isActive ? "tous" : statusKey)}
        title={
          clickable
            ? isActive
              ? "Retirer le filtre"
              : `Filtrer : ${config.label}`
            : undefined
        }
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
          config.bg
        } ${config.text} ${
          clickable
            ? "cursor-pointer hover:brightness-95"
            : "cursor-default"
        } ${isActive ? `ring-2 ${config.activeRing}` : ""}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </button>
    );
  };

  /* ---------- Layout commun (sidebar + header fixes, style DashboardClient) ---------- */
  const Shell = ({ children }) => (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar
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
        {children}
      </div>
    </div>
  );

  const thClass =
    "px-6 py-4 text-left text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider";

  const selectClass =
    "h-10 px-3 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-[#269745]/30 outline-none";

  // ====================== LOADING ======================
  if (loading) {
    return (
      <Shell>
        <main className="flex-1 pt-[72px]">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#269745] mx-auto" />
              <p className="mt-4 text-gray-600 dark:text-gray-400">
                Chargement des permis de construction...
              </p>
            </div>
          </div>
        </main>
      </Shell>
    );
  }

  const statCards = [
    {
      title: "Total Demandes",
      value: totalDemandes.toLocaleString(),
      icon: FolderOpen,
    },
    { title: "Traités (Mois)", value: traitesMois, icon: CheckCircle2 },
    { title: "Temps de réponse", value: "12j", icon: Clock },
    { title: "Taux de rejet", value: `${tauxRejet}%`, icon: XCircle },
  ];

  // ====================== MAIN RENDER ======================
  return (
    <Shell>
      <main className="flex-1 pt-[72px]">
        <div className="px-4 sm:px-8 lg:px-12 py-10 space-y-8">
          {/* ——— Titre ——— */}
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white tracking-tight">
              Gestion des Permis de Construire
            </h1>
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              Suivi et analyse des demandes d'autorisation à travers le territoire national
            </p>
          </div>

          {/* ——— Stats Cards ——— */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {statCards.map((stat) => (
              <div
                key={stat.title}
                className="bg-white dark:bg-gray-800 rounded-2xl px-6 py-5 border border-gray-200/70 dark:border-gray-700 min-h-[128px] flex flex-col justify-between"
              >
                <div className="flex items-start justify-between">
                  <span className="text-sm text-gray-600 dark:text-gray-400">
                    {stat.title}
                  </span>
                  <stat.icon className="w-5 h-5 text-[#269745]" />
                </div>
                <p className="text-4xl font-bold text-gray-900 dark:text-white tracking-tight">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {/* Erreur */}
          {error && (
            <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-4 rounded-r-lg">
              <div className="flex">
                <AlertCircle className="h-5 w-5 text-red-500 dark:text-red-400 flex-shrink-0" />
                <div className="ml-3">
                  <p className="text-sm text-red-700 dark:text-red-300">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={fetchConstructions}
                    className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline font-medium"
                  >
                    Réessayer
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ——— Filtres ——— */}
          <div className="flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
              <input
                type="text"
                aria-label="Rechercher un permis"
                placeholder="Rechercher (n°, nom, CIN, adresse, travaux, statut...)"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchInput("");
                    setSearchTerm("");
                  }
                }}
                className="w-full h-10 pl-9 pr-9 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-[#269745]/30 outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearchTerm("");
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
                className={`${selectClass} min-w-[135px]`}
              >
                {PERIODES.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>

              {/* Commune */}
              <select
                value={selectedCommune}
                onChange={(e) => setSelectedCommune(e.target.value)}
                disabled={communeOptions.length === 0}
                className={`${selectClass} min-w-[160px] disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                <option value="tous">
                  {communeOptions.length === 0
                    ? "Commune non renseignée"
                    : "Commune Toutes"}
                </option>
                {communeOptions.map((commune) => (
                  <option key={commune} value={commune}>
                    {commune}
                  </option>
                ))}
              </select>

              {/* Statut */}
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className={`${selectClass} min-w-[155px]`}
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
                className="h-10 px-4 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm font-medium border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 overflow-hidden">
            {/* Header tableau */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-6 border-b border-gray-100 dark:border-gray-700">
              <div>
                <h2 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">
                  Dossiers Récents
                </h2>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {filtered.length.toLocaleString()} résultat
                  {filtered.length > 1 ? "s" : ""}
                  {activeFiltersCount > 0 &&
                    ` sur ${totalDemandes.toLocaleString()}`}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-gray-200 dark:border-gray-700 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Exporter
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/permis")}
                  className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#269745] text-white text-sm font-medium hover:bg-[#1e7a38] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Nouveau Permis
                </button>
              </div>
            </div>

            {/* Puces de statut (badges filtrants avec compteurs) */}
            <div className="flex flex-wrap items-center gap-2 px-6 py-3.5 border-b border-gray-100 dark:border-gray-700">
              <button
                type="button"
                onClick={() => setSelectedStatus("tous")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                  selectedStatus === "tous"
                    ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                    : "bg-gray-100 dark:bg-gray-700/60 text-gray-700 dark:text-gray-300 hover:bg-gray-200/70 dark:hover:bg-gray-700"
                }`}
              >
                Tous
                <span className="opacity-75">{baseFiltered.length}</span>
              </button>

              {STATUS_ORDER.map((key) => {
                const config = STATUS_CONFIG[key];
                const active = selectedStatus === key;
                const count = statusCounts[key] || 0;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedStatus(active ? "tous" : key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                      active
                        ? `${config.bg} ${config.text} ring-2 ${config.activeRing}`
                        : count === 0
                        ? "bg-gray-50 dark:bg-gray-800 text-gray-400 dark:text-gray-500 border border-gray-200/70 dark:border-gray-700 hover:bg-gray-100/60 dark:hover:bg-gray-700/50"
                        : `${config.bg} ${config.text} hover:brightness-95`
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
                    {config.label}
                    <span className="opacity-75">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Empty state */}
            {filtered.length === 0 ? (
              <div className="text-center py-16 px-6">
                <FileText className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-500" />
                <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-white">
                  Aucun permis trouvé
                </h3>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  {activeFiltersCount > 0
                    ? "Aucun permis ne correspond à vos critères de recherche."
                    : "Aucun permis de construction n'a été créé pour le moment."}
                </p>
                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="mt-6 inline-flex items-center px-4 py-2 rounded-lg text-sm font-medium text-white bg-[#269745] hover:bg-[#1e7a38] transition-colors"
                  >
                    Réinitialiser les filtres
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/40">
                        <th className={thClass}>Référence</th>
                        <th className={thClass}>Demandeur</th>
                        <th className={`${thClass} hidden sm:table-cell`}>
                          Type
                        </th>
                        <th className={`${thClass} hidden md:table-cell`}>
                          Date de dépôt
                        </th>
                        <th className={thClass}>Statut</th>
                        <th className={`${thClass} text-right`}>
                          {/* Actions */}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {paginated.map(({ item: construction, key: statusKey }) => (
                        <tr
                          key={construction.id_const}
                          className="hover:bg-gray-50/70 dark:hover:bg-gray-700/40 transition-colors"
                        >
                          <td className="px-6 py-5 whitespace-nowrap">
                            <span className="font-mono text-[13px] font-medium text-[#269745]">
                              PC-{String(construction.id_const).padStart(4, "0")}
                            </span>
                          </td>

                          <td className="px-6 py-5 whitespace-nowrap">
                            <div className="text-gray-900 dark:text-white font-medium">
                              {construction.nomProprietaire || "N/A"}
                            </div>
                            {construction.civiliteProprietaire && (
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {construction.civiliteProprietaire}
                              </div>
                            )}
                          </td>

                          <td className="px-6 py-5 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                            {construction.typeAffectation ||
                              construction.natureTravaux ||
                              "N/A"}
                          </td>

                          <td className="px-6 py-5 whitespace-nowrap text-gray-500 dark:text-gray-400 hidden md:table-cell">
                            {formatDate(construction.created_at)}
                          </td>

                          <td className="px-6 py-5 whitespace-nowrap">
                            <StatusBadge statusKey={statusKey} />
                          </td>

                          <td className="px-6 py-5 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => viewDetails(construction.id_const)}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-[#269745] hover:bg-emerald-50 dark:hover:bg-emerald-900/30 dark:hover:text-emerald-400 transition-colors"
                                title="Voir détails"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              {canDownloadArrete(statusKey) && (
                                <button
                                  type="button"
                                  onClick={() => generatePDF(construction, statusKey)}
                                  disabled={arreteLoadingId === String(construction.id_const)}
                                  className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-900/30 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                                  title="Télécharger l'arrêté d'autorisation de construire"
                                >
                                  <Download className="w-4 h-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => viewDetails(construction.id_const)}
                                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200 transition-colors"
                                aria-label="Plus d'options"
                              >
                                <MoreHorizontal className="w-5 h-5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-gray-100 dark:border-gray-700">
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
                      type="button"
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(prev - 1, 1))
                      }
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
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`h-8 w-8 flex items-center justify-center rounded-lg text-sm font-medium transition-colors ${
                            currentPage === pageNum
                              ? "bg-[#269745] text-white"
                              : "border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                      }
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
    </Shell>
  );
};

export default ConstructionListPage;