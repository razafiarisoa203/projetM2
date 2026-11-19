import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  KeyRound,
  FileEdit,
  Map,
  MapPin,
  Ruler,
  Search,
  ChevronRight,
} from "lucide-react";
import Sidebar from "../../components/Sidebar";
import HeaderDashboard from "../../components/HeaderDashboard";
import {
  MOCK_TERRAINS,
  getTerrainStats,
  type Terrain,
  type StatutFoncier,
  type TerrainType,
} from "../../data/terrainMock";

const statutBadge = (statut: StatutFoncier) => {
  const map: Record<StatutFoncier, string> = {
    Titré: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800",
    Cadastré: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600",
    Certifié: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800",
    "Non titré": "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${map[statut]}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          statut === "Titré"
            ? "bg-emerald-500"
            : statut === "Non titré"
              ? "bg-amber-500"
              : "bg-slate-400"
        }`}
      />
      {statut}
    </span>
  );
};

const TerrainListPage = () => {
  const navigate = useNavigate();
  const [terrains] = useState<Terrain[]>(MOCK_TERRAINS);
  const [searchTerm, setSearchTerm] = useState("");
  const [communeFilter, setCommuneFilter] = useState("toutes");
  const [typeFilter, setTypeFilter] = useState<"tous" | TerrainType>("tous");
  const [statutFilter, setStatutFilter] = useState<"tous" | StatutFoncier>("tous");
  const [currentPage, setCurrentPage] = useState(1);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < 1024 : false
  );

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
    () => Array.from(new Set(terrains.map((t) => t.commune))).sort(),
    [terrains]
  );

  const stats = getTerrainStats(terrains);

  const filtered = useMemo(() => {
    return terrains.filter((t) => {
      const q = searchTerm.toLowerCase().trim();
      const matchesSearch =
        !q ||
        t.id.toLowerCase().includes(q) ||
        t.designation.toLowerCase().includes(q) ||
        t.commune.toLowerCase().includes(q) ||
        t.fokontany.toLowerCase().includes(q) ||
        t.localisation.toLowerCase().includes(q);

      const matchesCommune =
        communeFilter === "toutes" || t.commune === communeFilter;
      const matchesType = typeFilter === "tous" || t.type === typeFilter;
      const matchesStatut =
        statutFilter === "tous" || t.statutFoncier === statutFilter;

      return matchesSearch && matchesCommune && matchesType && matchesStatut;
    });
  }, [terrains, searchTerm, communeFilter, typeFilter, statutFilter]);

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
        {/* Breadcrumb */}
        <div className="text-sm text-gray-500 dark:text-gray-400 mb-6 flex items-center gap-2">
          <span>Terrain</span>
          <ChevronRight className="w-4 h-4" />
          <span className="text-gray-800 dark:text-gray-200">Liste des terrains</span>
        </div>

        {/* Title + CTA */}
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

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
          {[
            {
              label: "Terrains enregistrés",
              value: String(stats.total),
              icon: <Map className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Terrains urbains",
              value: String(stats.urbains),
              icon: <Building2 className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Terrains ruraux",
              value: String(stats.ruraux),
              icon: <MapPin className="w-5 h-5 text-emerald-500" />,
            },
            {
              label: "Superficie totale",
              value: `${stats.superficie.toLocaleString("fr-FR")} m²`,
              icon: <Ruler className="w-5 h-5 text-emerald-500" />,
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

        {/* Action cards */}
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

        {/* Table card */}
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
            <span className="text-xs text-gray-400">Données d&apos;exemple</span>
          </div>

          {/* Filters */}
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
                placeholder="Rechercher un identifiant, une désignation ou un lieu..."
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
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as "tous" | TerrainType);
                setCurrentPage(1);
              }}
              className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-700 dark:text-gray-200"
            >
              <option value="tous">Tous les types</option>
              <option value="Urbain">Urbain</option>
              <option value="Rural">Rural</option>
            </select>
            <select
              value={statutFilter}
              onChange={(e) => {
                setStatutFilter(e.target.value as "tous" | StatutFoncier);
                setCurrentPage(1);
              }}
              className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-700 dark:text-gray-200"
            >
              <option value="tous">Tous les statuts</option>
              <option value="Titré">Titré</option>
              <option value="Cadastré">Cadastré</option>
              <option value="Certifié">Certifié</option>
              <option value="Non titré">Non titré</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-y border-gray-100 dark:border-gray-700 bg-gray-50/80 dark:bg-gray-800/50 text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                  <th className="px-5 py-3 font-medium">Identifiant</th>
                  <th className="px-5 py-3 font-medium">Désignation</th>
                  <th className="px-5 py-3 font-medium">Localisation</th>
                  <th className="px-5 py-3 font-medium">Surface</th>
                  <th className="px-5 py-3 font-medium">Type / Statut foncier</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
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
                        idx % 2 === 0 ? "bg-white dark:bg-transparent" : "bg-gray-50/40 dark:bg-gray-800/20"
                      }`}
                    >
                      <td className="px-5 py-4 font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {t.id}
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-medium text-gray-900 dark:text-white">
                          {t.designation}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                          Enregistré le {t.registeredAt}
                        </p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-gray-900 dark:text-gray-100">{t.commune}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {t.fokontany} · {t.region}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        {t.surface.toLocaleString("fr-FR")} m²
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-gray-700 dark:text-gray-300 mb-1.5">{t.type}</p>
                        {statutBadge(t.statutFoncier)}
                      </td>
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

          {/* Pagination */}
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
