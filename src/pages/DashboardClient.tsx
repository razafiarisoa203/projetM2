import { useMemo, useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import HeaderDashboard from "../components/HeaderDashboard";
import InfrastructureMap, {
  STATUS_COLORS,
  STATUS_LABELS,
  TYPE_LABELS,
  type Infrastructure,
  type InfraStatus,
  type InfraType,
} from "../components/dashboard/InfrastructureMap";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock3,
  Droplets,
  Filter,
  GraduationCap,
  HeartPulse,
  Lightbulb,
  MapPinned,
  Route,
  Search,
  Wrench,
} from "lucide-react";

const DATA: Infrastructure[] = [];

const typeIcon: Record<InfraType, any> = {
  voirie: Route,
  eclairage: Lightbulb,
  eau: Droplets,
  education: GraduationCap,
  sante: HeartPulse,
};

const DashboardClient = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"tous" | InfraStatus>("tous");
  const [typeFilter, setTypeFilter] = useState<"tous" | InfraType>("tous");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    handleResize();
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleSidebar = () => {
    if (isMobile) setIsSidebarOpen((prev) => !prev);
  };

  const filtered = useMemo(() => {
    return DATA.filter((d) => {
      const q = search.toLowerCase().trim();
      const matchesSearch = !q || d.name.toLowerCase().includes(q) || d.commune.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "tous" || d.status === statusFilter;
      const matchesType = typeFilter === "tous" || d.type === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [search, statusFilter, typeFilter]);

  const selected = useMemo(() => DATA.find((d) => d.id === selectedId) || filtered[0] || null, [selectedId, filtered]);

  useEffect(() => {
    if (selectedId && !filtered.some((f) => f.id === selectedId)) {
      setSelectedId(filtered[0]?.id ?? null);
    }
  }, [filtered, selectedId]);

  const stats = useMemo(() => {
    const total = DATA.length;
    const critique = DATA.filter((d) => d.status === "critique").length;
    const surveiller = DATA.filter((d) => d.status === "a_surveiller").length;
    const fonctionnel = DATA.filter((d) => d.status === "fonctionnel").length;
    const taux = total > 0 ? Math.round((fonctionnel / total) * 100) : 0;
    return { total, critique, surveiller, fonctionnel, taux };
  }, []);

  const byType = useMemo(() => {
    const types: InfraType[] = ["voirie", "eclairage", "eau", "education", "sante"];
    return types.map((t) => ({
      type: t,
      total: DATA.filter((d) => d.type === t).length,
      critiques: DATA.filter((d) => d.type === t && d.status === "critique").length,
    }));
  }, []);

  const priorities = useMemo(() => {
    return [...DATA]
      .filter((d) => d.status !== "fonctionnel")
      .sort((a, b) => {
        const p = { Haute: 0, Moyenne: 1, Basse: 2 };
        if (a.status !== b.status) return a.status === "critique" ? -1 : 1;
        return p[a.priority] - p[b.priority];
      })
      .slice(0, 5);
  }, []);

  const statCards = [
    { label: "Infrastructures suivies", value: stats.total, icon: Building2, color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/30" },
    { label: "État critique", value: stats.critique, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50 dark:bg-red-900/30" },
    { label: "À surveiller", value: stats.surveiller, icon: Clock3, color: "text-amber-600", bg: "bg-amber-50 dark:bg-amber-900/30" },
    { label: "Taux fonctionnel", value: `${stats.taux}%`, icon: CheckCircle2, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/30" },
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex transition-colors duration-300">
      <Sidebar isSidebarOpen={isSidebarOpen} toggleSidebar={toggleSidebar} isMobile={isMobile} />
      {isMobile && isSidebarOpen && <div onClick={toggleSidebar} className="fixed inset-0 bg-black/40 z-30 lg:hidden" />}

      <div className="lg:ml-64 flex-1 min-w-0 flex flex-col">
        <HeaderDashboard toggleSidebar={toggleSidebar} isSidebarOpen={isSidebarOpen} isMobile={isMobile} />

        <main className="flex-1 pt-[72px]">
          <div className="px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">Aide à la décision</p>
                <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">Tableau de bord des infrastructures urbaines</h1>
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Visualisez l'état du réseau, localisez les points critiques et priorisez les interventions.</p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-3 py-2 text-xs text-gray-600 dark:text-gray-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {DATA.length} infrastructure(s)
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {statCards.map((s) => (
                <div key={s.label} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 px-5 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{s.label}</p>
                      <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white tracking-tight">{s.value}</p>
                    </div>
                    <div className={`p-2.5 rounded-xl ${s.bg} ${s.color}`}>
                      <s.icon className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-[1.7fr_1fr] gap-6">
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 overflow-hidden">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-5 py-4 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center gap-2">
                    <MapPinned className="w-5 h-5 text-emerald-600" />
                    <div>
                      <h2 className="text-base font-semibold text-gray-900 dark:text-white">Carte des infrastructures</h2>
                      <p className="text-xs text-gray-500 dark:text-gray-400">Cliquez un point pour voir le détail</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-gray-600 dark:text-gray-300">
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:STATUS_COLORS.fonctionnel}} />Fonctionnel</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:STATUS_COLORS.a_surveiller}} />À surveiller</span>
                    <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor:STATUS_COLORS.critique}} />Critique</span>
                  </div>
                </div>

                <div className="p-3 sm:p-4">
                  <div className="flex flex-col md:flex-row gap-3 mb-3">
                    <div className="relative flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une infrastructure ou une commune..."
                        className="w-full h-10 pl-9 pr-3 rounded-lg bg-gray-50 dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 border border-gray-200 dark:border-gray-700 outline-none focus:ring-2 focus:ring-emerald-500/30" />
                    </div>
                    <div className="flex gap-2">
                      <div className="relative">
                        <Filter className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
                        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="h-10 pl-8 pr-3 rounded-lg bg-gray-50 dark:bg-gray-900 text-sm border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200">
                          <option value="tous">Tous les états</option>
                          <option value="fonctionnel">Fonctionnel</option>
                          <option value="a_surveiller">À surveiller</option>
                          <option value="critique">Critique</option>
                        </select>
                      </div>
                      <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="h-10 px-3 rounded-lg bg-gray-50 dark:bg-gray-900 text-sm border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200">
                        <option value="tous">Tous les types</option>
                        <option value="voirie">Voirie</option>
                        <option value="eclairage">Éclairage</option>
                        <option value="eau">Eau</option>
                        <option value="education">Éducation</option>
                        <option value="sante">Santé</option>
                      </select>
                    </div>
                  </div>

                  <InfrastructureMap items={filtered} selectedId={selected?.id ?? null} onSelect={(it) => setSelectedId(it.id)} height="420px" />
                  <p className="mt-2 text-[11px] text-gray-400">{filtered.length} élément(s) affiché(s) sur {DATA.length}</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 p-5">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">Détail de l'infrastructure</h2>
                  {selected ? (
                    <div className="mt-4 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                          {(() => { const Icon = typeIcon[selected.type]; return <Icon className="w-5 h-5" />; })()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 dark:text-white leading-snug">{selected.name}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{selected.commune}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-lg bg-gray-50 dark:bg-gray-900/60 p-3">
                          <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Type</p>
                          <p className="mt-1 font-medium text-gray-900 dark:text-white">{TYPE_LABELS[selected.type]}</p>
                        </div>
                        <div className="rounded-lg bg-gray-50 dark:bg-gray-900/60 p-3">
                          <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Priorité</p>
                          <p className={`mt-1 font-medium ${selected.priority === "Haute" ? "text-red-600" : selected.priority === "Moyenne" ? "text-amber-600" : "text-gray-700 dark:text-gray-200"}`}>{selected.priority}</p>
                        </div>
                      </div>
                      <div className="rounded-lg bg-gray-50 dark:bg-gray-900/60 p-3">
                        <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">État</p>
                        <div className="mt-2 inline-flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[selected.status] }} />
                          <span className="text-sm font-medium text-gray-900 dark:text-white">{STATUS_LABELS[selected.status]}</span>
                        </div>
                      </div>
                      <div className="rounded-lg bg-gray-50 dark:bg-gray-900/60 p-3">
                        <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-gray-400">Diagnostic</p>
                        <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">{selected.detail}</p>
                      </div>
                      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-900/20 p-3">
                        <p className="text-[11px] uppercase tracking-wide text-emerald-700 dark:text-emerald-400">Action recommandée</p>
                        <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-100">
                          {selected.status === "critique" ? "Planifier une intervention prioritaire et sécuriser la zone." : selected.status === "a_surveiller" ? "Programmer une inspection et prévoir un budget de maintenance." : "Aucune action urgente. Maintenir le suivi périodique."}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-gray-500">Aucune infrastructure sélectionnée.</p>
                  )}
                </div>

                <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 p-5">
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">Répartition par type</h2>
                  <div className="mt-4 space-y-3">
                    {byType.map((t) => {
                      const Icon = typeIcon[t.type];
                      const pct = DATA.length > 0 ? Math.round((t.total / DATA.length) * 100) : 0;
                      return (
                        <div key={t.type}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="inline-flex items-center gap-2 text-gray-700 dark:text-gray-300"><Icon className="w-4 h-4 text-gray-500" />{TYPE_LABELS[t.type]}</span>
                            <span className="text-gray-500 dark:text-gray-400">{t.total} <span className="text-red-500">{t.critiques ? `· ${t.critiques} crit.` : ""}</span></span>
                          </div>
                          <div className="mt-1.5 h-2 rounded-full bg-gray-100 dark:bg-gray-700 overflow-hidden">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200/70 dark:border-gray-700 overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h2 className="text-base font-semibold text-gray-900 dark:text-white">Priorités d'intervention</h2>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Infrastructures nécessitant une action, classées par urgence</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{priorities.length} éléments</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-700/40 text-left">
                      <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Infrastructure</th>
                      <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Type</th>
                      <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Commune</th>
                      <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">État</th>
                      <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Priorité</th>
                      <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Action recommandée</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {priorities.map((item) => (
                      <tr key={item.id} onClick={() => setSelectedId(item.id)} className={`cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors ${selectedId === item.id ? "bg-emerald-50/50 dark:bg-emerald-900/10" : ""}`}>
                        <td className="px-5 py-3 font-medium text-gray-900 dark:text-white">{item.name}</td>
                        <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{TYPE_LABELS[item.type]}</td>
                        <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{item.commune}</td>
                        <td className="px-5 py-3">
                          <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: `${STATUS_COLORS[item.status]}1A`, color: STATUS_COLORS[item.status] }}>
                            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[item.status] }} />
                            {STATUS_LABELS[item.status]}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className={`text-xs font-semibold ${item.priority === "Haute" ? "text-red-600" : item.priority === "Moyenne" ? "text-amber-600" : "text-gray-600 dark:text-gray-300"}`}>{item.priority}</span>
                        </td>
                        <td className="px-5 py-3 text-gray-600 dark:text-gray-300">{item.status === "critique" ? "Intervention prioritaire" : "Inspection & maintenance planifiée"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default DashboardClient;
