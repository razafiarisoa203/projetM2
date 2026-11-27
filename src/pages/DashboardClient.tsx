// src/pages/DashboardClient.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import { alignmentService } from "../services/api/alignmentService";
import { constructionService } from "../services/api/constructionSercvice";
import { authService } from "../services/api/authService";
import {
  Search,
  FolderClock,
  FileCheck2,
  Ruler,
  Mountain,
  Building2,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  MoreHorizontal,
  AlertCircle,
} from "lucide-react";

/** Fuseau Madagascar — évite le décalage d'heure selon le navigateur */
const APP_TIMEZONE = "Indian/Antananarivo";

/**
 * Parse la date API comme une heure "mur" de Madagascar (UTC+3),
 * en ignorant le Z trompeur envoyé par l'API.
 * Retourne un objet Date correspondant au vrai instant, ou null.
 */
const parseApiDate = (dateString) => {
  if (!dateString) return null;
  const s = String(dateString).trim();

  const match = s.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
  );

  if (match) {
    const [, year, month, day, hour, minute, second = "00"] = match;
    // Heure mur Madagascar (UTC+3) -> instant UTC réel
    const utcMs = Date.UTC(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour) - 3,
      Number(minute),
      Number(second)
    );
    return new Date(utcMs);
  }

  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * Affiche la date API sans conversion de fuseau.
 * Ex: "2026-10-16T22:13:51.334Z" → "16/10/2026 22:13:51"
 */
const formatDate = (dateString) => {
  if (!dateString) return "N/A";

  const s = String(dateString).trim();

  const match = s.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
  );

  if (match) {
    const [, year, month, day, hour, minute, second = "00"] = match;
    return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
  }

  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d
    .toLocaleString("fr-FR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "UTC",
    })
    .replace(",", "");
};

/** Affiche une date relative simple (ex: "Il y a 2 heures") */
const formatRelativeDate = (dateString) => {
  if (!dateString) return "N/A";

  const d = parseApiDate(dateString);
  if (!d) return formatDate(dateString);

  const now = new Date();
  // Jamais de valeur négative (décalage d'horloge possible)
  const diffMs = Math.max(0, now - d);
  const diffMin = Math.floor(diffMs / 60000);
  const diffH = Math.floor(diffMs / 3600000);
  const diffD = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  if (diffH < 24) return `Il y a ${diffH} heure${diffH > 1 ? "s" : ""}`;
  if (diffD === 1) {
    const hhmm = d.toLocaleTimeString("fr-FR", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: APP_TIMEZONE,
    });
    return `Hier à ${hhmm}`;
  }
  if (diffD < 7) return `Il y a ${diffD} jours`;
  return formatDate(dateString);
};

const normalizeStatus = (status) =>
  String(status ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .trim();

const getStatusCategory = (status) => {
  const normalized = normalizeStatus(status);
  if (!normalized) return "unknown";
  if (normalized.includes("rejet") || normalized.includes("refus")) {
    return "rejected";
  }
  if (normalized.includes("attente")) return "pending";
  if (normalized.includes("cours")) return "in_progress";
  if (normalized.includes("recu")) return "received";
  if (
    normalized.includes("approuv") ||
    normalized.includes("valid") ||
    normalized === "traite" ||
    normalized.startsWith("traite ") ||
    normalized.includes("delivr")
  ) {
    return "approved";
  }
  return "unknown";
};

const DashboardClient = () => {
  const [alignments, setAlignments] = useState([]);
  const [constructions, setConstructions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("tous");
  const [selectedType, setSelectedType] = useState("tous");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [showAll, setShowAll] = useState(false); // false = 5 récentes, true = tout + pagination
  const [currentPage, setCurrentPage] = useState(1);
  const navigate = useNavigate();

  const itemsPerPage = 5;

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  const userData = authService.getUserInfo();
  const id_citizen = userData?.id_citizen;
  const mandataireId = id_citizen;

  const fetchAlignments = async () => {
    try {
      const data = await alignmentService.getAllAlignment(mandataireId);
      setAlignments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Erreur de récupération des alignements");
      console.error("Erreur:", err);
    }
  };

  const fetchConstructions = async () => {
    try {
      if (!mandataireId) {
        setConstructions([]);
        return;
      }
      const list =
        await constructionService.getConstructionMandataire(mandataireId);
      setConstructions(Array.isArray(list) ? list : []);
    } catch (err) {
      setError(
        err.message || "Erreur de récupération des permis de construction"
      );
      console.error("Erreur:", err);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      setError("");
      try {
        await Promise.all([fetchAlignments(), fetchConstructions()]);
      } catch (err) {
        setError("Erreur lors du chargement des données");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // Badge de statut (pastille colorée, comme sur le design)
  const getStatusBadge = (status) => {
    const category = getStatusCategory(status);

    let config = {
      bg: "bg-gray-100 dark:bg-gray-700",
      text: "text-gray-700 dark:text-gray-300",
      dot: "bg-gray-400",
      label: status || "Inconnu",
    };

    if (category === "in_progress" || category === "received") {
      config = {
        bg: "bg-amber-50 dark:bg-amber-900/30",
        text: "text-amber-800 dark:text-amber-300",
        dot: "bg-amber-500",
        label: "En cours",
      };
    } else if (category === "approved") {
      config = {
        bg: "bg-emerald-50 dark:bg-emerald-900/30",
        text: "text-emerald-700 dark:text-emerald-300",
        dot: "bg-emerald-500",
        label: "Validé",
      };
    } else if (category === "rejected") {
      config = {
        bg: "bg-red-50 dark:bg-red-900/30",
        text: "text-red-700 dark:text-red-300",
        dot: "bg-red-500",
        label: "Rejeté",
      };
    } else if (category === "pending") {
      config = {
        bg: "bg-blue-50 dark:bg-blue-900/30",
        text: "text-blue-700 dark:text-blue-300",
        dot: "bg-blue-500",
        label: "En attente",
      };
    }

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${config.bg} ${config.text}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
        {config.label}
      </span>
    );
  };

  // Fusion alignements + constructions
  const getAllRequests = () => {
    const alignmentRequests = alignments.map((alignment) => ({
      id: alignment.id_align,
      reference: `AL-${String(alignment.id_align).padStart(4, "0")}`,
      type: "Alignement",
      typeKey: "alignment",
      nom:
        alignment.nom_demandaire ||
        alignment.qualite_demandeur ||
        "N/A",
      date: alignment.created_at,
      status: alignment.statut_alignement || alignment.status || "",
      data: alignment,
    }));

    const constructionRequests = constructions.map((construction) => ({
      id: construction.id_const,
      reference: `PC-${String(construction.id_const).padStart(4, "0")}`,
      type: "Construction",
      typeKey: "construction",
      nom: construction.nomProprietaire || "N/A",
      date: construction.created_at,
      status: construction.statut_construction || construction.status || "",
      data: construction,
    }));

    return [...alignmentRequests, ...constructionRequests].sort(
      (a, b) =>
        (parseApiDate(b.date)?.getTime() || 0) -
        (parseApiDate(a.date)?.getTime() || 0)
    );
  };

  const allRequests = getAllRequests();

  const filteredRequests = allRequests.filter((request) => {
    const matchesSearch =
      !searchTerm ||
      request.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.nom?.toLowerCase().includes(searchTerm.toLowerCase());

    const statusCategory = getStatusCategory(request.status);
    const matchesStatus =
      selectedStatus === "tous" ||
      (selectedStatus === "en_cours" &&
        ["in_progress", "received"].includes(statusCategory)) ||
      (selectedStatus === "valide" && statusCategory === "approved") ||
      (selectedStatus === "rejete" && statusCategory === "rejected");

    const matchesType =
      selectedType === "tous" || request.typeKey === selectedType;

    return matchesSearch && matchesStatus && matchesType;
  });

  // Stats
  const stats = {
    dossiersEnAttente: allRequests.filter((request) =>
      ["pending", "in_progress", "received"].includes(
        getStatusCategory(request.status)
      )
    ).length,
    permisDelivres: constructions.filter(
      (construction) =>
        getStatusCategory(
          construction.statut_construction || construction.status
        ) === "approved"
    ).length,
    alignementsValides: alignments.filter(
      (alignment) =>
        getStatusCategory(
          alignment.statut_alignement || alignment.status
        ) === "approved"
    ).length,
    remblayages: 0,
  };

  // Affichage : 5 récentes OU tout avec pagination
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;

  const displayedRequests = showAll
    ? filteredRequests.slice(startIndex, startIndex + itemsPerPage)
    : filteredRequests.slice(0, 5);

  // Reset page quand on change de filtre / recherche
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStatus, selectedType]);

  const handleVoirTout = () => {
    setShowAll(true);
    setCurrentPage(1);
  };

  const handleVoirMoins = () => {
    setShowAll(false);
    setCurrentPage(1);
  };

  /* ---------- Layout commun (sidebar + header fixes) ---------- */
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

  if (loading) {
    return (
      <Shell>
        <main className="flex-1 pt-[72px]">
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#269745] mx-auto" />
              <p className="mt-4 text-gray-600 dark:text-gray-400">
                Chargement des demandes...
              </p>
            </div>
          </div>
        </main>
      </Shell>
    );
  }

  const statCards = [
    { title: "Dossiers en attente", value: stats.dossiersEnAttente, icon: FolderClock },
    { title: "Permis délivrés", value: stats.permisDelivres, icon: FileCheck2 },
    { title: "Alignements validés", value: stats.alignementsValides, icon: Ruler },
    { title: "Remblayages", value: stats.remblayages, icon: Mountain },
  ];

  const quickCards = [
    {
      title: "Alignement",
      description: "Consulter les certificats et les demandes",
      icon: Ruler,
      path: "/alignement-list",
    },
    {
      title: "Permis de Construire",
      description: "Retrouver les autorisations de construction",
      icon: Building2,
      path: "/permis-list",
    },
    {
      title: "Permis de Remblayage",
      description: "Accéder au registre des demandes",
      icon: Mountain,
      path: "/permis-remblai",
    },
  ];

  const thClass =
    "px-6 py-4 text-left text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider";

  const selectClass =
    "h-10 px-3 rounded-lg bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-[#269745]/30 outline-none";

  return (
    <Shell>
      <main className="flex-1 pt-[72px]">
        <div className="px-4 sm:px-8 lg:px-12 py-10 space-y-8">
          {/* ——— Titre ——— */}
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white tracking-tight">
              Bienvenue dans l'Archive Numérique
            </h1>
            <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
              Gestion centralisée des autorisations d'urbanisme à Madagascar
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
                  {stat.value.toLocaleString()}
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
                  <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
                  <button
                    onClick={() => {
                      fetchAlignments();
                      fetchConstructions();
                    }}
                    className="mt-2 text-sm text-red-600 dark:text-red-400 hover:underline font-medium"
                  >
                    Réessayer
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ——— Tableau Demandes Récentes / Toutes ——— */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-6 py-6">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">
                {showAll ? "Toutes les demandes" : "Demandes Récentes"}
              </h2>

              {showAll ? (
                <button
                  onClick={handleVoirMoins}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#269745] hover:text-[#1e7a38] transition-colors"
                >
                  Voir moins
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </button>
              ) : (
                <button
                  onClick={handleVoirTout}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#269745] hover:text-[#1e7a38] transition-colors"
                >
                  Voir tout
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Barre de filtres (compacte) */}
            <div className="flex flex-col md:flex-row gap-3 px-6 pb-5">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Rechercher un dossier..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-10 pl-9 pr-4 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-[#269745]/30 outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className={`${selectClass} min-w-[130px]`}
                >
                  <option value="tous">Statut Tous</option>
                  <option value="en_cours">En cours</option>
                  <option value="valide">Validé</option>
                  <option value="rejete">Rejeté</option>
                </select>

                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className={`${selectClass} min-w-[130px]`}
                >
                  <option value="tous">Type Tous</option>
                  <option value="alignment">Alignement</option>
                  <option value="construction">Construction</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/40">
                    <th className={thClass}>Référence</th>
                    <th className={thClass}>Demandeur</th>
                    <th className={`${thClass} hidden sm:table-cell`}>Type</th>
                    <th className={`${thClass} hidden md:table-cell`}>Date</th>
                    <th className={thClass}>Statut</th>
                    <th className={`${thClass} text-right`}>
                      {/* Actions */}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {displayedRequests.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-6 py-12 text-center text-gray-400 dark:text-gray-500"
                      >
                        Aucune demande trouvée
                      </td>
                    </tr>
                  ) : (
                    displayedRequests.map((request) => (
                      <tr
                        key={`${request.typeKey}-${request.id}`}
                        className="hover:bg-gray-50/70 dark:hover:bg-gray-700/40 transition-colors"
                      >
                        <td className="px-6 py-5 whitespace-nowrap">
                          <span className="font-mono text-[13px] font-medium text-[#269745]">
                            {request.reference}
                          </span>
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap text-gray-900 dark:text-white">
                          {request.nom}
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap text-gray-900 dark:text-gray-200 hidden sm:table-cell">
                          {request.type}
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap text-gray-500 dark:text-gray-400 hidden md:table-cell">
                          {formatRelativeDate(request.date)}
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap">
                          {getStatusBadge(request.status)}
                        </td>
                        <td className="px-6 py-5 whitespace-nowrap text-right">
                          <button
                            onClick={() => {
                              if (request.typeKey === "alignment") {
                                navigate(`/alignment-details/${request.id}`);
                              } else {
                                navigate(`/permis-details/${request.id}`);
                              }
                            }}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200 transition-colors"
                            aria-label="Voir les détails"
                          >
                            <MoreHorizontal className="w-5 h-5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination — visible uniquement en mode "Voir tout" */}
            {showAll && filteredRequests.length > 0 && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-6 py-4 border-t border-gray-100 dark:border-gray-700">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Affichage de{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {startIndex + 1}
                  </span>
                  –
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {Math.min(startIndex + itemsPerPage, filteredRequests.length)}
                  </span>{" "}
                  sur{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {filteredRequests.length.toLocaleString()}
                  </span>{" "}
                  demandes
                </p>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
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
                            ? "bg-[#269745] text-white"
                            : "border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}

                  <button
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage === totalPages}
                    className="h-8 w-8 flex items-center justify-center rounded-lg border border-gray-200 dark:border-gray-600 text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ——— Cartes d'accès rapide ——— */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {quickCards.map((card) => (
              <button
                key={card.title}
                onClick={() => navigate(card.path)}
                className="bg-white dark:bg-gray-800 rounded-2xl px-6 py-5 border border-gray-200/70 dark:border-gray-700 text-left hover:shadow-md hover:border-[#269745]/40 transition-all group"
              >
                <div className="flex items-start justify-between mb-4">
                  <card.icon className="w-6 h-6 text-[#269745]" />
                  <ArrowUpRight className="w-4 h-4 text-gray-500 dark:text-gray-400 group-hover:text-[#269745] transition-colors" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
                  {card.title}
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {card.description}
                </p>
              </button>
            ))}
          </div>
        </div>
      </main>
    </Shell>
  );
};

export default DashboardClient;
