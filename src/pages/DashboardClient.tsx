// src/pages/DashboardClient.jsx
import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import { alignmentService } from "../services/api/alignmentService";
import { constructionService } from "../services/api/constructionSercvice";
import { authService } from "../services/api/authService";
import {
  Search,
  Filter,
  Clock,
  FileText,
  CheckCircle2,
  Mountain,
  Building2,
  MapPin,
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
 * L'API envoie déjà l'heure "mur" (souvent locale serveur) avec un Z trompeur.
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
    // Heure d'affichage en fuseau Madagascar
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

  // Badge de statut style Figma
  const getStatusBadge = (status) => {
    const normalized = (status || "").toLowerCase().trim();

    let config = {
      bg: "bg-gray-50 dark:bg-gray-700",
      text: "text-gray-700 dark:text-gray-300",
      ring: "ring-gray-600/20",
      dot: "bg-gray-400",
      label: status || "Inconnu",
    };

    if (
      normalized.includes("cours") ||
      normalized === "reçu" ||
      normalized === "reçus"
    ) {
      config = {
        bg: "bg-amber-50 dark:bg-amber-900/30",
        text: "text-amber-700 dark:text-amber-300",
        ring: "ring-amber-600/20",
        dot: "bg-amber-500",
        label: "En cours",
      };
    } else if (
      normalized.includes("approuv") ||
      normalized.includes("valid") ||
      normalized === "traite" ||
      normalized === "traité"
    ) {
      config = {
        bg: "bg-emerald-50 dark:bg-emerald-900/30",
        text: "text-emerald-700 dark:text-emerald-300",
        ring: "ring-emerald-600/20",
        dot: "bg-emerald-500",
        label: "Validé",
      };
    } else if (
      normalized.includes("rejet") ||
      normalized.includes("refus")
    ) {
      config = {
        bg: "bg-red-50 dark:bg-red-900/30",
        text: "text-red-700 dark:text-red-300",
        ring: "ring-red-600/20",
        dot: "bg-red-500",
        label: "Rejeté",
      };
    } else if (normalized.includes("attente")) {
      config = {
        bg: "bg-blue-50 dark:bg-blue-900/30",
        text: "text-blue-700 dark:text-blue-300",
        ring: "ring-blue-600/20",
        dot: "bg-blue-500",
        label: "En attente",
      };
    }

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${config.bg} ${config.text} ${config.ring}`}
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
      status: alignment.status || alignment.statut_alignement || "en_attente",
      data: alignment,
    }));

    const constructionRequests = constructions.map((construction) => ({
      id: construction.id_const,
      reference: `PC-${String(construction.id_const).padStart(4, "0")}`,
      type: "Construction",
      typeKey: "construction",
      nom: construction.nomProprietaire || "N/A",
      date: construction.created_at,
      status: construction.statut_construction || "en_attente",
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

    const normalizedStatus = (request.status || "").toLowerCase();
    const matchesStatus =
      selectedStatus === "tous" ||
      (selectedStatus === "en_cours" &&
        (normalizedStatus.includes("cours") ||
          normalizedStatus.includes("reçu"))) ||
      (selectedStatus === "valide" &&
        (normalizedStatus.includes("approuv") ||
          normalizedStatus.includes("valid") ||
          normalizedStatus.includes("trait"))) ||
      (selectedStatus === "rejete" &&
        (normalizedStatus.includes("rejet") ||
          normalizedStatus.includes("refus")));

    const matchesType =
      selectedType === "tous" || request.typeKey === selectedType;

    return matchesSearch && matchesStatus && matchesType;
  });

  // Stats
  const stats = {
    dossiersEnAttente: allRequests.filter((r) => {
      const s = (r.status || "").toLowerCase();
      return (
        s.includes("attente") ||
        s.includes("cours") ||
        s.includes("reçu")
      );
    }).length,
    permisDelivres: constructions.filter((c) => {
      const s = (c.statut_construction || "").toLowerCase();
      return s.includes("trait") || s.includes("approuv") || s.includes("valid");
    }).length,
    alignementsValides: alignments.filter((a) => {
      const s = (a.status || a.statut_alignement || "").toLowerCase();
      return s.includes("approuv") || s.includes("valid");
    }).length,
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

  if (loading) {
    return (
      <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-300">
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
        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard
            toggleSidebar={toggleSidebar}
            isSidebarOpen={isSidebarOpen}
            isMobile={isMobile}
          />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500 mx-auto" />
                <p className="mt-4 text-gray-600 dark:text-gray-400">
                  Chargement des demandes...
                </p>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-300">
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

      <div className="lg:ml-65 flex-1 flex flex-col overflow-hidden">
        <HeaderDashboard
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
          isMobile={isMobile}
        />

        <main className="flex-1 overflow-y-auto p-0 mt-25">
          {/* Header + Breadcrumb */}
          <div className="bg-green-50 dark:bg-gray-900 p-6 mb-8 -mt-6">
            <nav
              className="flex items-center text-sm text-gray-600 dark:text-gray-400 mb-6"
              aria-label="Breadcrumb"
            >
              <Link
                to="/"
                className="hover:text-green-600 dark:hover:text-green-400 transition-colors"
              >
                Accueil
              </Link>
              <ChevronRight className="w-4 h-4 mx-2 text-gray-400 dark:text-gray-500" />
              <span className="text-gray-900 dark:text-gray-200 font-medium">
                Dashboard
              </span>
            </nav>

            <div className="ml-4 mr-4 lg:ml-14 lg:mr-16">
              <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">
                Bienvenue dans l'Archive Numérique
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Gestion centralisée des autorisations d'urbanisme à Madagascar
              </p>
            </div>
          </div>

          {/* Contenu */}
          <div className="space-y-6 bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12 transition-colors duration-300">

            {/* ——— Stats Cards ——— */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {[
                {
                  title: "Dossiers en attente",
                  value: stats.dossiersEnAttente.toLocaleString(),
                  icon: Clock,
                },
                {
                  title: "Permis délivrés",
                  value: stats.permisDelivres.toLocaleString(),
                  icon: FileText,
                },
                {
                  title: "Alignements validés",
                  value: stats.alignementsValides.toLocaleString(),
                  icon: CheckCircle2,
                },
                {
                  title: "Remblayages",
                  value: stats.remblayages.toLocaleString(),
                  icon: Mountain,
                },
              ].map((stat) => (
                <div
                  key={stat.title}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col justify-between min-h-[110px]"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {stat.title}
                    </span>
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
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Rechercher un dossier..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-emerald-500/40 outline-none shadow-sm"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[130px]"
                >
                  <option value="tous">Statut Tous</option>
                  <option value="en_cours">En cours</option>
                  <option value="valide">Validé</option>
                  <option value="rejete">Rejeté</option>
                </select>

                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[130px]"
                >
                  <option value="tous">Type Tous</option>
                  <option value="alignment">Alignement</option>
                  <option value="construction">Construction</option>
                </select>

                <button className="h-11 px-5 rounded-xl bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-medium border border-gray-200 dark:border-gray-700 shadow-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-2">
                  <Filter className="w-4 h-4" />
                  Filtrer
                </button>
              </div>
            </div>

            {/* Erreur */}
            {error && (
              <div className="bg-red-50 dark:bg-red-900/30 border-l-4 border-red-500 p-4 ml-4 mr-4 lg:ml-20 lg:mr-20 rounded-r-lg">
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
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden ml-4 mr-4 lg:ml-20 lg:mr-20">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 sm:px-6 py-5 border-b border-gray-100 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  {showAll ? "Toutes les demandes" : "Demandes Récentes"}
                </h2>

                {showAll ? (
                  <button
                    onClick={handleVoirMoins}
                    className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                  >
                    Voir moins
                    <ChevronRight className="w-4 h-4 rotate-180" />
                  </button>
                ) : (
                  <button
                    onClick={handleVoirTout}
                    className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                  >
                    Voir tout
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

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
                        Date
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
                          className="hover:bg-gray-50/80 dark:hover:bg-gray-700/50 transition-colors"
                        >
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                            <span className="font-medium text-emerald-600 dark:text-emerald-400">
                              {request.reference}
                            </span>
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-900 dark:text-white font-medium">
                            {request.nom}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                            {request.type}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden md:table-cell">
                            {formatRelativeDate(request.date)}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                            {getStatusBadge(request.status)}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                            <button
                              onClick={() => {
                                if (request.typeKey === "alignment") {
                                  navigate(`/alignment-details/${request.id}`);
                                } else {
                                  navigate(`/permis-details/${request.id}`);
                                }
                              }}
                              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 transition-colors"
                            >
                              <MoreHorizontal className="w-4 h-4" />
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
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 py-4 border-t border-gray-100 dark:border-gray-700">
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {[
                {
                  title: "Alignement",
                  description: "Consulter les certificats et les demandes",
                  icon: MapPin,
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
              ].map((card) => (
                <button
                  key={card.title}
                  onClick={() => navigate(card.path)}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 text-left hover:shadow-md hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                      <card.icon className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-emerald-500 transition-colors" />
                  </div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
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
      </div>
    </div>
  );
};

export default DashboardClient;
