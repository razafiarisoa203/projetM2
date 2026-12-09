import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Shield, X, Save } from "lucide-react";
import { toast } from "react-toastify";
import SuperAdminLayout from "./SuperAdminLayout";
import { roleService } from "../../services/api/roleService";

const APP_ID = Number(import.meta.env.VITE_APP_ID) || 65;

type Role = { role_id?: number; id?: number; role_name?: string; role_slug?: string; [k: string]: any };

const emptyForm = { role_name: "", role_slug: "" };

export default function SuperAdminRoles() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Role | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await roleService.getRoles(APP_ID);
      setRoles(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Erreur chargement des rôles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (r: Role) => {
    setEditing(r);
    setForm({ role_name: r.role_name || "", role_slug: r.role_slug || "" });
    setShowForm(true);
  };
  const close = () => { setShowForm(false); setEditing(null); setForm(emptyForm); };

  const onNameChange = (v: string) => {
    setForm((f) => ({
      ...f,
      role_name: v,
      ...(!editing ? { role_slug: v.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-_]/g, "") } : {}),
    }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.role_name.trim() || !form.role_slug.trim()) {
      toast.error("Nom et slug requis.");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        const id = editing.role_id ?? editing.id;
        const updated = await roleService.updateRole(id, form);
        const next = (updated as any)?.data || updated || { ...editing, ...form };
        setRoles((prev) => prev.map((r) => ((r.role_id ?? r.id) === id ? { ...r, ...next } : r)));
        toast.success("Rôle mis à jour");
      } else {
        const created = await roleService.createRole(form, APP_ID);
        const next = (created as any)?.data || created;
        if (next) setRoles((prev) => [next, ...prev]);
        else await load();
        toast.success("Rôle créé");
      }
      close();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (r: Role) => {
    const id = r.role_id ?? r.id;
    if (!id) return;
    if (!window.confirm(`Supprimer le rôle "${r.role_name}" ?`)) return;
    try {
      await roleService.deleteRole(id);
      setRoles((prev) => prev.filter((x) => (x.role_id ?? x.id) !== id));
      toast.success("Rôle supprimé");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Suppression impossible");
    }
  };

  return (
    <SuperAdminLayout title="Rôles & permissions" subtitle="Gestion des rôles de l'application">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-gray-500">{roles.length} rôle(s)</p>
          <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
            <Plus className="w-4 h-4" /> Nouveau rôle
          </button>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-gray-500">Chargement des rôles...</div>
          ) : roles.length === 0 ? (
            <div className="p-10 text-center">
              <Shield className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Aucun rôle.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Nom</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Slug</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">ID</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {roles.map((r) => {
                    const id = r.role_id ?? r.id;
                    return (
                      <tr key={String(id)} className="hover:bg-gray-50">
                        <td className="px-5 py-3 font-medium text-gray-900">{r.role_name || "—"}</td>
                        <td className="px-5 py-3">
                          <span className="inline-block font-mono text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded">{r.role_slug || "—"}</span>
                        </td>
                        <td className="px-5 py-3 text-gray-500 font-mono text-xs">{String(id ?? "—")}</td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-2">
                            <button onClick={() => openEdit(r)} className="p-2 rounded-md text-gray-500 hover:bg-gray-100 hover:text-emerald-700" title="Modifier">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button onClick={() => remove(r)} className="p-2 rounded-md text-gray-500 hover:bg-red-50 hover:text-red-600" title="Supprimer" disabled={r.role_slug === "admin"}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={close}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">{editing ? "Modifier le rôle" : "Nouveau rôle"}</h3>
              <button onClick={close} className="p-1 text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom du rôle *</label>
                <input value={form.role_name} onChange={(e) => onNameChange(e.target.value)} required
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" placeholder="Ex: Gestionnaire" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Slug *</label>
                <input value={form.role_slug} onChange={(e) => setForm((f) => ({ ...f, role_slug: e.target.value }))}
                  readOnly={!!editing} required
                  className={`w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 ${editing ? "bg-gray-100 text-gray-500" : ""}`}
                  placeholder="ex: gestionnaire" />
                <p className="mt-1 text-xs text-gray-500">Identifiant technique (auto-généré à la création).</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={close} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50">Annuler</button>
                <button type="submit" disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60">
                  <Save className="w-4 h-4" />{saving ? "Enregistrement..." : "Enregistrer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </SuperAdminLayout>
  );
}
