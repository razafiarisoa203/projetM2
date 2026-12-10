import React, { useContext, useEffect, useRef, useState } from "react";
import { NavLink, Link, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  LogOut,
  ScrollText,
  Shield,
  ShieldCheck,
  Users,
  KeyRound,
  Bell,
  ChevronRight,
  ChevronDown,
  MapPinned,
  Settings,
  UserRound,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { authService } from "../../services/api/authService";
import { logout as ssoLogout } from "../../utils/logout";

type Props = {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
};

const navItems = [
  { to: "/superadmin/utilisateurs", label: "Utilisateurs", icon: Users, hint: "Comptes & citoyens" },
  { to: "/superadmin/roles", label: "Rôles", icon: Shield, hint: "Rôles applicatifs" },
  { to: "/superadmin/permissions", label: "Permissions", icon: KeyRound, hint: "Droits d'accès" },
  { to: "/superadmin/audit", label: "Audit", icon: ScrollText, hint: "Journal d'activité" },
  { to: "/carte-toliara", label: "Carte Toliara 1", icon: MapPinned, hint: "Cartographie Toliara 1" },
];

function getInitials(name: string) {
  return (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "SA";
}

function resolveProfile(source: any) {
  const u = source || {};
  const citizen = u.citizen || u.profile?.citizen || {};
  const name =
    [citizen.citizen_name, citizen.citizen_lastname].filter(Boolean).join(" ").trim() ||
    [u.citizen_name, u.citizen_lastname].filter(Boolean).join(" ").trim() ||
    [u.prenom, u.nom].filter(Boolean).join(" ").trim() ||
    u.user_pseudo ||
    u.username ||
    u.name ||
    "Super Admin";
  const email = u.user_email || u.email || u.mail || citizen.citizen_email || "";
  return { name, email };
}

export default function SuperAdminLayout({ children, title }: Props) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const current = navItems.find((n) => pathname === n.to || pathname.startsWith(n.to + "/"));

  const auth = useContext(AuthContext) as any;
  const ctxUser = auth?.user;

  const { isDarkMode } = useTheme();
  const isDarkModeRef = useRef(isDarkMode);

  const [profile, setProfile] = useState(() => resolveProfile(authService.getUserInfo()));
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // L'espace superadmin reste toujours en thème clair :
  // on retire la classe "dark" de <html> tant que le layout est monté.
  useEffect(() => {
    isDarkModeRef.current = isDarkMode;
  }, [isDarkMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark");
    const observer = new MutationObserver(() => {
      if (root.classList.contains("dark")) root.classList.remove("dark");
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => {
      observer.disconnect();
      root.classList.toggle("dark", isDarkModeRef.current);
    };
  }, []);

  useEffect(() => {
    if (ctxUser) {
      setProfile(resolveProfile(ctxUser));
    }
  }, [ctxUser]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        // Récupère le profil connecté depuis le gateway (serviceauth)
        const p = await authService.getUserProfile();
        if (!mounted || !p) return;
        setProfile(resolveProfile(p));
      } catch {
        // garde le profil du contexte/cache
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = async () => {
    try {
      await ssoLogout();
    } catch (e) {
      console.error("Erreur de déconnexion :", e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="w-72 bg-white border-r border-slate-200/80 flex flex-col fixed inset-y-0 left-0 z-30">
        <div className="px-5 py-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white shadow-sm shadow-emerald-200">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="leading-tight min-w-0">
              <p className="text-sm font-bold text-slate-900 tracking-tight">SIG Urbain</p>
              <p className="text-[11px] text-slate-500">Administration</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Superadmin
          </p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      `group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
                        isActive
                          ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-100"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${isActive ? "bg-emerald-600 text-white shadow-sm" : "bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-hover:text-slate-700"}`}>
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className={`block leading-tight ${isActive ? "font-semibold" : "font-medium"}`}>{item.label}</span>
                          <span className={`block text-[11px] leading-tight mt-0.5 ${isActive ? "text-emerald-700/70" : "text-slate-400"}`}>{item.hint}</span>
                        </span>
                        {isActive ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" /> : null}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="p-3 border-t border-slate-100">
          <button
            onClick={() => navigate("/dashboard-client")}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
          >
            <span className="h-8 w-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center">
              <LayoutDashboard className="w-4 h-4" />
            </span>
            <span className="font-medium">Retour au tableau de bord</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 ml-72 min-w-0 flex flex-col">
        <header className="h-[72px] bg-white/90 backdrop-blur border-b border-slate-200/80 flex items-center justify-between px-6 sticky top-0 z-20">
          <div className="min-w-0">
            <nav className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400 mb-0.5">
              <span>Superadmin</span>
              <ChevronRight className="w-3 h-3" />
              <span className="text-emerald-700">{current?.label || title}</span>
            </nav>
            <h1 className="text-lg font-semibold text-slate-900 tracking-tight truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button className="relative h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700 flex items-center justify-center" title="Notifications" type="button">
              <Bell className="w-4 h-4" />
            </button>
            <div className="hidden sm:block h-8 w-px bg-slate-200 mx-1" />

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-3 pl-1 pr-2 py-1 rounded-xl hover:bg-slate-50 transition-colors"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <div className="hidden sm:block text-right leading-tight">
                  <p className="text-sm font-semibold text-slate-800 max-w-[180px] truncate">{profile.name}</p>
                  {profile.email ? <p className="text-[11px] text-slate-500 max-w-[180px] truncate">{profile.email}</p> : <p className="text-[11px] text-slate-500">Superadmin</p>}
                </div>
                <div className="h-9 w-9 rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center text-xs font-bold shadow-sm">
                  {getInitials(profile.name)}
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${menuOpen ? "rotate-180" : ""}`} />
              </button>

              {menuOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-200 shadow-lg py-1 z-50">
                  <div className="px-4 py-3 border-b border-slate-100 sm:hidden">
                    <p className="text-sm font-semibold text-slate-800 truncate">{profile.name}</p>
                    {profile.email ? <p className="text-xs text-slate-500 truncate">{profile.email}</p> : null}
                  </div>
                  <Link
                    to="/profil"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <UserRound className="w-4 h-4" />
                    Mon profil
                  </Link>
                  <Link
                    to="/parametres"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="w-4 h-4" />
                    Paramètres
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    Déconnexion
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
