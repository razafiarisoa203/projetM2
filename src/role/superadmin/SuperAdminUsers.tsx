import React, { useEffect, useMemo, useState } from "react";
import { Eye, RefreshCw, Search, ShieldPlus, X } from "lucide-react";
import { toast } from "react-toastify";
import SuperAdminLayout from "./SuperAdminLayout";
import { getUsers } from "../../services/api/userService";
import { citoyenService } from "../../services/api/citoyenService";
import { roleService } from "../../services/api/roleService";
import { buildCitizenPhotoUrl } from "../../utils/urlHelper";

const PAGE_SIZE = 10;
const ROLES_APP_ID = Number(import.meta.env.VITE_APP_ID) || 65;

function formatDate(value: any) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("fr-FR");
}

function fullName(u: any) {
  const name = [u?.citizen_name, u?.citizen_lastname, u?.first_name, u?.last_name, u?.nom, u?.prenom]
    .filter(Boolean)
    .join(" ")
    .trim();
  return name || u?.user_pseudo || u?.username || u?.name || "";
}

function getPhoto(u: any) {
  const raw = u?.citizen_photo || u?.photo || u?.avatar || u?.citizen?.citizen_photo;
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  return buildCitizenPhotoUrl(raw);
}

function pickCitizenId(u: any) {
  return u?.id_citizen || u?.citizen_id || u?.citizen?.id_citizen || u?.citizen?.citizen_id || null;
}

function pickUserId(u: any) {
  return u?.user_id || u?.id || null;
}

function display(v: any) {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

export default function SuperAdminUsers() {
  const [rowsData, setRowsData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, totalPages: 1 });
  const [selected, setSelected] = useState<any | null>(null);

  const [roles, setRoles] = useState<any[]>([]);
  const [roleTarget, setRoleTarget] = useState<any | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [savingRole, setSavingRole] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    (async () => {
      try {
        const r = await roleService.getRoles(ROLES_APP_ID);
        setRoles(Array.isArray(r) ? r : []);
      } catch (e) {
        console.error("Erreur chargement rôles:", e);
      }
    })();
  }, []);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getUsers(page, PAGE_SIZE, debouncedSearch);
      const base = (res.users || []).map((u: any) => u?._raw || u);

      const enriched = await Promise.all(
        base.map(async (u: any) => {
          const idCitizen = pickCitizenId(u);
          if (!idCitizen) return { ...u, _citizen: null };
          try {
            const detail = await citoyenService.getCitizenData(idCitizen);
            const citizen = detail?.data ?? detail?.citizen ?? detail;
            if (citizen && typeof citizen === "object") {
              return {
                ...u,
                ...citizen,
                user_email: u.user_email || u.email || citizen.citizen_email || citizen.email,
                user_phone: u.user_phone || u.phone || citizen.citizen_phone || citizen.phone,
                user_pseudo: u.user_pseudo || u.username,
                id_citizen: citizen.id_citizen ?? idCitizen,
                _citizen: citizen,
              };
            }
            return { ...u, _citizen: null };
          } catch {
            return { ...u, _citizen: null };
          }
        })
      );

      setRowsData(enriched);
      setPagination({
        page: res.page ?? page,
        limit: res.limit ?? PAGE_SIZE,
        total: res.total ?? base.length,
        totalPages: res.totalPages ?? 1,
      });
    } catch (e: any) {
      console.error(e);
      const msg = e?.response?.data?.message || e?.message || "Impossible de charger les utilisateurs.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debouncedSearch]);

  const openRoleModal = (u: any) => {
    setRoleTarget(u);
    const current = u?.appUserRoles?.[0]?.role?.role_id ?? u?.appUserRoles?.[0]?.role?.id ?? "";
    setSelectedRoleId(current ? String(current) : "");
  };

  const assignRole = async () => {
    if (!roleTarget) return;
    const userId = pickUserId(roleTarget);
    if (!userId) {
      toast.error("ID utilisateur introuvable.");
      return;
    }
    if (!selectedRoleId) {
      toast.error("Sélectionnez un rôle.");
      return;
    }
    setSavingRole(true);
    try {
      await roleService.assignUserRoles(userId, [parseInt(selectedRoleId, 10)], ROLES_APP_ID);
      toast.success("Rôle assigné avec succès.");
      setRoleTarget(null);
      await load();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Erreur lors de l'assignation du rôle.");
    } finally {
      setSavingRole(false);
    }
  };

  const rows = useMemo(() => rowsData, [rowsData]);

  return (
    <SuperAdminLayout title="Gestion des utilisateurs" subtitle="Gateway (serviceauth) + citoyen par id_citizen">
      <div className="space-y-4">
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher (nom, email, téléphone...)"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">{pagination.total} utilisateur(s)</span>
            <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              Actualiser
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {error && <div className="px-5 py-4 bg-red-50 text-red-700 text-sm border-b border-red-100">{error}</div>}
          <div className="overflow-x-auto">
            {loading ? (
              <div className="p-10 text-center text-sm text-gray-500">Chargement des utilisateurs...</div>
            ) : (
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Utilisateur</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Email</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Téléphone</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Rôle(s)</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-gray-500">Aucun utilisateur trouvé.</td>
                    </tr>
                  ) : (
                    rows.map((u, idx) => {
                      const photo = getPhoto(u);
                      const name = fullName(u);
                      const idCitizen = pickCitizenId(u);
                      const phone = display(u?.user_phone || u?.citizen_phone || u?.phone);
                      const email = display(u?.user_email || u?.citizen_email || u?.email);
                      const rolesList = Array.isArray(u?.appUserRoles) ? u.appUserRoles.map((ur: any) => ur?.role?.role_name).filter(Boolean) : [];
                      return (
                        <tr key={idCitizen ? String(idCitizen) : String(u?.user_id || u?.id || `row-${idx}`)} className="hover:bg-gray-50">
                          <td className="px-5 py-3">
                            <div className="flex items-center gap-3">
                              {photo ? (
                                <img src={photo} alt="" className="h-9 w-9 rounded-full object-cover bg-gray-100" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                              ) : (
                                <div className="h-9 w-9 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-semibold">
                                  {name.split(" ").filter(Boolean).slice(0, 2).map((p: string) => p[0]).join("").toUpperCase() || "U"}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="font-medium text-gray-900 truncate">{name}</p>
                                {u?.user_pseudo ? <p className="text-xs text-gray-500 truncate">{u.user_pseudo}</p> : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3 text-gray-700">{email}</td>
                          <td className="px-5 py-3 text-gray-700">{phone}</td>
                          <td className="px-5 py-3">
                            <div className="flex flex-wrap gap-1">
                              {rolesList.length > 0 ? rolesList.map((r: string) => (
                                <span key={r} className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">{r}</span>
                              )) : null}
                            </div>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openRoleModal(u)}
                                className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100"
                                title="Assigner un rôle"
                              >
                                <ShieldPlus className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setSelected(u)}
                                className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100"
                                title="Voir les détails"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>

          {!loading && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 px-5 py-3 border-t border-gray-100 bg-gray-50">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className={`px-3 py-1.5 rounded-md border text-sm ${pagination.page <= 1 ? "text-gray-400 border-gray-200 bg-white cursor-not-allowed" : "text-gray-700 border-gray-300 bg-white hover:bg-gray-50"}`}
              >
                Précédent
              </button>
              <span className="text-xs text-gray-600">Page {pagination.page} sur {pagination.totalPages}</span>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className={`px-3 py-1.5 rounded-md border text-sm ${pagination.page >= pagination.totalPages ? "text-gray-400 border-gray-200 bg-white cursor-not-allowed" : "text-gray-700 border-gray-300 bg-white hover:bg-gray-50"}`}
              >
                Suivant
              </button>
            </div>
          )}
        </div>
      </div>

      {selected && (() => {
        const u = selected;
        const photo = getPhoto(u);
        const name = fullName(u);
        const rolesList = Array.isArray(u?.appUserRoles) ? u.appUserRoles.map((ur: any) => ur?.role?.role_name).filter(Boolean) : [];
        const fields: [string, any][] = [
          ["Nom complet", name],
          ["Pseudo", u?.user_pseudo || u?.username],
          ["Email", u?.user_email || u?.citizen_email || u?.email],
          ["Téléphone", u?.user_phone || u?.citizen_phone || u?.phone],
          ["ID citoyen", pickCitizenId(u)],
          ["Adresse", u?.citizen_adress || u?.adresse || u?.address],
          ["Fokontany", u?.fokotany?.name || u?.fokotany_name],
          ["Date de naissance", formatDate(u?.citizen_birth_date || u?.birth_date || u?.date_naissance)],
          ["Nationalité", u?.citizen_nationality || u?.nationality],
          ["Rôle(s)", rolesList.join(", ")],
        ].filter(([, v]) => display(v));
        return (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={() => setSelected(null)}>
            <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-4 mb-5">
                <div className="flex items-center gap-3 min-w-0">
                  {photo ? (
                    <img src={photo} alt="" className="h-12 w-12 rounded-full object-cover bg-gray-100" />
                  ) : (
                    <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-semibold">
                      {name.split(" ").filter(Boolean).slice(0, 2).map((p: string) => p[0]).join("").toUpperCase() || "U"}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-lg font-semibold text-gray-900 truncate">{name}</h3>
                    <p className="text-xs text-gray-500">Détails utilisateur</p>
                  </div>
                </div>
                <button onClick={() => setSelected(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                {fields.map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</dt>
                    <dd className="mt-0.5 text-sm text-gray-900 break-words">{String(value)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        );
      })()}

      {roleTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={() => setRoleTarget(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Assigner un rôle</h3>
                <p className="text-sm text-gray-500 mt-0.5">{fullName(roleTarget) || roleTarget?.user_email || "Utilisateur"}</p>
              </div>
              <button onClick={() => setRoleTarget(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-2">Rôle actuel</p>
                <div className="flex flex-wrap gap-1 min-h-[24px]">
                  {(Array.isArray(roleTarget?.appUserRoles) ? roleTarget.appUserRoles.map((ur: any) => ur?.role?.role_name).filter(Boolean) : []).map((r: string) => (
                    <span key={r} className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">{r}</span>
                  ))}
                  {(!roleTarget?.appUserRoles || roleTarget.appUserRoles.length === 0) && <span className="text-sm text-gray-400">Aucun rôle</span>}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nouveau rôle</label>
                <select
                  value={selectedRoleId}
                  onChange={(e) => setSelectedRoleId(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 bg-white"
                >
                  <option value="">Sélectionner un rôle</option>
                  {roles.map((r: any) => {
                    const id = r.role_id ?? r.id;
                    return <option key={String(id)} value={String(id)}>{r.role_name || r.name || `Rôle #${id}`}</option>;
                  })}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setRoleTarget(null)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50">Annuler</button>
                <button type="button" onClick={assignRole} disabled={savingRole || !selectedRoleId} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60">
                  {savingRole ? "Enregistrement..." : "Assigner"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
}
