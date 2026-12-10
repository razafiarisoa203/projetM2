import { FilePlus2, FolderKanban, Layers3, Wallet } from "lucide-react";
import {
  DOMAINS,
  PROJET_STATUS_LABELS,
  formatBudget,
  formatDate,
  getDomain,
  projetStatusClasses,
  type FicheTechnique,
  type Infrastructure,
  type Projet,
} from "./types";
import { Badge, StatCard } from "./ui";

type Props = {
  infrastructures: Infrastructure[];
  fiches: FicheTechnique[];
  projets: Projet[];
};

export default function DashboardPanel({ infrastructures, fiches, projets }: Props) {
  const budget = projets.reduce((sum, p) => sum + p.budget, 0);
  const enCours = projets.filter((p) => p.statut === "en_cours").length;
  const fichesValidees = fiches.filter((f) => f.statut === "validee").length;

  const cards = [
    { label: "Infrastructures", value: String(infrastructures.length), icon: Layers3, tone: "bg-violet-50 text-violet-700" },
    { label: "Fiches techniques", value: String(fiches.length), icon: FilePlus2, tone: "bg-sky-50 text-sky-700" },
    { label: "Projets en cours", value: String(enCours), icon: FolderKanban, tone: "bg-amber-50 text-amber-700" },
    { label: "Budget total", value: formatBudget(budget), icon: Wallet, tone: "bg-emerald-50 text-emerald-700" },
  ];

  const recents = [...projets].slice(0, 5);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon, tone }) => (
          <StatCard key={label} label={label} value={value} icon={icon} tone={tone} />
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Projets récents</h2>
            <p className="mt-0.5 text-xs text-slate-500">{projets.length} projet(s) au total · {fichesValidees} fiche(s) validée(s)</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Projet", "Domaine", "Budget", "Échéance", "Statut"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recents.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-slate-500">Aucun projet pour le moment.</td>
                  </tr>
                ) : (
                  recents.map((projet) => (
                    <tr key={projet.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-medium text-slate-800">{projet.name}</td>
                      <td className="px-4 py-3 text-slate-600">{getDomain(projet.domain).label}</td>
                      <td className="px-4 py-3 text-slate-600">{formatBudget(projet.budget)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(projet.endDate)}</td>
                      <td className="px-4 py-3">
                        <Badge className={projetStatusClasses[projet.statut]}>{PROJET_STATUS_LABELS[projet.statut]}</Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">Répartition par domaine</h2>
          <p className="mt-0.5 text-xs text-slate-500">Infrastructures et projets par spécialité.</p>
          <ul className="mt-4 space-y-3">
            {DOMAINS.map((d) => {
              const infraCount = infrastructures.filter((i) => i.domain === d.id).length;
              const projetCount = projets.filter((p) => p.domain === d.id).length;
              return (
                <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                  <span className="flex items-center gap-2 text-sm text-slate-700">
                    <span className={`h-2 w-2 rounded-full ${d.dot}`} />
                    {d.label}
                  </span>
                  <span className="flex items-center gap-2 text-xs text-slate-500">
                    <span title="Infrastructures">{infraCount} infra</span>
                    <span className="text-slate-300">·</span>
                    <span title="Projets">{projetCount} proj.</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-700">
            Chaque domaine est rattaché à ses techniciens dédiés (routes, infrastructures, environnement, assainissement, marchés).
          </p>
        </div>
      </div>
    </div>
  );
}
