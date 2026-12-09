import React, { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, KeyRound, X, Save, RefreshCw, Search, Copy } from "lucide-react";
import { toast } from "react-toastify";
import SuperAdminLayout from "./SuperAdminLayout";
import permissionService from "../../services/api/permissionService";

const APP_ID = Number(import.meta.env.VITE_APP_ID) || 65;

type Permission = { permission_id?: number; id?: number; permission_name?: string; permission_slug?: string; description?: string; [k: string]: any };
const emptyForm = { permission_name: "", permission_slug: "", description: "" };

function slugify(v: string) {
  return v.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-_.:]/g, "");
}
function display(v: any) {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

export default function SuperAdminPermissions() {
  const [items, setItems] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Permission | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await permissionService.getPermissions(APP_ID);
      setItems(Array.isArray(data) ? data : []);
    } catch (e: any) {
      console.error(e);
      const msg = e?.response?.data?.message || e?.message || "Erreur chargement des permissions";
      setError(msg);
      if (e?.response?.status !== 404) toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((p) => {
      const name = display(p.permission_name || p.name).toLowerCase();
      const slug = display(p.permission_slug || p.slug).toLowerCase();
      const desc = display(p.description).toLowerCase();
      return name.includes(q) || slug.includes(q) || desc.includes(q);
    });
  }, [items, query]);

  const groupedCount = useMemo(() => {
    const groups = new Set<string>();
    for (const p of items) {
      const slug = display(p.permission_slug || p.slug);
      const head = slug.split(/[.:_-]/)[0] || "autres";
      groups.add(head);
    }
    return groups.size;
  }, [items]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setShowForm(true); };
  const openEdit = (p: Permission) => {
    setEditing(p);
    setForm({
      permission_name: display(p.permission_name || p.name),
      permission_slug: display(p.permission_slug || p.slug),
      description: display(p.description),
    });
    setShowForm(true);
  };
  const close = () => { setShowForm(false); setEditing(null); setForm(emptyForm); };

  const onNameChange = (v: string) => {
    setForm((f) => ({ ...f, permission_name: v, ...(!editing ? { permission_slug: slugify(v) } : {}) }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.permission_name.trim();
    const slug = form.permission_slug.trim();
    if (!name || !slug) { toast.error("Nom et slug requis."); return; }
    setSaving(true);
    try {
      if (editing) {
        const id = editing.permission_id ?? editing.id;
        const updated = await permissionService.updatePermission(id as any, { permission_name: name, permission_slug: slug, description: form.description.trim() });
        const next = (updated as any) || { ...editing, permission_name: name, permission_slug: slug, description: form.description.trim() };
        setItems((prev) => prev.map((p) => ((p.permission_id ?? p.id) === id ? { ...p, ...next } : p)));
        toast.success("Permission mise à jour");
      } else {
        const created = await permissionService.createPermission({ permission_name: name, permission_slug: slug, description: form.description.trim() }, APP_ID);
        const next = (created as any);
        if (next && (next.permission_id || next.id || next.permission_name)) setItems((prev) => [next, ...prev]);
        else await load();
        toast.success("Permission créée");
      }
      close();
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p: Permission) => {
    const id = p.permission_id ?? p.id;
    if (!id) return;
    if (!window.confirm(`Supprimer la permission "${display(p.permission_name || p.name)}" ?`)) return;
    try {
      await permissionService.deletePermission(id as any);
      setItems((prev) => prev.filter((x) => (x.permission_id ?? x.id) !== id));
      toast.success("Permission supprimée");
    } catch (e: any) {
      console.error(e);
      toast.error(e?.response?.data?.message || e?.message || "Suppression impossible");
    }
  };

  const copySlug = async (slug: string) => {
    if (!slug) return;
    try {
      await navigator.clipboard.writeText(slug);
      toast.success("Slug copié");
    } catch {
      toast.info(slug);
    }
  };

  return (
    <SuperAdminLayout title="Permissions" subtitle={`Gestion des permissions (serviceauth, app_id: ${APP_ID})`}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Total</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{items.length}</p>
            <p className="text-xs text-gray-500">permission(s)</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Groupes</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{groupedCount}</p>
            <p className="text-xs text-gray-500">par préfixe de slug</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Résultats</p>
            <p className="mt-1 text-2xl font-bold text-gray-900">{filtered.length}</p>
            <p className="text-xs text-gray-500">affiché(s)</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher (nom, slug, description...)"
              className="w-full h-10 pl-9 pr-3 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
            />
          </div>
          <div className="flex items-center gap-2">
            <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50">
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
            </button>
            <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
              <Plus className="w-4 h-4" /> Nouvelle permission
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {error && (
            <div className="px-5 py-4 bg-amber-50 text-amber-800 text-sm border-b border-amber-100">
              {error}{" "}
              <span className="text-amber-700/80">(L'endpoint permissions peut ne pas être exposé par le gateway — la liste s'affichera quand il sera disponible.)</span>
            </div>
          )}
          {loading ? (
            <div className="p-10 text-center text-sm text-gray-500">Chargement des permissions...</div>
          ) : filtered.length === 0 && !error ? (
            <div className="p-10 text-center">
              <KeyRound className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">{query ? "Aucune permission ne correspond à la recherche." : "Aucune permission."}</p>
              {!query && (
                <button onClick={openCreate} className="mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700">
                  <Plus className="w-4 h-4" /> Créer une permission
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Permission</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Slug</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Description</th>
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-gray-500 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((p, idx) => {
                    const id = p.permission_id ?? p.id ?? idx;
                    const name = display(p.permission_name || p.name);
                    const slug = display(p.permission_slug || p.slug);
                    const desc = display(p.description);
                    return (
                      <tr key={String(id)} className="hover:bg-gray-50">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                              <KeyRound className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="font-medium text-gray-900 truncate">{name || <span className="text-gray-400">Sans nom</span>}</p>
                              <p className="text-[11px] text-gray-400 font-mono">ID: {String(id)}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3">
                          {slug ? (
                            <button onClick={() => copySlug(slug)} className="inline-flex items-center gap-1.5 group max-w-full" title="Copier le slug">
                              <span className="inline-block font-mono text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded truncate max-w-[260px]">{slug}</span>
                              <Copy className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-500 shrink-0" />
                            </button>
                          ) : null}
                        </td>
                        <td className="px-5 py-3 text-gray-600 max-w-[360px]">
                          {desc ? <span className="line-clamp-2">{desc}</span> : null}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEdit(p)} className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-gray-500 hover:bg-gray-100 hover:text-emerald-700" title="Modifier"><Pencil className="w-4 h-4" /></button>
                            <button onClick={() => remove(p)} className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-gray-500 hover:bg-red-50 hover:text-red-600" title="Supprimer"><Trash2 className="w-4 h-4" /></button>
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
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{editing ? "Modifier la permission" : "Nouvelle permission"}</h3>
                <p className="text-xs text-gray-500 mt-0.5">App ID: {APP_ID}</p>
              </div>
              <button onClick={close} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom *</label>
                <input value={form.permission_name} onChange={(e) => onNameChange(e.target.value)} required
                  className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" placeholder="Ex: Gérer les utilisateurs" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Slug *</label>
                <input value={form.permission_slug} onChange={(e) => setForm((f) => ({ ...f, permission_slug: e.target.value }))} readOnly={!!editing} required
                  className={`w-full h-10 px-3 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 ${editing ? "bg-gray-100 text-gray-500" : ""}`}
                  placeholder="ex: users.manage" />
                <p className="mt-1 text-xs text-gray-500">{editing ? "Le slug ne peut pas être modifié." : "Généré automatiquement depuis le nom (modifiable)."}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500" placeholder="À quoi sert cette permission ?" />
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
