import {
  Ruler,
  Building2,
  Mountain,
  Map,
  User,
  Settings,
  ShieldCheck,
  LayoutDashboard,
  MapPinPen,
  CreditCard,
  Users,
  Shield,
  KeyRound,
  ScrollText,
  Layers3,
  Briefcase,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";
import { getRoleNames, isAdmin, isSuperAdmin } from "../utils/roleUtils";

// match = chemins qui doivent garder l'entrée active (pages de détails, etc.)
const mainItems = [
  {
    title: "Tableau de Bord",
    icon: LayoutDashboard,
    path: "/dashboard-client",
    match: ["/dashboard-client"],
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
    path: "/prescription-urbanisme",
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
];

const accountItems = [
  {
    title: "Mon profil",
    icon: User,
    path: "/profil",
    match: ["/profil"],
  },
  {
    title: "Paramètres",
    icon: Settings,
    path: "/parametres",
    match: ["/parametres"],
  },
];

const adminItems = [
  {
    title: "Bureau BDLU",
    icon: Layers3,
    path: "/admin/bdlu",
    match: ["/admin/bdlu"],
  },
  {
    title: "Services BDLU",
    icon: Briefcase,
    path: "/admin/bdlu/services",
    match: ["/admin/bdlu/services"],
  },
  {
    title: "Tableau admin",
    icon: ShieldCheck,
    path: "/admin-dashboard",
    match: ["/admin-dashboard"],
  },
];

const superAdminItems = [
  {
    title: "Utilisateurs",
    icon: Users,
    path: "/superadmin/utilisateurs",
    match: ["/superadmin/utilisateurs"],
  },
  {
    title: "Rôles",
    icon: Shield,
    path: "/superadmin/roles",
    match: ["/superadmin/roles"],
  },
  {
    title: "Permissions",
    icon: KeyRound,
    path: "/superadmin/permissions",
    match: ["/superadmin/permissions"],
  },
  {
    title: "Audit",
    icon: ScrollText,
    path: "/superadmin/audit",
    match: ["/superadmin/audit"],
  },
];

const Sidebar = ({ isSidebarOpen, toggleSidebar, isMobile }) => {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const auth = useContext(AuthContext) as any;
  const user = auth?.user;

  const superAdmin = isSuperAdmin(user);
  const admin = isAdmin(user) && !superAdmin;
  const roleNames = getRoleNames(user);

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
            <h3 className="text-xl font-bold text-[#269745] tracking-tight">{t('footer.brand', 'SIG Urbain')}</h3>
            <p className="text-[11px] text-gray-500 dark:text-gray-400">
              Infrastructures urbaines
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

        {(superAdmin || admin) && (
          <>
            <div className="my-4 border-t border-gray-100 dark:border-gray-700" />
            <p className="px-3 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              {superAdmin ? "Superadministration" : "Administration"}
            </p>
            <ul className="space-y-1">
              {(superAdmin ? superAdminItems : adminItems).map(renderItem)}
            </ul>
          </>
        )}

        <div className="my-4 border-t border-gray-100 dark:border-gray-700" />
        <p className="px-3 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
          Compte et préférences
        </p>
        <ul className="space-y-1">{accountItems.map(renderItem)}</ul>
      </nav>

      {/* Carte du bas */}
      <div className="p-4">
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/50 p-4">
          <ShieldCheck className="w-5 h-5 text-[#269745] mb-3" />
          <p className="text-sm font-semibold text-gray-900 dark:text-white">
            République de Madagascar
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Portail de gestion des infrastructures urbaines
          </p>
          {roleNames.length > 0 ? (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
              {roleNames[0]}
            </p>
          ) : null}
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
