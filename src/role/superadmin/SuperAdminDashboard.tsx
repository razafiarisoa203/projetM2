import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Users, Shield, KeyRound, ScrollText, ArrowRight, RefreshCw } from "lucide-react";
import SuperAdminLayout from "./SuperAdminLayout";
import { getUsers } from "../../services/api/userService";
import { roleService } from "../../services/api/roleService";
import permissionService from "../../services/api/permissionService";
import { auditService } from "../../services/api/auditService";

const APP_ID = Number(import.meta.env.VITE_APP_ID) || 65;

type Stats = {
  users: number | null;
  roles: number | null;
  permissions: number | null;
  audits: number | null;
};

function pct(value: number | null, max: number) {
  if (value === null) return 0;
  return Math.max(6, Math.round((value / max) * 100));
}

export default function SuperAdminDashboard() {
  const [stats, setStats] = useState<Stats>({ users: null, roles: null, permissions: null, audits: null });
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const [usersRes, rolesRes, permsRes, auditsRes] = await Promise.allSettled([
      getUsers(1, 1, ""),
      roleService.getRoles(APP_ID),
      permissionService.getPermissions(APP_ID),
      auditService.getLogs(1, 1, ""),
    ]);

    setStats({
      users: usersRes.status === "fulfilled" ? (usersRes.value?.total ?? usersRes.value?.users?.length ?? 0) : null,
      roles: rolesRes.status === "fulfilled" ? (Array.isArray(rolesRes.value) ? rolesRes.value.length : 0) : null,
      permissions: permsRes.status === "fulfilled" ? (Array.isArray(permsRes.value) ? permsRes.value.length : 0) : null,
      audits: auditsRes.status === "fulfilled" ? (auditsRes.value?.total ?? auditsRes.value?.logs?.length ?? 0) : null,
    });
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const cards = [
    { label: "Utilisateurs", value: stats.users, icon: Users, to: "/superadmin/utilisateurs", color: "bg-emerald-50 text-emerald-700 ring-emerald-100", iconBg: "bg-emerald-600", bar: "#10b981", soft: "#d1fae5" },
    { label: "Rôles", value: stats.roles, icon: Shield, to: "/superadmin/roles", color: "bg-sky-50 text-sky-700 ring-sky-100", iconBg: "bg-sky-600", bar: "#0ea5e9", soft: "#e0f2fe" },
    { label: "Permissions", value: stats.permissions, icon: KeyRound, to: "/superadmin/permissions", color: "bg-amber-50 text-amber-700 ring-amber-100", iconBg: "bg-amber-500", bar: "#f59e0b", soft: "#fef3c7" },
    { label: "Entrées d'audit", value: stats.audits, icon: ScrollText, to: "/superadmin/audit", color: "bg-slate-50 text-slate-700 ring-slate-200", iconBg: "bg-slate-700", bar: "#64748b", soft: "#e2e8f0" },
  ];

  const maxVal = useMemo(() => Math.max(1, ...cards.map((c) => c.value ?? 0)), [cards]);
  const total = useMemo(() => cards.reduce((sum, c) => sum + (c.value ?? 0), 0), [cards]);

  // Donut (conic-gradient) basé sur la répartition des 4 modules
  const donut = useMemo(() => {
    if (total <= 0) return "conic-gradient(#e2e8f0 0 100%)";
    let acc = 0;
    const stops = cards.map((c) => {
      const start = (acc / total) * 100;
      acc += c.value ?? 0;
      const end = (acc / total) * 100;
      return `${c.bar} ${start}% ${end}%`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [cards, total]);

  return (
    <SuperAdminLayout title="Tableau de bord" subtitle="Vue d'ensemble de l'administration">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">Aperçu rapide de l'espace superadmin.</p>
          <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-50">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link key={c.to} to={c.to} className="group rounded-2xl border border-slate-200 bg-white p-5 hover:shadow-sm transition-shadow">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{c.label}</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
                      {loading ? "…" : c.value === null ? "—" : c.value}
                    </p>
                  </div>
                  <span className={`h-10 w-10 rounded-xl ${c.iconBg} text-white flex items-center justify-center shadow-sm`}>
                    <Icon className="w-5 h-5" />
                  </span>
                </div>
                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-emerald-700">
                  <span>Ouvrir</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            );
          })}
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Répartition par module</h2>
                <p className="mt-0.5 text-xs text-slate-500">Volume des éléments gérés dans l'espace superadmin</p>
              </div>
              <span className="text-xs text-slate-400">Total: {loading ? "…" : total}</span>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[240px_1fr] items-center">
              <div className="flex items-center justify-center">
                <div className="relative h-44 w-44 rounded-full" style={{ background: loading ? "#e2e8f0" : donut }}>
                  <div className="absolute inset-5 rounded-full bg-white border border-slate-100 flex flex-col items-center justify-center">
                    <span className="text-2xl font-semibold text-slate-900">{loading ? "…" : total}</span>
                    <span className="text-[11px] text-slate-500">éléments</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {cards.map((c) => {
                  const value = c.value ?? 0;
                  const width = loading ? 8 : pct(c.value, maxVal);
                  const share = total > 0 ? Math.round((value / total) * 100) : 0;
                  return (
                    <div key={c.label}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.bar }} />
                          <span className="text-slate-700 truncate">{c.label}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs text-slate-400">{loading ? "" : `${share}%`}</span>
                          <span className="font-semibold text-slate-900 w-10 text-right">{loading ? "…" : c.value === null ? "—" : value}</span>
                        </div>
                      </div>
                      <div className="mt-2 h-2.5 w-full rounded-full" style={{ backgroundColor: c.soft }}>
                        <div
                          className={`h-2.5 rounded-full transition-all duration-500 ${loading ? "opacity-40 animate-pulse" : ""}`}
                          style={{ width: `${width}%`, backgroundColor: c.bar }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-sm font-semibold text-slate-900">Accès rapides</h2>
            <p className="mt-0.5 text-xs text-slate-500">Ouvrir un module d'administration.</p>
            <div className="mt-4 grid gap-3">
              {cards.map((c) => {
                const Icon = c.icon;
                return (
                  <Link key={c.to} to={c.to} className={`flex items-center gap-3 rounded-xl ring-1 ${c.color} px-4 py-3 text-sm font-medium hover:opacity-90`}>
                    <Icon className="w-4 h-4" />
                    <span className="flex-1">{c.label}</span>
                    <span className="text-xs font-semibold">{loading ? "…" : c.value === null ? "—" : c.value}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}
