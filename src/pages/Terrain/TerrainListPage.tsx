import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  CheckCircle2,
  ChevronRight,
  FileEdit,
  KeyRound,
  Map as MapIcon,
  MapPin,
  Search,
  XCircle,
} from "lucide-react";
import Sidebar from "../../components/Sidebar";
import HeaderDashboard from "../../components/HeaderDashboard";
import {
  terrainService,
  type TerrainRecord,
} from "../../services/api/terrainService";

type StatusFilter = "tous" | "ACTIF" | "INACTIF";

const statusBadge = (status: string) => {
  const actif = status === "ACTIF";
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
        actif
          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800"
          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          actif ? "bg-emerald-500" : "bg-amber-500"
        }`}
      />
      {status || "—"}
    </span>
  );
};

const TerrainListPage = () => {
  const navigate = useNavigate();
  const [terrains, setTerrains] = useState<TerrainRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [communeFilter, setCommuneFilter] = useState("toutes");
  const [statutFilter, setStatutFilter] = useState<StatusFilter>("tous");
  const [currentPage, setCurrentPage] = useState(1);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const loadTerrains = async () => {
      setLoading(true);
      setLoadError("");
      try {
        setTerrains(await terrainService.getTerrains());
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Impossible de charger les terrains.";
        setLoadError(message);
        toast.error(message);
      } finally {
        setLoading(false);
      }
    };
    void loadTerrains();
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  const communes = useMemo(
    () =>
      Array.from(
        new Map(
          terrains
            .filter((t) => t.commune_id)
            .map((t) => [
              t.commune_id,
              { id: t.commune_id, name: t.commune || t.commune_id },
            ])
        ).values()
      ).sort((a, b) => a.name.localeCompare(b.name)),
    [terrains]
  );

  const stats = useMemo(
    () => ({
      total: terrains.length,
      actifs: terrains.filter((t) => t.status_terrain === "ACTIF").length,
      inactifs: terrains.filter((t) => t.status_terrain === "INACTIF").length,
      communes: communes.length,
    }),
    [terrains, communes]
  );

  const filtered = useMemo(() => {
    return terrains.filter((t) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        [
          t.id,
          t.region_id,
          t.district_id,
          t.commune_id,
          t.commune,
          t.fokontany_id,
          t.fokontany,
          t.region,
          t.district,
          t.status_terrain,
          t.id_topo,
          t.id_domaine,
        ].some((value) => String(value).toLowerCase().includes(q));

      const matchesCommune =
        communeFilter === "toutes" || t.commune_id === communeFilter;
      const matchesStatut =
        statutFilter === "tous" || t.status_terrain === statutFilter;

      return matchesSearch && matchesCommune && matchesStatut;
    });
  }, [terrains, searchTerm, communeFilter, statutFilter]);

  const itemsPerPage = 8;
  const totalPages = Math.max(1, Math.ceil(filtered.length / itemsPerPage));
  const page = Math.min(currentPage, totalPages);
  const paginated = filtered.slice(
    (page - 1) * itemsPerPage,
    page * itemsPerPage
  );

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <HeaderDashboard toggleSidebar={toggleSidebar} isMobile={isMobile} />
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isMobile={isMobile}
      />

      <main
        className={`pt-24 pb-10 transition-all duration-300 ${
          isMobile ? "px-4" : "pl-72 pr-8"
        }`}
      >
        <div className="text-sm text-gray-500 dark:text-gray-400 mb-6 flex items-center gap-2">
          <span>Terrain</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-gray-800 dark:text-gray-200">Liste des terrains</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Gestion des terrains
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Retrouvez vos terrains et centralisez leurs informations dans MATAC.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter-reference")}
            className="shrink-0 inline-flex items-center justify-center px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Acheter une référence
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {[
            {
              label: "Terrains enregistrés",
              value: String(stats.total),
              icon: <MapIcon className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Terrains actifs",
              value: String(stats.actifs),
              icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Terrains inactifs",
              value: String(stats.inactifs),
              icon: <XCircle className="w-5 h-5 text-amber-500" />,
            },
            {
              label: "Communes couvertes",
              value: String(stats.communes),
              icon: <MapPin className="w-5 h-5 text-emerald-500" />,
            },
          ].map((card) => (
            <div
              key={card.label}
              className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm text-gray-500 dark:text-gray-400">
                  {card.label}
                </span>
                {card.icon}
              </div>
              <p className="text-3xl font-semibold text-gray-900 dark:text-white">
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter-reference")}
            className="group text-left bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors flex items-center gap-4"
          >
            <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-white">
                Ajouter par référence
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Récupérez les informations à partir d&apos;une référence achetée.
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-emerald-500 transition-colors" />
          </button>

          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter")}
            className="group text-left bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 p-5 shadow-sm hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors flex items-center gap-4"
          >
            <div className="w-11 h-11 rounded-full bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center shrink-0">
              <FileEdit className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 dark:text-white">
                Remplir le formulaire
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Renseignez les informations et joignez vos documents.
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-emerald-500 transition-colors" />
          </button>
        </div>

        <div className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="px-5 pt-5 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Mes terrains
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                {filtered.length} terrain{filtered.length > 1 ? "s" : ""}
              </span>
            </div>
            <span className="text-xs text-gray-400">
              {loading
                ? "Chargement…"
                : loadError
                  ? "Erreur de chargement"
                  : "Données du backend"}
            </span>
          </div>

          <div className="px-5 pb-4 flex flex-col lg:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Rechercher un identifiant, une commune ou un fokontany..."
                className="w-full h-11 pl-10 pr-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
              />
            </div>
            <select
              value={communeFilter}
              onChange={(e) => {
                setCommuneFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-700 dark:text-gray-200"
            >
              <option value="toutes">Toutes les communes</option>
              {communes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={statutFilter}
              onChange={(e) => {
                setStatutFilter(e.target.value as StatusFilter);
                setCurrentPage(1);
              }}
              className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-700 dark:text-gray-200"
            >
              <option value="tous">Tous les statuts</option>
              <option value="ACTIF">ACTIF</option>
              <option value="INACTIF">INACTIF</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-gray-100 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50 text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="px-5 py-3 font-medium">Identifiant</th>
                  <th className="px-5 py-3 font-medium">Commune / Fokontany</th>
                  <th className="px-5 py-3 font-medium">Région / District</th>
                  <th className="px-5 py-3 font-medium">Topo / Domaine</th>
                  <th className="px-5 py-3 font-medium">Statut</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-gray-500 dark:text-gray-400"
                    >
                      Chargement des terrains…
                    </td>
                  </tr>
                ) : loadError ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-red-600 dark:text-red-400"
                    >
                      {loadError}
                    </td>
                  </tr>
                ) : paginated.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-5 py-12 text-center text-gray-500 dark:text-gray-400"
                    >
                      Aucun terrain ne correspond à votre recherche.
                    </td>
                  </tr>
                ) : (
                  paginated.map((t, idx) => (
                    <tr
                      key={t.id}
                      className={`border-b border-gray-100 dark:border-gray-700/80 hover:bg-emerald-50/40 dark:hover:bg-emerald-900/10 transition-colors ${
                        idx % 2 === 0
                          ? "bg-white dark:bg-transparent"
                          : "bg-gray-50/40 dark:bg-gray-800/20"
                      }`}
                    >
                      <td className="px-5 py-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        #{t.id}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {t.commune || t.commune_id || "—"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          Fokontany : {t.fokontany || t.fokontany_id || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-gray-900 dark:text-gray-100">
                          {t.district || t.district_id || "—"}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Région : {t.region || t.region_id || "—"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-gray-700 dark:text-gray-300 whitespace-nowrap">
                        <p>Topo {t.id_topo}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Domaine {t.id_domaine}
                        </p>
                      </td>
                      <td className="px-5 py-4">{statusBadge(t.status_terrain)}</td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          to={`/terrain/${t.id}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                        >
                          Voir le détail
                          <ChevronRight className="w-4 h-4" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-sm text-gray-500 dark:text-gray-400 border-t border-gray-100 dark:border-gray-700">
            <span>
              Affichage de{" "}
              {filtered.length === 0 ? 0 : (page - 1) * itemsPerPage + 1} à{" "}
              {Math.min(page * itemsPerPage, filtered.length)} sur{" "}
              {filtered.length} terrain{filtered.length > 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Précédent
              </button>
              <span className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-sm font-medium">
                {page}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-md border border-gray-200 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Suivant
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default TerrainListPage;
