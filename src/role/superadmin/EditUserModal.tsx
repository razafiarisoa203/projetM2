import React, { useState } from "react";
import { Loader2, Save, UserCog, X } from "lucide-react";
import { toast } from "react-toastify";
import { authService } from "../../services/api/authService";

type Props = {
  user: any;
  onClose: () => void;
  onUpdated: () => void | Promise<void>;
};

function pickUserId(u: any) {
  return u?.user_id || u?.id || null;
}

function pickCitizenId(u: any) {
  return u?.id_citizen || u?.citizen_id || u?.citizen?.id_citizen || u?.citizen?.citizen_id || null;
}

function toDateInput(value: any) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toISOString().slice(0, 10);
}

const str = (value: any) => (value === null || value === undefined ? "" : String(value));

function initialForm(u: any) {
  return {
    user_pseudo: str(u?.user_pseudo || u?.username),
    user_email: str(u?.user_email || u?.citizen_email || u?.email),
    user_phone: str(u?.user_phone || u?.citizen_phone || u?.phone),
    user_password: "",
    citizen_name: str(u?.citizen_name || u?.first_name),
    citizen_lastname: str(u?.citizen_lastname || u?.last_name),
    citizen_national_card_number: str(u?.citizen_national_card_number || u?.cin),
    citizen_adress: str(u?.citizen_adress || u?.adresse || u?.address),
    citizen_national_card_location: str(u?.citizen_national_card_location),
    citizen_national_card_date: toDateInput(u?.citizen_national_card_date || u?.national_card_date),
  };
}

export default function EditUserModal({ user, onClose, onUpdated }: Props) {
  const [form, setForm] = useState(() => initialForm(user));
  const [saving, setSaving] = useState(false);

  const userId = pickUserId(user);
  const citizenId = pickCitizenId(user);

  const update = (key: keyof ReturnType<typeof initialForm>, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const validate = () => {
    if (!form.user_pseudo.trim()) return "Le pseudo est requis.";
    if (form.user_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.user_email.trim())) return "Email invalide.";
    if (form.user_password && form.user_password.length < 6) return "Le mot de passe doit contenir au moins 6 caractères.";
    if (citizenId) {
      const cin = String(form.citizen_national_card_number || "").replace(/\D/g, "");
      if (cin && cin.length !== 12) return "Le numéro CIN doit contenir 12 chiffres.";
    }
    return "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }
    if (!userId) {
      toast.error("ID utilisateur introuvable.");
      return;
    }

    setSaving(true);
    try {
      if (citizenId) {
        // Un seul appel : utilisateur + citoyen (mise à jour partielle).
        const fd = new FormData();
        const append = (key: string, value: string) => {
          if (value === undefined || value === null || value.trim() === "") return;
          fd.append(key, value.trim());
        };
        append("user_pseudo", form.user_pseudo);
        append("user_email", form.user_email);
        append("user_phone", form.user_phone);
        if (form.user_password) fd.append("user_password", form.user_password);
        append("citizen_name", form.citizen_name);
        append("citizen_lastname", form.citizen_lastname);
        append("citizen_national_card_number", String(form.citizen_national_card_number || "").replace(/\D/g, ""));
        append("citizen_adress", form.citizen_adress);
        append("citizen_national_card_location", form.citizen_national_card_location);
        append("citizen_national_card_date", form.citizen_national_card_date);

        if (Array.from(fd.entries()).length === 0) {
          toast.info("Aucune modification à enregistrer.");
          setSaving(false);
          return;
        }

        await authService.updateUserWithCitizen(userId, fd);
      } else {
        // Utilisateur sans citoyen : mise à jour du compte uniquement.
        const userPayload: any = {
          user_pseudo: form.user_pseudo.trim(),
          user_email: form.user_email.trim(),
          user_phone: form.user_phone.trim(),
        };
        if (form.user_password) userPayload.user_password = form.user_password;

        await authService.updateUserById(userId, userPayload);
      }

      toast.success("Utilisateur mis à jour avec succès.");
      await onUpdated();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.message || err?.message || "Erreur lors de la mise à jour de l'utilisateur.");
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
              <UserCog className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Modifier l'utilisateur</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {[form.citizen_name, form.citizen_lastname].filter(Boolean).join(" ") || form.user_pseudo || "Utilisateur"}
              </p>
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
                <input value={form.user_pseudo} onChange={(e) => update("user_pseudo", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input type="email" value={form.user_email} onChange={(e) => update("user_email", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Téléphone</label>
                <input value={form.user_phone} onChange={(e) => update("user_phone", e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Nouveau mot de passe</label>
                <input
                  type="password"
                  value={form.user_password}
                  onChange={(e) => update("user_password", e.target.value)}
                  className={inputClass}
                  placeholder="Laisser vide pour ne pas changer"
                />
              </div>
            </div>
          </section>

          {citizenId ? (
            <section>
              <h4 className="text-sm font-semibold text-gray-900 mb-3">Identité</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Prénom</label>
                  <input value={form.citizen_name} onChange={(e) => update("citizen_name", e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Nom</label>
                  <input value={form.citizen_lastname} onChange={(e) => update("citizen_lastname", e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Numéro CIN</label>
                  <input value={form.citizen_national_card_number} onChange={(e) => update("citizen_national_card_number", e.target.value)} className={inputClass} inputMode="numeric" />
                </div>
                <div>
                  <label className={labelClass}>Adresse</label>
                  <input value={form.citizen_adress} onChange={(e) => update("citizen_adress", e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Lieu de délivrance CIN</label>
                  <input value={form.citizen_national_card_location} onChange={(e) => update("citizen_national_card_location", e.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className={labelClass}>Date de délivrance CIN</label>
                  <input type="date" value={form.citizen_national_card_date} onChange={(e) => update("citizen_national_card_date", e.target.value)} className={inputClass} />
                </div>
              </div>
            </section>
          ) : null}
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
            {saving ? "Enregistrement..." : "Enregistrer"}
          </button>
        </div>
      </div>
    </div>
  );
}
