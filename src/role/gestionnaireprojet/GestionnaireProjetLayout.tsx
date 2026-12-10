import { useContext } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  ChevronRight,
  LogOut,
  Settings,
  ShieldCheck,
  User,
  type LucideIcon,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { logout as ssoLogout } from "../../utils/logout";

export type GestionnaireTab = {
  key: string;
  label: string;
  icon: LucideIcon;
  hint: string;
  badge?: number;
};

type Props = {
  children: React.ReactNode;
  title: string;
  tabs: GestionnaireTab[];
  activeTab: string;
  onTabChange: (key: string) => void;
};

type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  hint: string;
};

const accountItems: NavItem[] = [
  { to: "/profil", label: "Mon profil", icon: User, hint: "Informations personnelles" },
  { to: "/parametres", label: "Paramètres", icon: Settings, hint: "Préférences du compte" },
];

const isItemActive = (to: string, pathname: string) => pathname === to || pathname.startsWith(to + "/");

function renderAccountItem(item: NavItem, pathname: string) {
  const Icon = item.icon;
  const active = isItemActive(item.to, pathname);
  return (
    <li key={item.to}>
      <NavLink
        to={item.to}
        className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all ${
          active
            ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        }`}
      >
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
            active ? "bg-emerald-600 text-white shadow-sm" : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700"
          }`}
        >
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block leading-tight ${active ? "font-semibold" : "font-medium"}`}>{item.label}</span>
          <span className={`mt-0.5 block text-[11px] leading-tight ${active ? "text-emerald-700/70" : "text-slate-400"}`}>
            {item.hint}
          </span>
        </span>
      </NavLink>
    </li>
  );
}

export default function GestionnaireProjetLayout({ children, title, tabs, activeTab, onTabChange }: Props) {
  const { pathname } = useLocation();
  const auth = useContext(AuthContext) as any;
  const user = auth?.user;
  const name = user?.user_pseudo || user?.username || user?.name || "Gestionnaire de projet";
  const email = user?.user_email || user?.email || "";
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w: string) => w[0]?.toUpperCase())
      .join("") || "GP";

  const currentTab = tabs.find((t) => t.key === activeTab);

  const handleLogout = async () => {
    try {
      await ssoLogout();
    } catch (e) {
      console.error("Erreur de déconnexion :", e);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 z-30 flex w-72 flex-col border-r border-slate-200/80 bg-white">
        <div className="border-b border-slate-100 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm shadow-emerald-200">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-bold tracking-tight text-slate-900">SIG Urbain</p>
              <p className="text-[11px] text-slate-500">Gestionnaire de projet</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Gestion</p>
          <ul className="space-y-1">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = tab.key === activeTab;
              return (
                <li key={tab.key}>
                  <button
                    type="button"
                    onClick={() => onTabChange(tab.key)}
                    className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-all ${
                      active
                        ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        active ? "bg-emerald-600 text-white shadow-sm" : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block leading-tight ${active ? "font-semibold" : "font-medium"}`}>{tab.label}</span>
                      <span className={`mt-0.5 block text-[11px] leading-tight ${active ? "text-emerald-700/70" : "text-slate-400"}`}>
                        {tab.hint}
                      </span>
                    </span>
                    {typeof tab.badge === "number" ? (
                      <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold ${active ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                        {tab.badge}
                      </span>
                    ) : active ? (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="my-4 border-t border-slate-100" />
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Compte</p>
          <ul className="space-y-1">{accountItems.map((item) => renderAccountItem(item, pathname))}</ul>
        </nav>

        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-xs font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-800">{name}</p>
              {email ? <p className="truncate text-[11px] text-slate-500">{email}</p> : null}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-600 transition-colors hover:bg-red-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <LogOut className="h-4 w-4" />
            </span>
            <span className="font-medium">Déconnexion</span>
          </button>
        </div>
      </aside>

      <div className="ml-72 flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-6 backdrop-blur">
          <div className="min-w-0">
            <nav className="mb-0.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
              <span>Gestionnaire de projet</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-emerald-700">{currentTab?.label || title}</span>
            </nav>
            <h1 className="truncate text-lg font-semibold tracking-tight text-slate-900">{title}</h1>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
