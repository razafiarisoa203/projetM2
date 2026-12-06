import {
  AlertCircle,
  Banknote,
  Building2,
  CreditCard,
  LoaderCircle,
  Map,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import axios from "axios";
import { useCallback, useEffect, useMemo, useState } from "react";
import HeaderDashboard from "../components/HeaderDashboard";
import Sidebar from "../components/Sidebar";
import { paymentService } from "../services/api/paymentService";
import type {
  PaymentCategory,
  PaymentHistoryRecord,
  PaymentMethodCategory,
} from "../services/api/paymentService";

const CATEGORY_LABELS: Record<PaymentCategory, string> = {
  TERRAIN: "Terrain",
  ALIGNEMENT: "Alignement",
  PERMIS_CONSTRUIRE: "Permis de construire",
  OTHER: "Autre",
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const formatAmount = (amount: number) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(amount)} Ar`;

const formatDate = (date: string) => {
  if (!date) return "—";
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Indian/Antananarivo",
  }).format(parsed);
};

const isPaid = (status: string) => ["PAID", "CONFIRMED", "SUCCESS"].includes(status.toUpperCase());

const getStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    INITIATED: "Initié",
    PENDING: "En attente",
    TO_VERIFY: "À vérifier",
    PAID: "Payé",
    CONFIRMED: "Confirmé",
    SUCCESS: "Payé",
    REJECTED: "Rejeté",
    FAILED: "Échoué",
  };
  return labels[status.toUpperCase()] || "Statut inconnu";
};

const getStatusClasses = (status: string) => {
  switch (status.toUpperCase()) {
    case "PAID":
    case "CONFIRMED":
    case "SUCCESS":
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300";
    case "PENDING":
    case "INITIATED":
    case "TO_VERIFY":
      return "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300";
    case "REJECTED":
    case "FAILED":
      return "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300";
    default:
      return "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300";
  }
};

const PaymentsPage = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [payments, setPayments] = useState<PaymentHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<PaymentCategory | "ALL">("ALL");
  const [methodFilter, setMethodFilter] = useState<PaymentMethodCategory | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPayments(await paymentService.getMyPayments());
    } catch (loadError: unknown) {
      console.error("Erreur de chargement de l'historique des paiements :", loadError);
      const responseData = axios.isAxiosError(loadError) ? loadError.response?.data : null;
      const apiError = isRecord(responseData) ? responseData : null;
      const nestedError = isRecord(apiError?.error) ? apiError.error : null;
      const apiMessage =
        (typeof nestedError?.message === "string" && nestedError.message) ||
        (typeof apiError?.message === "string" && apiError.message);
      setError(
        apiMessage ||
          (loadError instanceof Error ? loadError.message : "") ||
          "Impossible de charger l'historique des paiements."
      );
      setPayments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const filteredPayments = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase("fr");
    return payments.filter((payment) => {
      const matchesSearch =
        !normalizedSearch ||
        [payment.reference, payment.id, payment.serviceName, payment.method]
          .some((value) => value.toLocaleLowerCase("fr").includes(normalizedSearch));
      const matchesCategory = categoryFilter === "ALL" || payment.category === categoryFilter;
      const matchesMethod = methodFilter === "ALL" || payment.methodCategory === methodFilter;
      const matchesStatus = statusFilter === "ALL" || payment.status.toUpperCase() === statusFilter;
      return matchesSearch && matchesCategory && matchesMethod && matchesStatus;
    });
  }, [payments, search, categoryFilter, methodFilter, statusFilter]);

  const categoryStats = useMemo(
    () =>
      (["TERRAIN", "ALIGNEMENT", "PERMIS_CONSTRUIRE"] as PaymentCategory[]).map((category) => {
        const categoryPayments = payments.filter((payment) => payment.category === category);
        const confirmedAmount = categoryPayments
          .filter((payment) => isPaid(payment.status))
          .reduce((total, payment) => total + payment.amount, 0);
        return { category, count: categoryPayments.length, confirmedAmount };
      }),
    [payments]
  );

  const confirmedTotal = payments
    .filter((payment) => isPaid(payment.status))
    .reduce((total, payment) => total + payment.amount, 0);
  const cashCount = payments.filter((payment) => payment.methodCategory === "CASH").length;
  const mobileMoneyCount = payments.filter((payment) => payment.methodCategory === "MOBILE_MONEY").length;

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((open) => !open);
  };

  const serviceIcon = (category: PaymentCategory) => {
    if (category === "TERRAIN") return Map;
    if (category === "PERMIS_CONSTRUIRE") return Building2;
    return CreditCard;
  };

  return (
    <div className="min-h-screen bg-green-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        toggleSidebar={toggleSidebar}
        isMobile={isMobile}
      />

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
                Mes paiements
              </h1>
              <p className="mt-1.5 text-sm text-gray-600 dark:text-gray-400">
                Suivez les paiements de vos terrains, alignements et permis de construire.
              </p>
            </div>
          </div>

          <div className="space-y-6 bg-white dark:bg-gray-900 -mt-10 pt-8 pb-12 transition-colors duration-200">
            <section
              aria-label="Statistiques des paiements"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 ml-4 mr-4 lg:ml-20 lg:mr-20"
            >
              <div className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 min-h-[130px]">
                <div className="flex items-start justify-between">
                  <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                    Total confirmé
                  </span>
                  <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                    <Wallet className="w-4 h-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-gray-900 dark:text-white mt-3">
                  {error ? "—" : formatAmount(confirmedTotal)}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {error
                    ? "Statistiques indisponibles"
                    : `${payments.filter((payment) => isPaid(payment.status)).length} paiement(s) confirmé(s)`}
                </p>
              </div>

              {categoryStats.map(({ category, count, confirmedAmount }) => {
                const Icon = serviceIcon(category);
                return (
                  <div
                    key={category}
                    className="bg-white dark:bg-gray-800 rounded-2xl p-5 shadow-sm border border-gray-100 dark:border-gray-700 min-h-[130px]"
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                        {CATEGORY_LABELS[category]}
                      </span>
                      <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-3">
                      {error ? "—" : formatAmount(confirmedAmount)}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {error ? "Statistiques indisponibles" : `${count} transaction(s)`}
                    </p>
                  </div>
                );
              })}
            </section>

            <section className="flex flex-wrap gap-3 ml-4 mr-4 lg:ml-20 lg:mr-20" aria-label="Modes de paiement">
              <div className="inline-flex items-center gap-2 rounded-xl bg-gray-50 dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300">
                <Banknote className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Espèces : <span className="font-semibold">{error ? "—" : cashCount}</span>
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl bg-gray-50 dark:bg-gray-800 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300">
                <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                Mobile Money : <span className="font-semibold">{error ? "—" : mobileMoneyCount}</span>
              </div>
            </section>

            {error && (
              <div
                role="alert"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mx-4 lg:mx-20 rounded-xl border border-yellow-200 dark:border-yellow-900/60 bg-yellow-50 dark:bg-yellow-900/20 p-4 text-sm text-yellow-800 dark:text-yellow-300"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Historique pas encore indisponible</p>
                    <p className="mt-0.5">{error}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={loadPayments}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 dark:border-red-800 px-3 py-2 font-medium hover:bg-red-100 dark:hover:bg-red-900/40"
                >
                  <RefreshCw className="w-4 h-4" />
                  Réessayer
                </button>
              </div>
            )}

            <section className="mx-4 lg:mx-20 space-y-3" aria-label="Filtres des paiements">
              <div className="flex flex-col lg:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="search"
                    aria-label="Rechercher un paiement"
                    placeholder="Rechercher par référence ou service..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 text-sm placeholder:text-gray-400 border border-gray-200 dark:border-gray-700 focus:ring-2 focus:ring-emerald-500/40 outline-none shadow-sm"
                  />
                </div>
                <div className="flex flex-wrap gap-3">
                  <select
                    aria-label="Filtrer par service"
                    value={categoryFilter}
                    onChange={(event) => setCategoryFilter(event.target.value as PaymentCategory | "ALL")}
                    className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none"
                  >
                    <option value="ALL">Tous les services</option>
                    <option value="TERRAIN">Terrain</option>
                    <option value="ALIGNEMENT">Alignement</option>
                    <option value="PERMIS_CONSTRUIRE">Permis de construire</option>
                    <option value="OTHER">Autre</option>
                  </select>
                  <select
                    aria-label="Filtrer par mode de paiement"
                    value={methodFilter}
                    onChange={(event) => setMethodFilter(event.target.value as PaymentMethodCategory | "ALL")}
                    className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none"
                  >
                    <option value="ALL">Tous les modes</option>
                    <option value="CASH">Espèces</option>
                    <option value="MOBILE_MONEY">Mobile Money</option>
                    <option value="OTHER">Autre</option>
                  </select>
                  <select
                    aria-label="Filtrer par statut"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    className="h-11 px-4 rounded-xl bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm border border-gray-200 dark:border-gray-700 shadow-sm focus:ring-2 focus:ring-emerald-500/40 outline-none"
                  >
                    <option value="ALL">Tous les statuts</option>
                    <option value="INITIATED">Initié</option>
                    <option value="PAID">Payés</option>
                    <option value="CONFIRMED">Confirmés</option>
                    <option value="SUCCESS">Payés</option>
                    <option value="PENDING">En attente</option>
                    <option value="TO_VERIFY">À vérifier</option>
                    <option value="REJECTED">Rejetés</option>
                    <option value="FAILED">Échoués</option>
                  </select>
                </div>
              </div>
            </section>

            <section className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden mx-4 lg:mx-20">
              <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-5 border-b border-gray-100 dark:border-gray-700">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                    Historique des transactions
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    {error ? "Historique indisponible" : `${filteredPayments.length} résultat(s)`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadPayments}
                  disabled={loading}
                  aria-label="Actualiser l'historique"
                  className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
                  <span className="hidden sm:inline">Actualiser</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      {["Référence", "Date", "Service", "Mode de paiement", "Montant", "Statut"].map((heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className="px-4 sm:px-6 py-3.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50 dark:divide-gray-700">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                          <span className="inline-flex items-center gap-2">
                            <LoaderCircle className="w-4 h-4 animate-spin" />
                            Chargement des paiements…
                          </span>
                        </td>
                      </tr>
                    ) : filteredPayments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                          {error
                            ? "Les transactions ne peuvent pas être affichées tant que l'historique est indisponible."
                            : payments.length
                              ? "Aucun paiement ne correspond à ces filtres."
                              : "Aucun paiement enregistré pour le moment."}
                        </td>
                      </tr>
                    ) : (
                      filteredPayments.map((payment) => (
                        <tr
                          key={payment.id}
                          className="hover:bg-gray-50/80 dark:hover:bg-gray-700/50 transition-colors"
                        >
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap font-medium text-emerald-700 dark:text-emerald-400">
                            {payment.reference || payment.id}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                            {formatDate(payment.createdAt)}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-900 dark:text-white">
                            {payment.serviceName || CATEGORY_LABELS[payment.category]}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                            {payment.method}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap font-semibold text-gray-900 dark:text-white">
                            {formatAmount(payment.amount)}
                          </td>
                          <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClasses(payment.status)}`}>
                              {getStatusLabel(payment.status)}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
};

export default PaymentsPage;
