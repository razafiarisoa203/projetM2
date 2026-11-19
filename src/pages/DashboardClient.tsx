// src/pages/DashboardClient.jsx
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import StatsCards from "../components/StatsCards";
import SearchBar from "../components/SearchBar";
import AlignmentTable from "../components/AlignmentTable";
import { alignmentService } from "../services/api/alignmentService";
import { constructionService } from "../services/api/constructionSercvice";
import { authService } from "../services/api/authService";

/** Fuseau Madagascar — évite le décalage d'heure selon le navigateur */
const APP_TIMEZONE = "Indian/Antananarivo";

/**
 * Affiche la date API sans conversion de fuseau.
 * L'API envoie déjà l'heure "mur" (souvent locale serveur) avec un Z trompeur.
 * Ex: "2026-10-16T22:13:51.334Z" → "16/10/2026 22:13:51"
 */
const formatDate = (dateString) => {
  if (!dateString) return "N/A";

  const s = String(dateString).trim();

  // Format ISO : 2026-10-16T22:13:51.334Z ou sans Z
  const match = s.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
  );

  if (match) {
    const [, year, month, day, hour, minute, second = "00"] = match;
    return `${day}/${month}/${year} ${hour}:${minute}:${second}`;
  }

  // Fallback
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
      timeZone: "UTC", // afficher les composants UTC = chiffre de l'API
    })
    .replace(",", "");
};

const DashboardClient = () => {
  const [alignments, setAlignments] = useState([]);
  const [constructions, setConstructions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedStatus, setSelectedStatus] = useState("tous");
  const [selectedType, setSelectedType] = useState("tous");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) {
      setIsSidebarOpen((prev) => !prev);
    }
  };

  const userData = authService.getUserInfo();
  const id_citizen = userData?.id_citizen;
  const mandataireId = id_citizen;

  const fetchAlignments = async () => {
    try {
      setLoading(true);
      const data = await alignmentService.getAllAlignment(mandataireId);
      setAlignments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Erreur de récupération des alignements");
      console.error("Erreur:", err);
    } finally {
      setLoading(false);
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
      console.log("Constructions récupérées :", list);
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

  const getStatusBadge = (status) => {
    const statusConfig = {
      reçu: {
        color:
          "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800",
        text: "En cours",
      },
      "en cours": {
        color:
          "bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-300 dark:border-yellow-800",
        text: "En cours",
      },
      approuve: {
        color:
          "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800",
        text: "Approuvé",
      },
      rejete: {
        color:
          "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800",
        text: "Rejeté",
      },
      "en attente": {
        color:
          "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800",
        text: "En attente",
      },
    };
    const config = statusConfig[status] || {
      color:
        "bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600",
      text: status || "Inconnu",
    };
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${config.color}`}
      >
        {config.text}
      </span>
    );
  };

  const getTypeTag = (type) => {
    const typeConfig = {
      alignment: {
        color:
          "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/30 dark:text-purple-300 dark:border-purple-800",
        text: "Alignement",
      },
      construction: {
        color:
          "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800",
        text: "Construction",
      },
    };
    const config = typeConfig[type] || {
      color:
        "bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-700 dark:text-gray-300 dark:border-gray-600",
      text: type || "Inconnu",
    };
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${config.color}`}
      >
        {config.text}
      </span>
    );
  };

  const getAllRequests = () => {
    const alignmentRequests = alignments.map((alignment) => ({
      id: alignment.id_align,
      reference: `ALG-${alignment.id_align}`,
      type: "alignment",
      nom: alignment.qualite_demandeur || "N/A",
      adresse: alignment.terrain?.adresse || "N/A",
      date: alignment.created_at,
      status: alignment.status || "Reçus",
      data: alignment,
    }));

    const constructionRequests = constructions.map((construction) => ({
      id: construction.id_const,
      reference: `CONST-${construction.id_const}`,
      type: "construction",
      nom: construction.nomProprietaire || "N/A",
      adresse: construction.adresseProprietaire || "N/A",
      date: construction.created_at,
      status: construction.statut_construction || " ",
      data: construction,
    }));

    return [...alignmentRequests, ...constructionRequests].sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    );
  };

  const allRequests = getAllRequests();
  const filteredRequests = allRequests.filter((request) => {
    const matchesSearch =
      request.reference?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.nom?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      request.adresse?.toLowerCase().includes(searchTerm.toLowerCase());

    const normalizedStatus = request.status || "en attente";
    const matchesStatus =
      selectedStatus === "tous" || normalizedStatus === selectedStatus;

    const matchesType =
      selectedType === "tous" || request.type === selectedType;

    return matchesSearch && matchesStatus && matchesType;
  });

  const itemsPerPage = 6;
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedRequests = filteredRequests.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const statsData = {
    alignments: alignments,
    constructions: constructions,
    selectedStatus: selectedStatus,
    setSelectedStatus: setSelectedStatus,
    selectedType: selectedType,
    setSelectedType: setSelectedType,
    setCurrentPage: setCurrentPage,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
        <Sidebar
          isSidebarOpen={isSidebarOpen}
          toggleSidebar={toggleSidebar}
          isMobile={isMobile}
        />

        {isMobile && isSidebarOpen && (
          <div
            onClick={toggleSidebar}
            className="fixed inset-0 bg-transparent z-30 lg:hidden"
            style={{ pointerEvents: "all" }}
          ></div>
        )}

        <div className="flex-1 flex flex-col overflow-hidden">
          <HeaderDashboard
            toggleSidebar={toggleSidebar}
            isSidebarOpen={isSidebarOpen}
            isMobile={isMobile}
          />
          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-center h-64">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-lime-500 mx-auto"></div>
                  <p className="mt-4 text-gray-600 dark:text-gray-400">
                    Chargement des demandes...
                  </p>
                </div>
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
          className="fixed inset-0 bg-transparent z-30 lg:hidden"
          style={{ pointerEvents: "all" }}
        ></div>
      )}

      <div className="lg:ml-65 flex-1 flex flex-col overflow-hidden">
        <HeaderDashboard
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
          isMobile={isMobile}
        />

        <main className="flex-1 overflow-y-auto p-0 mt-25">
          <StatsCards {...statsData} />

          <div className="space-y-8 bg-white dark:bg-gray-800 -mt-10 pt-8 pb-12 transition-colors duration-300">
            <SearchBar searchTerm={searchTerm} setSearchTerm={setSearchTerm} />

            <AlignmentTable
              requests={allRequests}
              filteredRequests={filteredRequests}
              paginatedRequests={paginatedRequests}
              error={error}
              searchTerm={searchTerm}
              selectedStatus={selectedStatus}
              selectedType={selectedType}
              currentPage={currentPage}
              totalPages={totalPages}
              itemsPerPage={itemsPerPage}
              startIndex={startIndex}
              setCurrentPage={setCurrentPage}
              fetchAlignments={fetchAlignments}
              fetchConstructions={fetchConstructions}
              getStatusBadge={getStatusBadge}
              getTypeTag={getTypeTag}
              formatDate={formatDate}
              navigate={navigate}
            />
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardClient;
