import { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, MapPinned } from "lucide-react";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import CarteToliaraPanel from "../components/map/CarteToliaraPanel";
import { AuthContext } from "../context/AuthContext";
import { getHomeRouteForUser, getRoleNames } from "../utils/roleUtils";

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Super administrateur",
  admin: "Administrateur",
  gestionnaire_projet: "Gestionnaire de projet",
  maire: "Maire",
  slc: "Service local (SLC)",
  partenaire: "Partenaire",
  montage_projet: "Montage projet",
  citoyen: "Citoyen",
};

const CarteToliara = () => {
  const navigate = useNavigate();
  const auth = useContext(AuthContext) as any;
  const user = auth?.user;

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  const roleName = getRoleNames(user)[0] ?? "";
  const roleLabel =
    Object.entries(ROLE_LABELS).find(([key]) => roleName === key || roleName.includes(key))?.[1] ??
    (roleName ? roleName.replace(/[_-]/g, " ") : "Utilisateur");

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
      {isMobile && isSidebarOpen && <div onClick={toggleSidebar} className="fixed inset-0 bg-black/40 z-30 lg:hidden" />}

      <div className="lg:ml-64 flex-1 min-w-0 flex flex-col">
        <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />

        <main className="flex-1 pt-[72px]">
          <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => navigate(getHomeRouteForUser(user))}
                  className="mt-1 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                  aria-label="Retour au tableau de bord"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    <MapPinned className="h-3.5 w-3.5" />
                    Cartographie
                  </p>
                  <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
                    Carte de Toliara 1
                  </h1>
                  <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                    Emplacement des infrastructures du district de Toliara 1, selon votre niveau d'accès.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-2 self-start rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Rôle : {roleLabel}
              </span>
            </div>

            <CarteToliaraPanel />
          </div>
        </main>
      </div>
    </div>
  );
};

export default CarteToliara;
