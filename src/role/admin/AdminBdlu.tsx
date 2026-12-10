import { Activity, ArrowUpRight, Briefcase, FilePlus2, Layers3 } from "lucide-react";
import { Link } from "react-router-dom";
import AdminLayout from "./AdminLayout";

const areas = [
  {
    title: "Gestion des couches",
    description: "Importer et exporter les couches cartographiques du bureau.",
    path: "/admin/bdlu/couches",
    icon: Layers3,
  },
  {
    title: "Fiches techniques",
    description: "Accéder à l’écran de création et de suivi des fiches.",
    path: "/admin/bdlu/fiches-techniques",
    icon: FilePlus2,
  },
  {
    title: "Actions des services",
    description: "Consulter les actions effectuées par les services.",
    path: "/admin/bdlu/actions-services",
    icon: Activity,
  },
  {
    title: "Gestion des services",
    description: "Ajouter et organiser les services du bureau BDLU.",
    path: "/admin/bdlu/services",
    icon: Briefcase,
  },
];

export default function AdminBdlu() {
  return (
    <AdminLayout title="Bureau BDLU">
      <div className="mb-6">
        <h2 className="text-base font-semibold text-slate-900">Bureau BDLU</h2>
        <p className="text-sm text-slate-500 mt-1">
          Espace opérationnel de gestion cartographique et de suivi technique.
        </p>
      </div>

      <section aria-label="Outils BDLU" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {areas.map(({ title, description, path, icon: Icon }) => (
          <Link
            key={path}
            to={path}
            className="group flex min-h-40 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <ArrowUpRight
                className="h-4 w-4 text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-emerald-700"
                aria-hidden="true"
              />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm leading-5 text-slate-600">{description}</p>
          </Link>
        ))}
      </section>
    </AdminLayout>
  );
}
