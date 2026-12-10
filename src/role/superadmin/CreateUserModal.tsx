import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Save, UserPlus, X } from "lucide-react";
import { toast } from "react-toastify";
import { authService } from "../../services/api/authService";
import { citoyenService } from "../../services/api/citoyenService";
import { roleService } from "../../services/api/roleService";

const APP_ID = Number(import.meta.env.VITE_APP_ID) || 65;

type Props = {
  roles: any[];
  onClose: () => void;
  onCreated: () => void | Promise<void>;
};

const initialForm = {
  user_pseudo: "",
  user_email: "",
  user_password: "",
  user_phone: "",
  municipality_id: "",
  fokotany_formatted_id: "",
  citizen_name: "",
  citizen_lastname: "",
  citizen_national_card_number: "",
  citizen_adress: "",
  citizen_national_card_location: "",
  citizen_national_card_date: "",
};

function uniqueOptions(options: any[]) {
  const seen = new Set<string>();
  const result: any[] = [];
  for (const opt of options || []) {
    const value = String(opt?.value ?? "");
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(opt);
  }
  return result;
}

function extractUserId(res: any): number | null {
  const candidates = [
    res?.user_id,
    res?.id,
    res?.data?.user_id,
    res?.data?.id,
    res?.data?.user?.user_id,
    res?.user?.user_id,
  ];
  const found = candidates.find((v) => v !== undefined && v !== null && v !== "");
  return found ? Number(found) : null;
}

export default function CreateUserModal({ roles, onClose, onCreated }: Props) {
  const [form, setForm] = useState(initialForm);
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>([]);
  const [communes, setCommunes] = useState<any[]>([]);
  const [fokotanys, setFokotanys] = useState<any[]>([]);
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [loadingFokotanys, setLoadingFokotanys] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoadingCommunes(true);
        const res = await citoyenService.getCommunesOptions();
        if (mounted) setCommunes(uniqueOptions(Array.isArray(res) ? res : []));
      } catch (e) {
        console.error("Erreur chargement communes:", e);
      } finally {
        if (mounted) setLoadingCommunes(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!form.municipality_id) {
      setFokotanys([]);
      return;
    }
    (async () => {
      try {
        setLoadingFokotanys(true);
        const res = await citoyenService.getFokotanyOptions(form.municipality_id);
        if (mounted) setFokotanys(uniqueOptions(Array.isArray(res) ? res : []));
      } catch (e) {
        console.error("Erreur chargement fokotanys:", e);
        if (mounted) setFokotanys([]);
      } finally {
        if (mounted) setLoadingFokotanys(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [form.municipality_id]);

  const update = (key: keyof typeof initialForm, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "municipality_id") next.fokotany_formatted_id = "";
      return next;
    });
  };

  const toggleRole = (id: number) => {
    setSelectedRoleIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const roleOptions = useMemo(
    () => roles.map((r: any) => ({ id: Number(r.role_id ?? r.id), name: r.role_name || r.name || `Rôle #${r.role_id ?? r.id}`, slug: r.role_slug })),
    [roles]
  );

  const validate = () => {
    if (!form.user_pseudo.trim()) return "Le pseudo est requis.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.user_email.trim())) return "Email invalide.";
    if (form.user_password.length < 6) return "Le mot de passe doit contenir au moins 6 caractères.";
    if (!form.citizen_name.trim() || !form.citizen_lastname.trim()) return "Nom et prénom requis.";
    const cin = form.citizen_national_card_number.replace(/\D/g, "");
    if (cin.length !== 12) return "Le numéro CIN doit contenir 12 chiffres.";
    if (!form.municipality_id) return "Sélectionnez une commune.";
    if (!form.fokotany_formatted_id) return "Sélectionnez un fokotany.";
    return "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }

    setSaving(true);
    try {
      const res = await authService.createUserByAdmin({
        ...form,
        user_pseudo: form.user_pseudo.trim(),
        user_email: form.user_email.trim(),
        user_phone: form.user_phone.trim(),
        citizen_name: form.citizen_name.trim(),
        citizen_lastname: form.citizen_lastname.trim(),
        citizen_national_card_number: form.citizen_national_card_number.replace(/\D/g, ""),
        citizen_adress: form.citizen_adress.trim(),
        citizen_national_card_location: form.citizen_national_card_location.trim(),
      });

      const userId = extractUserId(res);

      if (selectedRoleIds.length > 0) {
        if (userId) {
          try {
            await roleService.assignUserRoles(userId, selectedRoleIds, APP_ID);
          } catch (roleErr: any) {
            console.error(roleErr);
            toast.warning("Utilisateur créé, mais l'assignation des rôles a échoué.");
          }
        } else {
          toast.warning("Utilisateur créé, mais l'identifiant est introuvable pour assigner les rôles.");
        }
      }

      toast.success("Utilisateur créé avec succès.");
      await onCreated();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.message || err?.message || "Erreur lors de la création de l'utilisateur.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500";
  const labelClass = "block text-sm font-medium text-gray-700 mb-1";

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div
        className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Nouvel utilisateur</h3>
              <p className="text-xs text-gray-500 mt-0.5">Créer un compte et attribuer des rôles</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={submit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <section>
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Compte</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Pseudo *</label>
                <input value={form.user_pseudo} onChange={(e) => update("user_pseudo", e.target.value)} className={inputClass} placeholder="ex: jdupont" />
              </div>
              <div>
                <label className={labelClass}>Email *</label>
                <input type="email" value={form.user_email} onChange={(e) => update("user_email", e.target.value)} className={inputClass} placeholder="ex: jean@mail.com" />
              </div>
              <div>
                <label className={labelClass}>Mot de passe *</label>
                <input type="password" value={form.user_password} onChange={(e) => update("user_password", e.target.value)} className={inputClass} placeholder="6 caractères minimum" />
              </div>
              <div>
                <label className={labelClass}>Téléphone</label>
                <input value={form.user_phone} onChange={(e) => update("user_phone", e.target.value)} className={inputClass} placeholder="ex: 034 00 000 00" />
              </div>
            </div>
          </section>

          <section>
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Identité</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Prénom *</label>
                <input value={form.citizen_name} onChange={(e) => update("citizen_name", e.target.value)} className={inputClass} placeholder="Prénom" />
              </div>
              <div>
                <label className={labelClass}>Nom *</label>
                <input value={form.citizen_lastname} onChange={(e) => update("citizen_lastname", e.target.value)} className={inputClass} placeholder="Nom" />
              </div>
              <div>
                <label className={labelClass}>Numéro CIN *</label>
                <input value={form.citizen_national_card_number} onChange={(e) => update("citizen_national_card_number", e.target.value)} className={inputClass} placeholder="12 chiffres" inputMode="numeric" />
              </div>
              <div>
                <label className={labelClass}>Adresse</label>
                <input value={form.citizen_adress} onChange={(e) => update("citizen_adress", e.target.value)} className={inputClass} placeholder="Adresse" />
              </div>
              <div>
                <label className={labelClass}>Lieu de délivrance CIN</label>
                <input value={form.citizen_national_card_location} onChange={(e) => update("citizen_national_card_location", e.target.value)} className={inputClass} placeholder="Lieu" />
              </div>
              <div>
                <label className={labelClass}>Date de délivrance CIN</label>
                <input type="date" value={form.citizen_national_card_date} onChange={(e) => update("citizen_national_card_date", e.target.value)} className={inputClass} />
              </div>
            </div>
          </section>

          <section>
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Localisation</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Commune *</label>
                <select
                  value={form.municipality_id}
                  onChange={(e) => update("municipality_id", e.target.value)}
                  disabled={loadingCommunes}
                  className={`${inputClass} bg-white`}
                >
                  <option value="">{loadingCommunes ? "Chargement..." : "Sélectionner une commune"}</option>
                  {communes.map((c) => (
                    <option key={String(c.value)} value={String(c.value)}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Fokontany *</label>
                <select
                  value={form.fokotany_formatted_id}
                  onChange={(e) => update("fokotany_formatted_id", e.target.value)}
                  disabled={!form.municipality_id || loadingFokotanys}
                  className={`${inputClass} bg-white`}
                >
                  <option value="">
                    {loadingFokotanys
                      ? "Chargement..."
                      : !form.municipality_id
                        ? "Sélectionner d'abord une commune"
                        : "Sélectionner un fokotany"}
                  </option>
                  {fokotanys.map((f) => (
                    <option key={String(f.value)} value={String(f.value)}>{f.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-gray-900">Rôles</h4>
              <span className="text-[11px] text-gray-500">{selectedRoleIds.length} sélectionné(s)</span>
            </div>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 divide-y divide-gray-100">
              {roleOptions.length === 0 ? (
                <p className="px-3 py-4 text-sm text-gray-400">Aucun rôle disponible.</p>
              ) : (
                roleOptions.map((r) => {
                  const checked = selectedRoleIds.includes(r.id);
                  return (
                    <label
                      key={r.id}
                      className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${checked ? "bg-emerald-50/70" : "hover:bg-gray-50"}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRole(r.id)}
                        className="h-4 w-4 rounded border-gray-300 accent-emerald-600 focus:ring-emerald-500/40"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-gray-900 truncate">{r.name}</span>
                        {r.slug ? <span className="block text-[11px] text-gray-500 font-mono truncate">{r.slug}</span> : null}
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </section>
        </form>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50">
            Annuler
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? "Création..." : "Créer l'utilisateur"}
          </button>
        </div>
      </div>
    </div>
  );
}
