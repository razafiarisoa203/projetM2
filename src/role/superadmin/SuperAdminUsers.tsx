import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Eye, Pencil, Plus, RefreshCw, Search, ShieldPlus, Trash2, X } from "lucide-react";
import { toast } from "react-toastify";
import SuperAdminLayout from "./SuperAdminLayout";
import CreateUserModal from "./CreateUserModal";
import EditUserModal from "./EditUserModal";
import { getUsers } from "../../services/api/userService";
import { authService } from "../../services/api/authService";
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

function roleIdsOf(u: any): number[] {
  if (!Array.isArray(u?.appUserRoles)) return [];
  return u.appUserRoles
    .map((ur: any) => ur?.role?.role_id ?? ur?.role?.id)
    .filter((v: any) => v !== undefined && v !== null)
    .map((v: any) => Number(v));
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
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);
  const [savingRole, setSavingRole] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    setSelectedRoleIds(roleIdsOf(u));
  };

  const toggleRole = (id: number) => {
    setSelectedRoleIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const assignRole = async () => {
    if (!roleTarget) return;
    const userId = pickUserId(roleTarget);
    if (!userId) {
      toast.error("ID utilisateur introuvable.");
      return;
    }

    const currentIds = roleIdsOf(roleTarget);
    const added = selectedRoleIds.filter((id) => !currentIds.includes(id));
    const removed = currentIds.filter((id) => !selectedRoleIds.includes(id));

    if (added.length === 0 && removed.length === 0) {
      toast.info("Aucune modification à enregistrer.");
      setRoleTarget(null);
      return;
    }

    setSavingRole(true);
    try {
      if (added.length > 0) {
        await roleService.assignUserRoles(userId, added, ROLES_APP_ID);
      }
      if (removed.length > 0) {
        await roleService.removeUserRoles(userId, removed, ROLES_APP_ID);
      }
      toast.success("Rôles mis à jour avec succès.");
      setRoleTarget(null);
      await load();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Erreur lors de la mise à jour des rôles.");
    } finally {
      setSavingRole(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const userId = pickUserId(deleteTarget);
    if (!userId) {
      toast.error("ID utilisateur introuvable.");
      return;
    }
    setDeleting(true);
    try {
      await authService.deleteUserById(userId);
      toast.success("Utilisateur supprimé avec succès.");
      setDeleteTarget(null);
      await load();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Erreur lors de la suppression de l'utilisateur.");
    } finally {
      setDeleting(false);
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
            <button onClick={() => setShowCreate(true)} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
              <Plus className="w-4 h-4" /> Nouvel utilisateur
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
                        <tr key={`${pickUserId(u) || idCitizen || "row"}-${idx}`} className="hover:bg-gray-50">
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
                                title="Gérer les rôles"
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
                              <button
                                onClick={() => setEditTarget(u)}
                                className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-sky-700 bg-sky-50 hover:bg-sky-100"
                                title="Modifier l'utilisateur"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => setDeleteTarget(u)}
                                className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-red-700 bg-red-50 hover:bg-red-100"
                                title="Supprimer l'utilisateur"
                              >
                                <Trash2 className="w-4 h-4" />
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
                <h3 className="text-lg font-semibold text-gray-900">Gérer les rôles</h3>
                <p className="text-sm text-gray-500 mt-0.5">{fullName(roleTarget) || roleTarget?.user_email || "Utilisateur"}</p>
              </div>
              <button onClick={() => setRoleTarget(null)} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-2">Rôles actuels</p>
                <div className="flex flex-wrap gap-1 min-h-[24px]">
                  {(Array.isArray(roleTarget?.appUserRoles) ? roleTarget.appUserRoles.map((ur: any) => ur?.role?.role_name).filter(Boolean) : []).map((r: string) => (
                    <span key={r} className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">{r}</span>
                  ))}
                  {(!roleTarget?.appUserRoles || roleTarget.appUserRoles.length === 0) && <span className="text-sm text-gray-400">Aucun rôle</span>}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700">Sélectionner les rôles</label>
                  <span className="text-[11px] text-gray-500">{selectedRoleIds.length} sélectionné(s)</span>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
                  {roles.length === 0 ? (
                    <p className="px-3 py-4 text-sm text-gray-400">Aucun rôle disponible.</p>
                  ) : (
                    roles.map((r: any) => {
                      const id = Number(r.role_id ?? r.id);
                      const checked = selectedRoleIds.includes(id);
                      return (
                        <label
                          key={String(id)}
                          className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${checked ? "bg-emerald-50/70" : "hover:bg-gray-50"}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRole(id)}
                            className="h-4 w-4 rounded border-gray-300 accent-emerald-600 focus:ring-emerald-500/40"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-medium text-gray-900 truncate">{r.role_name || r.name || `Rôle #${id}`}</span>
                            {r.role_slug ? <span className="block text-[11px] text-gray-500 font-mono truncate">{r.role_slug}</span> : null}
                          </span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setRoleTarget(null)} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50">Annuler</button>
                <button type="button" onClick={assignRole} disabled={savingRole} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60">
                  {savingRole ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCreate && (
        <CreateUserModal
          roles={roles}
          onClose={() => setShowCreate(false)}
          onCreated={load}
        />
      )}

      {editTarget && (
        <EditUserModal
          user={editTarget}
          onClose={() => setEditTarget(null)}
          onUpdated={load}
        />
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={() => !deleting && setDeleteTarget(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-gray-900">Supprimer l'utilisateur</h3>
                <p className="mt-1 text-sm text-gray-600">
                  Voulez-vous vraiment supprimer{" "}
                  <span className="font-medium text-gray-900">
                    {fullName(deleteTarget) || deleteTarget?.user_email || deleteTarget?.email || "cet utilisateur"}
                  </span>{" "}
                  ? Cette action est irréversible.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                {deleting ? "Suppression..." : "Supprimer"}
              </button>
            </div>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
}
