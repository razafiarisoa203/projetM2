import { Languages, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import HeaderDashboard from "../components/HeaderDashboard";
import Sidebar from "../components/Sidebar";

const SettingsPage = () => {
  const { i18n } = useTranslation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [isDark, setIsDark] = useState(() => {
    try {
      return (
        localStorage.getItem("theme") === "dark" ||
        localStorage.getItem("darkMode") === "true" ||
        document.documentElement.classList.contains("dark")
      );
    } catch {
      return document.documentElement.classList.contains("dark");
    }
  });

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    try {
      localStorage.setItem("theme", isDark ? "dark" : "light");
      localStorage.setItem("darkMode", String(isDark));
    } catch (error) {
      console.error("Impossible d'enregistrer le thème :", error);
    }
  }, [isDark]);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((open) => !open);
  };

  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
      {isMobile && isSidebarOpen && (
        <button
          type="button"
          aria-label="Fermer le menu"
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
          <div className="bg-green-50 dark:bg-gray-900 p-6 mb-8 -mt-6">
            <div className="ml-4 mr-4 lg:ml-14 lg:mr-16">
              <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">
                Paramètres de l’application
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Personnalisez l'apparence et la langue de la plateforme.
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12 px-4 sm:px-8 lg:px-20">
            <div className="mx-auto max-w-4xl space-y-5">
              <section className="rounded-2xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-900/40 p-3 text-emerald-700 dark:text-emerald-400">
                      {isDark ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
                    </div>
                    <div>
                      <h2 className="font-semibold text-gray-900 dark:text-white">Thème de l’application</h2>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        Choisissez un affichage clair ou sombre. Votre choix est mémorisé sur cet appareil.
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex rounded-xl bg-gray-100 dark:bg-gray-900 p-1" role="group" aria-label="Thème">
                    <button
                      type="button"
                      aria-pressed={!isDark}
                      onClick={() => setIsDark(false)}
                      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                        !isDark
                          ? "bg-white text-emerald-700 shadow-sm dark:bg-gray-700 dark:text-emerald-300"
                          : "text-gray-600 dark:text-gray-300"
                      }`}
                    >
                      <Sun className="h-4 w-4" />
                      Clair
                    </button>
                    <button
                      type="button"
                      aria-pressed={isDark}
                      onClick={() => setIsDark(true)}
                      className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                        isDark
                          ? "bg-white text-emerald-700 shadow-sm dark:bg-gray-700 dark:text-emerald-300"
                          : "text-gray-600 dark:text-gray-300"
                      }`}
                    >
                      <Moon className="h-4 w-4" />
                      Sombre
                    </button>
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-gray-100 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-900/40 p-3 text-emerald-700 dark:text-emerald-400">
                      <Languages className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-semibold text-gray-900 dark:text-white">Langue</h2>
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        Choisissez la langue utilisée dans l’application.
                      </p>
                    </div>
                  </div>
                  <label className="sr-only" htmlFor="app-language">Langue de l’application</label>
                  <select
                    id="app-language"
                    value={(i18n.language || "fr").split("-")[0]}
                    onChange={(event) => i18n.changeLanguage(event.target.value)}
                    className="min-w-44 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-2.5 text-sm text-gray-900 dark:text-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="fr">Français</option>
                    <option value="mg">Malagasy</option>
                  </select>
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default SettingsPage;
