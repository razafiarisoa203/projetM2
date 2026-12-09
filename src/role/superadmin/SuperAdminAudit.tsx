import React, { useEffect, useState } from "react";
import { RefreshCw, Search, ScrollText, AlertCircle } from "lucide-react";
import SuperAdminLayout from "./SuperAdminLayout";
import { auditService, type AuditLog } from "../../services/api/auditService";

const PAGE_SIZE = 20;

function fmtDate(v: any) {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function pickAction(l: AuditLog) {
  return l.action || l.event || l.type || l.operation || "—";
}
function pickUser(l: AuditLog) {
  if (typeof l.user === "string") return l.user;
  if (l.user?.email) return l.user.email;
  if (l.user?.user_email) return l.user.user_email;
  if (l.user?.user_pseudo) return l.user.user_pseudo;
  return l.user_email || l.user_id || l.actor || "—";
}
function pickEntity(l: AuditLog) {
  const e = l.entity || l.resource || l.target || l.module || "";
  const id = l.entity_id || l.resource_id || l.target_id || "";
  return e ? `${e}${id ? ` #${id}` : ""}` : (id ? String(id) : "—");
}
function pickDetails(l: AuditLog) {
  const d = l.details ?? l.metadata ?? l.payload ?? l.description ?? l.message;
  if (!d) return "—";
  if (typeof d === "string") return d;
  try { const s = JSON.stringify(d); return s.length > 120 ? s.slice(0, 117) + "..." : s; } catch { return "—"; }
}

export default function SuperAdminAudit() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [source, setSource] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await auditService.getLogs(page, PAGE_SIZE, debounced);
      setLogs(res.logs || []);
      setSource(res.source || "");
      setPagination({ page: res.page || page, total: res.total || 0, totalPages: res.totalPages || 1 });
    } catch (e: any) {
      console.error(e);
      const status = e?.response?.status;
      const msg = e?.response?.data?.message || e?.message || "Impossible de charger les journaux d'audit.";
      setError(status === 404 ? "Aucun endpoint d'audit trouvé sur le gateway (essayé: /serviceauth/audit-logs, /audits, /logs)." : msg);
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [page, debounced]);

  return (
    <SuperAdminLayout title="Journal d'audit" subtitle={source ? `Source: ${source}` : "Traçabilité des actions"}>
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher (action, utilisateur...)"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30" />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">{pagination.total} entrée(s)</span>
            <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {error && (
            <div className="px-5 py-4 bg-amber-50 text-amber-800 text-sm border-b border-amber-100 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium">Journal d'audit indisponible</p>
                <p className="text-amber-700/90 mt-0.5">{error}</p>
                <p className="text-amber-700/80 mt-1">L'interface est prête ; elle s'alimentera dès que l'endpoint d'audit sera exposé par le backend.</p>
              </div>
            </div>
          )}
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-10 text-center text-sm text-gray-500">Chargement du journal...</div>
            ) : logs.length === 0 && !error ? (
              <div className="p-10 text-center">
                <ScrollText className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">Aucune entrée d'audit.</p>
              </div>
            ) : (
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Date</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Action</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Utilisateur</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Cible</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Détails</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {logs.map((l, idx) => (
                    <tr key={String(l.id ?? idx)} className="hover:bg-gray-50 align-top">
                      <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{fmtDate(l.created_at || l.timestamp || l.date)}</td>
                      <td className="px-5 py-3">
                        <span className="inline-flex px-2 py-1 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">{pickAction(l)}</span>
                      </td>
                      <td className="px-5 py-3 text-gray-900">{pickUser(l)}</td>
                      <td className="px-5 py-3 text-gray-600">{pickEntity(l)}</td>
                      <td className="px-5 py-3 text-gray-500 max-w-[360px]"><span className="line-clamp-2 break-words">{pickDetails(l)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {!loading && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-gray-100 bg-gray-50">
              <button disabled={pagination.page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1.5 rounded-md border text-sm ${pagination.page <= 1 ? "text-gray-400 border-gray-200 bg-white cursor-not-allowed" : "text-gray-700 border-gray-300 bg-white hover:bg-gray-50"}`}>Précédent</button>
              <span className="text-xs text-gray-600">Page {pagination.page} sur {pagination.totalPages}</span>
              <button disabled={pagination.page >= pagination.totalPages} onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className={`px-3 py-1.5 rounded-md border text-sm ${pagination.page >= pagination.totalPages ? "text-gray-400 border-gray-200 bg-white cursor-not-allowed" : "text-gray-700 border-gray-300 bg-white hover:bg-gray-50"}`}>Suivant</button>
            </div>
          )}
        </div>
      </div>
    </SuperAdminLayout>
  );
}
