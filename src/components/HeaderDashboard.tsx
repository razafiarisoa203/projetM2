import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Languages,
  Moon,
  Sun,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  LogOut,
  Check,
  CheckCheck,
  X,
  UserRound,
  Settings,
} from "lucide-react";
import { authService } from "../services/api/authService";
import { citoyenService } from "../services/api/citoyenService";
import { notificationService } from "../services/api/notificationService";
import { useNotificationSocket } from "../hooks/useNotificationSocket";
import { logout as ssoLogout } from "../utils/logout";

// Libellé du fil d'Ariane selon la page
const PAGE_LABELS = [
  { match: ["/dashboard-client"], parent: "Tableau de Bord", current: "Vue d'ensemble" },
  { match: ["/alignement-list"], parent: "Alignement", current: "Liste des alignements" },
  { match: ["/alignment-details"], parent: "Alignement", current: "Détails" },
  { match: ["/alignement"], parent: "Alignement", current: "Nouvelle demande" },
  { match: ["/permis-list"], parent: "Permis de Construire", current: "Liste des permis" },
  { match: ["/permis-details"], parent: "Permis de Construire", current: "Détails" },
  { match: ["/permis"], parent: "Permis de Construire", current: "Nouvelle demande" },
  { match: ["/permis-remblai"], parent: "Permis de Remblayage", current: "Registre" },
  { match: ["/terrain"], parent: "Terrain", current: "Vue d'ensemble" },
  { match: ["/paiements"], parent: "Paiements", current: "Historique" },
  { match: ["/demandeur"], parent: "Demandeur", current: "Vue d'ensemble" },
  { match: ["/profil"], parent: "Compte", current: "Mon profil" },
  { match: ["/parametres"], parent: "Préférences", current: "Paramètres de l’application" },
];

const getCrumbs = (pathname) => {
  const exact = PAGE_LABELS.find((p) => p.match.includes(pathname));
  if (exact) return exact;
  const prefix = PAGE_LABELS.filter((p) =>
    p.match.some((m) => pathname.startsWith(m + "/"))
  ).sort((a, b) => b.match[0].length - a.match[0].length)[0];
  return prefix || { parent: "Tableau de Bord", current: "Vue d'ensemble" };
};

const getInitials = (name) =>
  (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "U";

const formatNotifDate = (dateString) => {
  if (!dateString) return "";
  const s = String(dateString).trim();
  const match = s.match(
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/
  );
  if (match) {
    const [, , month, day, hour, minute] = match;
    return `${day}/${month} ${hour}:${minute}`;
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("fr-FR", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const HeaderDashboard = ({
  toggleSidebar,
  isSidebarOpen,
  isMobile,
}) => {
  const { i18n } = useTranslation();
  const { pathname } = useLocation();
  const crumbs = getCrumbs(pathname);

  const [isDark, setIsDark] = useState(() => {
    try {
      return (
        localStorage.getItem("theme") === "dark" ||
        localStorage.getItem("darkMode") === "true" ||
        document.documentElement.classList.contains("dark")
      );
    } catch {
      return false;
    }
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [currentLanguage, setCurrentLanguage] = useState(i18n.language || "fr");

  const menuRef = useRef(null);
  const notifRef = useRef(null);
  const langRef = useRef(null);

  // Infos utilisateur de base + récupération citoyen
  const rawUser = authService.getUserInfo() || {};
  const id_citizen =
    rawUser?.id_citizen || rawUser?.citizen_id || rawUser?.id || null;
  const baseEmail =
    rawUser?.user_email || rawUser?.email || rawUser?.mail || "";
  const fallbackName = useMemo(
    () =>
      [rawUser?.prenom, rawUser?.nom].filter(Boolean).join(" ") ||
      rawUser?.user_pseudo ||
      rawUser?.username ||
      rawUser?.name ||
      rawUser?.nom_complet ||
      [rawUser?.citizen_name, rawUser?.citizen_lastname]
        .filter(Boolean)
        .join(" ") ||
      "Utilisateur",
    [
      rawUser?.prenom,
      rawUser?.nom,
      rawUser?.user_pseudo,
      rawUser?.username,
      rawUser?.name,
      rawUser?.nom_complet,
      rawUser?.citizen_name,
      rawUser?.citizen_lastname,
    ]
  );

  const [profileInfo, setProfileInfo] = useState({
    fullName: fallbackName,
    email: baseEmail,
  });

  useEffect(() => {
    let isMounted = true;

    const loadCitizen = async () => {
      if (!id_citizen) {
        if (isMounted) {
          setProfileInfo({ fullName: fallbackName, email: baseEmail });
        }
        return;
      }

      try {
        const data = await citoyenService.getCitizenData(id_citizen);
        if (isMounted) {
          const citizenFullName =
            [data?.citizen_lastname, data?.citizen_name]
              .filter(Boolean)
              .join(" ")
              .trim() || fallbackName;
          setProfileInfo({
            fullName: citizenFullName,
            email: data?.email || data?.user_email || baseEmail,
          });
        }
      } catch (error) {
        console.error("Erreur chargement profil:", error);
        if (isMounted) {
          setProfileInfo({ fullName: fallbackName, email: baseEmail });
        }
      }
    };

    loadCitizen();
    return () => {
      isMounted = false;
    };
  }, [id_citizen, fallbackName, baseEmail]);

  // Notifications (polling auto toutes les 8s)
  const {
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    refetch,
  } = useNotificationSocket(id_citizen, 8000);

  const handleMarkAsRead = async (id) => {
    try {
      await markAsRead(id);
    } catch (error) {
      console.error("Erreur marquage notification comme lue:", error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead();
    } catch (error) {
      console.error("Erreur marquage toutes notifications comme lues:", error);
    }
  };

  const handleDeleteNotification = async (id, e) => {
    e.stopPropagation();
    try {
      if (notificationService.deleteNotification) {
        await notificationService.deleteNotification(id);
      }
    } catch (error) {
      console.error("Erreur suppression notification:", error);
    } finally {
      refetch?.();
    }
  };

  // Mode sombre
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
      localStorage.setItem("darkMode", String(isDark));
    } catch {
      /* ignore */
    }
  }, [isDark]);

  // Langue
  useEffect(() => {
    const onLangChanged = (lng) => setCurrentLanguage(lng || "fr");
    i18n.on("languageChanged", onLangChanged);
    return () => i18n.off("languageChanged", onLangChanged);
  }, [i18n]);

  const handleChangeLanguage = (lng) => {
    i18n.changeLanguage(lng);
    setCurrentLanguage(lng);
    setLangOpen(false);
  };

  const normalizedLang = (currentLanguage || "fr").split("-")[0].toLowerCase();

  // Fermer les menus au clic extérieur
  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (langRef.current && !langRef.current.contains(e.target)) {
        setLangOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const handleLogout = async () => {
    try {
      await ssoLogout();
    } catch (error) {
      console.error("Erreur de déconnexion :", error);
    }
  };

  const iconBtn =
    "relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-gray-700 dark:hover:text-gray-200 transition-colors";

  return (
    <header className="fixed top-0 right-0 left-0 lg:left-64 h-[72px] bg-white dark:bg-gray-800 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between px-4 sm:px-8 z-30">
      {/* Gauche : menu mobile + fil d'Ariane */}
      <div className="flex items-center gap-3 min-w-0">
        {isMobile && (
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isSidebarOpen ? "Fermer le menu" : "Ouvrir le menu"}
            className={iconBtn}
          >
            <Menu className="w-5 h-5" />
          </button>
        )}

        <nav className="flex items-center gap-2 text-sm min-w-0" aria-label="Breadcrumb">
          <Link
            to="/dashboard-client"
            className="font-medium text-gray-900 dark:text-white hover:text-[#269745] transition-colors truncate"
          >
            Tableau de Bord
          </Link>
          {pathname !== "/dashboard-client" && crumbs.parent !== "Tableau de Bord" && (
            <>
              <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <span className="text-gray-900 dark:text-white truncate hidden sm:inline">
                {crumbs.parent}
              </span>
            </>
          )}
          <ChevronRight className="w-4 h-4 text-gray-400 flex-shrink-0" />
          <span className="text-gray-500 dark:text-gray-400 truncate">{crumbs.current}</span>
        </nav>
      </div>

      {/* Droite : actions + profil */}
      <div className="flex items-center gap-1 sm:gap-2">
        {/* Langue */}
        <div className="relative" ref={langRef}>
          <button
            type="button"
            onClick={() => {
              setLangOpen((o) => !o);
              setNotifOpen(false);
              setMenuOpen(false);
            }}
            title="Langue"
            aria-label="Changer de langue"
            aria-expanded={langOpen}
            className={`${iconBtn} flex items-center gap-1`}
          >
            <Languages className="w-5 h-5" />
            <span className="text-xs font-semibold uppercase">{normalizedLang}</span>
          </button>

          {langOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-36 rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-lg py-1 z-50"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => handleChangeLanguage("fr")}
                className={`w-full px-4 py-2 text-sm text-left transition-colors ${
                  normalizedLang === "fr"
                    ? "bg-emerald-50 dark:bg-emerald-900/30 text-[#269745] dark:text-emerald-400 font-medium"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                }`}
              >
                Français
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleChangeLanguage("mg")}
                className={`w-full px-4 py-2 text-sm text-left transition-colors ${
                  normalizedLang === "mg"
                    ? "bg-emerald-50 dark:bg-emerald-900/30 text-[#269745] dark:text-emerald-400 font-medium"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                }`}
              >
                Malagasy
              </button>
            </div>
          )}
        </div>

        {/* Thème */}
        <button
          type="button"
          onClick={() => setIsDark((d) => !d)}
          title={isDark ? "Mode clair" : "Mode sombre"}
          aria-label="Changer de thème"
          className={iconBtn}
        >
          {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setMenuOpen(false);
              setLangOpen(false);
              if (next) refetch?.();
            }}
            title="Notifications"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className={iconBtn}
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-lg overflow-hidden z-50">
              <div className="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1 text-xs text-[#269745] dark:text-emerald-400 hover:underline font-medium"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    Tout marquer comme lu
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700/50">
                {!notifications || notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-gray-500 dark:text-gray-400">
                    Aucune notification
                  </div>
                ) : (
                  notifications.map((notif, index) => (
                    <div
                      key={notif.id ?? notif._id ?? `notif-${index}`}
                      className={`p-3.5 text-left transition-colors flex items-start gap-2 ${
                        notif.isRead
                          ? "bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                          : "bg-emerald-50/50 dark:bg-gray-700/40 text-gray-900 dark:text-gray-100 font-medium"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm leading-snug break-words">
                          {notif.message}
                        </p>
                        {notif.createdAt && (
                          <span className="text-[11px] text-gray-400 dark:text-gray-500 block mt-1">
                            {formatNotifDate(notif.createdAt)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!notif.isRead && (
                          <button
                            type="button"
                            onClick={() => handleMarkAsRead(notif.id)}
                            title="Marquer comme lu"
                            className="p-1 hover:bg-emerald-100 dark:hover:bg-gray-600 rounded-full text-[#269745] dark:text-emerald-400 transition-colors"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteNotification(notif.id, e)}
                          title="Supprimer la notification"
                          className="p-1 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-full text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="hidden sm:block mx-2 h-9 w-px bg-gray-200 dark:bg-gray-700" />

        {/* Profil */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => {
              setMenuOpen((o) => !o);
              setNotifOpen(false);
              setLangOpen(false);
            }}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            className="flex items-center gap-3 rounded-xl pl-1 pr-1 py-1 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            <div className="hidden sm:block text-right leading-tight">
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                {profileInfo.fullName}
              </p>
              {profileInfo.email && (
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {profileInfo.email}
                </p>
              )}
            </div>
            <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-[#269745] dark:text-emerald-400 flex items-center justify-center text-sm font-semibold">
              {getInitials(profileInfo.fullName)}
            </div>
            <ChevronDown
              className={`w-4 h-4 text-gray-500 transition-transform ${
                menuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-56 rounded-xl bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-lg py-1 z-50"
            >
              <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 sm:hidden">
                <p className="text-sm font-semibold text-gray-900 dark:text-white">
                  {profileInfo.fullName}
                </p>
                {profileInfo.email && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {profileInfo.email}
                  </p>
                )}
              </div>
              <Link
                to="/profil"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <UserRound className="w-4 h-4" />
                Mon profil
              </Link>
              <Link
                to="/parametres"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <Settings className="w-4 h-4" />
                Paramètres
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Déconnexion
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default HeaderDashboard;