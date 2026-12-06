import {
  Ruler,
  Building2,
  Mountain,
  Map,
  User,
  Users,
  Settings,
  ShieldCheck,
  LayoutDashboard,
  MapPinPen,
  CreditCard,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";

// match = chemins qui doivent garder l'entrée active (pages de détails, etc.)
const mainItems = [
  {
    title: "Tableau de Bord",
    icon: LayoutDashboard,
    path: "/dashboard",
    match: ["/dashboard"],
  },
  {
    title: "Alignement",
    icon: Ruler,
    path: "/alignement-list",
    match: ["/alignement-list", "/alignement", "/alignment-details"],
  },
  {
    title: "Permis de Construire",
    icon: Building2,
    path: "/permis-list",
    match: ["/permis-list", "/permis", "/permis-details"],
  },
  {
    title: "Permis de Remblayage",
    icon: Mountain,
    path: "/permis-remblai",
    match: ["/permis-remblai"],
  },
   {
      title: "Prescription d'urbanisme",
      icon: MapPinPen,
      path: '/prescription-urbanisme',
      match: ["/prescription-urbanisme"],
    },
  {
    title: "Terrain",
    icon: Map,
    path: "/terrain",
    match: ["/terrain"],
  },
  {
    title: "Paiements",
    icon: CreditCard,
    path: "/paiements",
    match: ["/paiements"],
  },
  {
    title: "Demandeur",
    icon: User,
    path: "/demandeur",
    match: ["/demandeur"],
  },
];

const adminItems = [
  {
    title: "Utilisateurs",
    icon: Users,
    path: "/utilisateurs",
    match: ["/utilisateurs"],
  },
  {
    title: "Paramètres",
    icon: Settings,
    path: "/parametres",
    match: ["/parametres"],
  },
];

const Sidebar = ({ isSidebarOpen, toggleSidebar, isMobile }) => {
  const { pathname } = useLocation();

  const isActive = (item) =>
    item.match.some((p) => pathname === p || pathname.startsWith(p + "/"));

  const renderItem = (item) => {
    const active = isActive(item);
    const Icon = item.icon;
    return (
      <li key={item.path}>
        <Link
          to={item.path}
          onClick={() => isMobile && toggleSidebar()}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-colors ${
            active
              ? "bg-emerald-50 text-emerald-700 font-semibold dark:bg-emerald-900/30 dark:text-emerald-400"
              : "text-gray-600 font-medium hover:bg-gray-50 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-gray-700 dark:hover:text-white"
          }`}
        >
          <Icon className="w-5 h-5 flex-shrink-0" />
          <span>{item.title}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside
      className={`fixed left-0 top-0 h-screen w-64 bg-white dark:bg-gray-800 border-r border-gray-100 dark:border-gray-700 flex flex-col z-40 transition-transform duration-300 ${
        isMobile ? (isSidebarOpen ? "translate-x-0 shadow-xl" : "-translate-x-full") : ""
      }`}
    >
      {/* Logo */}
      <div className="px-6 pt-6 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#269745] flex items-center justify-center flex-shrink-0">
            <Ruler className="w-5 h-5 text-white" />
          </div>
          <div className="leading-tight">
            <h3 className="text-xl font-bold text-[#269745] tracking-tight">MATAC</h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Autorisation de Construire
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <p className="px-3 pt-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Menu principal
        </p>
        <ul className="space-y-1">{mainItems.map(renderItem)}</ul>

        <div className="my-4 border-t border-gray-100 dark:border-gray-700" />

        <p className="px-3 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Administration
        </p>
        <ul className="space-y-1">{adminItems.map(renderItem)}</ul>
      </nav>

      {/* Carte du bas */}
      <div className="p-4">
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-4">
          <ShieldCheck className="w-5 h-5 text-[#269745] mb-3" />
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            République de Madagascar
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Portail d'urbanisme · MATAC
          </p>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;