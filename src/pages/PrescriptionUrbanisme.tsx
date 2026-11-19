import React, { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import Carte from "../components/cartographie/carte";

const PrescriptionUrbanisme = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  // Gestion du responsive (sidebar)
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

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isMobile={isMobile}
      />

      {/* Overlay mobile */}
      {isMobile && isSidebarOpen && (
        <div
          onClick={toggleSidebar}
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
        />
      )}

      <div className="lg:ml-64 flex-1 min-w-0 flex flex-col">
        <HeaderDashboard
          toggleSidebar={toggleSidebar}
          isSidebarOpen={isSidebarOpen}
          isMobile={isMobile}
        />

        <main className="flex-1 pt-[72px]">
          <div className="px-4 sm:px-8 lg:px-12 py-10 space-y-8">
            {/* Titre */}
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold text-gray-900 dark:text-white tracking-tight">
                Prescription d'Urbanisme
              </h1>
              <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
                Gestion des prescriptions d'urbanisme
              </p>
            </div>

            {/* Contenu principal - Carte */}
            <div
              className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 p-4 sm:p-6 overflow-hidden"
              style={{ height: "calc(100vh - 230px)", minHeight: "480px" }}
            >
              <Carte />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PrescriptionUrbanisme;