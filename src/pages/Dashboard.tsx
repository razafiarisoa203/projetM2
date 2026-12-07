import {
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  FolderOpen,
  MapPin,
  MoreHorizontal,
  Mountain,
  Search,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import HeaderDashboard from '../components/HeaderDashboard';

const ActionsDashboard = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);

  React.useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  // Données d'exemple (à remplacer par tes appels API)
  const allActions = useMemo(
    () => [
      {
        id: '1',
        reference: 'PC-2024-0892',
        demandeur: 'Andry Randriamanana',
        type: 'Construction',
        date: 'Il y a 2 heures',
        status: 'en_cours',
        statusText: 'En cours',
      },
      {
        id: '2',
        reference: 'AL-2024-0145',
        demandeur: 'Marie Louise Vololona',
        type: 'Alignement',
        date: 'Hier à 14:30',
        status: 'valide',
        statusText: 'Validé',
      },
      {
        id: '3',
        reference: 'RE-2024-0032',
        demandeur: 'Société Z-Urban',
        type: 'Remblayage',
        date: '3 Oct 2024',
        status: 'rejete',
        statusText: 'Rejeté',
      },
      {
        id: '4',
        reference: 'AL-2024-0148',
        demandeur: 'Hery Razafindratsira',
        type: 'Alignement',
        date: '2 Oct 2024',
        status: 'valide',
        statusText: 'Validé',
      },
      {
        id: '5',
        reference: 'PC-2024-0901',
        demandeur: 'Faly Nivohy',
        type: 'Construction',
        date: '1 Oct 2024',
        status: 'en_cours',
        statusText: 'En cours',
      },
    ],
    []
  );

  // Filtrage
  const filteredActions = useMemo(() => {
    return allActions.filter((action) => {
      const matchesSearch =
        !searchTerm ||
        action.reference.toLowerCase().includes(searchTerm.toLowerCase()) ||
        action.demandeur.toLowerCase().includes(searchTerm.toLowerCase()) ||
        action.type.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus =
        statusFilter === 'all' || action.status === statusFilter;

      const matchesType =
        typeFilter === 'all' ||
        action.type.toLowerCase() === typeFilter.toLowerCase();

      return matchesSearch && matchesStatus && matchesType;
    });
  }, [allActions, searchTerm, statusFilter, typeFilter]);

  // Stats (exemple — brancher sur tes vraies données)
  const stats = {
    dossiersEnAttente: 124,
    permisDelivres: 1842,
    alignementsValides: 567,
    remblayages: 89,
  };

  // Badge de statut style Figma
  const getStatusBadge = (status, statusText) => {
    const config = {
      en_cours: {
        bg: 'bg-amber-50 dark:bg-amber-900/30',
        text: 'text-amber-700 dark:text-amber-300',
        ring: 'ring-amber-600/20',
        dot: 'bg-amber-500',
      },
      valide: {
        bg: 'bg-emerald-50 dark:bg-emerald-900/30',
        text: 'text-emerald-700 dark:text-emerald-300',
        ring: 'ring-emerald-600/20',
        dot: 'bg-emerald-500',
      },
      rejete: {
        bg: 'bg-red-50 dark:bg-red-900/30',
        text: 'text-red-700 dark:text-red-300',
        ring: 'ring-red-600/20',
        dot: 'bg-red-500',
      },
    }[status] || {
      bg: 'bg-gray-50 dark:bg-gray-700',
      text: 'text-gray-700 dark:text-gray-300',
      ring: 'ring-gray-600/20',
      dot: 'bg-gray-400',
    };

    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${config.bg} ${config.text} ${config.ring}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${config.dot}`} />
        {statusText}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isMobile={isMobile}
      />

      {isMobile && isSidebarOpen && (
        <div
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
          {/* Header section */}
          <div className="bg-green-50 dark:bg-gray-900 p-6 mb-8 -mt-6">
            <div className="ml-4 mr-4 lg:ml-14 lg:mr-16">
              <h1 className="text-2xl lg:text-3xl font-semibold text-gray-900 dark:text-white tracking-tight">
                Bienvenue dans l'Archive Numérique
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Gestion centralisée des autorisations d'urbanisme à Madagascar
              </p>
            </div>
          </div>

          {/* Contenu principal */}
          <div className="space-y-6 bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12 transition-colors duration-200">
            {/* ——— Stats Cards ——— */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {[
                {
                  title: 'Dossiers en attente',
                  value: stats.dossiersEnAttente.toLocaleString(),
                  icon: Clock,
                },
                {
                  title: 'Permis délivrés',
                  value: stats.permisDelivres.toLocaleString(),
                  icon: FileText,
                },
                {
                  title: 'Alignements validés',
                  value: stats.alignementsValides.toLocaleString(),
                  icon: CheckCircle2,
                },
                {
                  title: 'Remblayages',
                  value: stats.remblayages.toLocaleString(),
                  icon: Mountain,
                },
              ].map((stat) => (
                <div
                  key={stat.title}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col justify-between min-h-[110px]"
                >
                  <div className="flex items-start justify-between">
                    <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                      {stat.title}
                    </span>
                    <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                      <stat.icon className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight mt-2">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* ——— Filtres ——— */}
            <div className="flex flex-col lg:flex-row gap-3 ml-4 mr-4 lg:ml-20 lg:mr-20">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Rechercher un dossier..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-emerald-500/40 outline-none shadow-sm"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[130px]"
                >
                  <option value="all">Statut Tous</option>
                  <option value="en_cours">En cours</option>
                  <option value="valide">Validé</option>
                  <option value="rejete">Rejeté</option>
                </select>

                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none min-w-[130px]"
                >
                  <option value="all">Type Tous</option>
                  <option value="Construction">Construction</option>
                  <option value="Alignement">Alignement</option>
                  <option value="Remblayage">Remblayage</option>
                </select>
              </div>
            </div>

            {/* ——— Tableau Demandes Récentes ——— */}
            <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden ml-4 mr-4 lg:ml-20 lg:mr-20">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 sm:px-6 py-5 border-b border-gray-100 dark:border-gray-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                  Demandes Récentes
                </h2>
                <Link
                  to="/dashboard/actions"
                  className="inline-flex items-center gap-1 text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors"
                >
                  Voir tout
                  <ChevronRight className="w-4 h-4" />
                </Link>
              </div>

              {/* Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Référence
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Demandeur
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider hidden sm:table-cell">
                        Type
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider hidden md:table-cell">
                        Date
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        Statut
                      </th>
                      <th className="px-4 sm:px-6 py-3.5 text-right text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        {/* Actions */}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                    {filteredActions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-gray-400 dark:text-gray-500"
                        >
                          Aucune demande trouvée
                        </td>
                      </tr>
                    ) : (
                      filteredActions.map((action) => (
                        <tr
                          key={action.id}
                          className="hover:bg-gray-50/80 dark:hover:bg-gray-700/50 transition-colors"
                        >
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                            <span className="font-medium text-emerald-600 dark:text-emerald-400">
                              {action.reference}
                            </span>
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-900 dark:text-white font-medium">
                            {action.demandeur}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden sm:table-cell">
                            {action.type}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300 hidden md:table-cell">
                            {action.date}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                            {getStatusBadge(action.status, action.statusText)}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-right">
                            <button className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 transition-colors">
                              <MoreHorizontal className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* ——— Cartes d'accès rapide ——— */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20">
              {[
                {
                  title: 'Alignement',
                  description: 'Consulter les certificats et les demandes',
                  icon: MapPin,
                  path: '/alignements',
                },
                {
                  title: 'Permis de Construire',
                  description: 'Retrouver les autorisations de construction',
                  icon: Building2,
                  path: '/permis-construction',
                },
                {
                  title: 'Permis de Remblayage',
                  description: 'Accéder au registre des demandes',
                  icon: Mountain,
                  path: '/remblayage',
                },
              ].map((card) => (
                <button
                  key={card.title}
                  onClick={() => navigate(card.path)}
                  className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 text-left hover:shadow-md hover:border-emerald-200 dark:hover:border-emerald-800 transition-all group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                      <card.icon className="w-5 h-5" />
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 dark:text-gray-600 group-hover:text-emerald-500 transition-colors" />
                  </div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-1">
                    {card.title}
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {card.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default ActionsDashboard;