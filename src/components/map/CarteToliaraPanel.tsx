import { useContext, useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, Eye, Lock, MapPinned, Maximize2, Minimize2, Plus } from "lucide-react";
import { toast } from "react-toastify";
import { AuthContext } from "../../context/AuthContext";
import {
  isAdmin,
  isGestionnaireProjet,
  isSuperAdmin,
} from "../../utils/roleUtils";
import ToliaraMap, { DOMAIN_COLORS, ETAT_COLORS } from "./ToliaraMap";
import {
  DOMAINS,
  EMPTY_INFRA,
  ETAT_LABELS,
  INFRA_TYPES,
  createId,
  etatClasses,
  getDomain,
  type DomainId,
  type InfraEtat,
  type Infrastructure,
  type InfrastructureDraft,
} from "../../role/gestionnaireprojet/types";
import { Badge, Field, Modal, ModalFooter, inputClass, textareaClass } from "../../role/gestionnaireprojet/ui";
import { loadProjectStore, saveProjectStore, type ProjectStore } from "../../services/store/projectStore";

type Props = {
  infrastructures?: Infrastructure[];
  onAdd?: (draft: InfrastructureDraft) => void;
};

function AddInfraModal({
  initial,
  onClose,
  onSubmit,
}: {
  initial: InfrastructureDraft;
  onClose: () => void;
  onSubmit: (values: InfrastructureDraft) => void;
}) {
  const [form, setForm] = useState<InfrastructureDraft>(initial);
  const [errors, setErrors] = useState<{ code?: string; name?: string }>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: { code?: string; name?: string } = {};
    if (!form.code.trim()) next.code = "Le code est requis.";
    if (!form.name.trim()) next.name = "Le nom est requis.";
    else if (form.name.trim().length < 3) next.name = "Au moins 3 caractères.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onSubmit({
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      location: form.location.trim(),
      description: form.description.trim(),
    });
  };

  return (
    <Modal
      title="Nouvelle infrastructure sur la carte"
      subtitle="L'emplacement est défini par le point sélectionné sur la carte."
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Code" htmlFor="map-infra-code" error={errors.code}>
            <input id="map-infra-code" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className={inputClass} />
          </Field>
          <Field label="Nom de l'infrastructure" htmlFor="map-infra-name" error={errors.name}>
            <input id="map-infra-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Ex. Marché de Toliara 1" className={inputClass} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Domaine / Spécialité" htmlFor="map-infra-domain">
            <select id="map-infra-domain" value={form.domain} onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value as DomainId }))} className={inputClass}>
              {DOMAINS.map((d) => (
                <option key={d.id} value={d.id}>{d.label}</option>
              ))}
            </select>
          </Field>
          <Field label="Type" htmlFor="map-infra-type">
            <select id="map-infra-type" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))} className={inputClass}>
              {INFRA_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Localisation" htmlFor="map-infra-location">
            <input id="map-infra-location" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} placeholder="Ex. Quartier Sanfily" className={inputClass} />
          </Field>
          <Field label="État actuel" htmlFor="map-infra-etat">
            <select id="map-infra-etat" value={form.etat} onChange={(e) => setForm((f) => ({ ...f, etat: e.target.value as InfraEtat }))} className={inputClass}>
              {(Object.keys(ETAT_LABELS) as InfraEtat[]).map((etat) => (
                <option key={etat} value={etat}>{ETAT_LABELS[etat]}</option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Latitude" htmlFor="map-infra-lat">
            <input id="map-infra-lat" value={form.lat?.toFixed(6) ?? ""} readOnly className={`${inputClass} bg-slate-100`} />
          </Field>
          <Field label="Longitude" htmlFor="map-infra-lng">
            <input id="map-infra-lng" value={form.lng?.toFixed(6) ?? ""} readOnly className={`${inputClass} bg-slate-100`} />
          </Field>
        </div>

        <Field label="Description" htmlFor="map-infra-desc">
          <textarea id="map-infra-desc" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={2} placeholder="Observations…" className={textareaClass} />
        </Field>

        <ModalFooter onClose={onClose} submitLabel="Soumettre l'infrastructure" />
      </form>
    </Modal>
  );
}

export default function CarteToliaraPanel({ infrastructures, onAdd }: Props) {
  const auth = useContext(AuthContext) as any;
  const user = auth?.user;
  const canManage = isGestionnaireProjet(user) || isAdmin(user) || isSuperAdmin(user);

  const [store, setStore] = useState<ProjectStore>(loadProjectStore);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pending, setPending] = useState<InfrastructureDraft | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    if (isFullscreen) {
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [isFullscreen]);

  const controlled = typeof onAdd === "function";
  const items = controlled ? infrastructures ?? [] : store.infrastructures;

  const located = useMemo(
    () => items.filter((i) => typeof i.lat === "number" && typeof i.lng === "number"),
    [items],
  );

  const nextCode = `INF-${new Date().getFullYear()}-${String(items.length + 1).padStart(3, "0")}`;

  const handleMapClick = (lat: number, lng: number) => {
    if (!canManage) return;
    setPending({ ...EMPTY_INFRA, code: nextCode, lat, lng });
  };

  const save = (draft: InfrastructureDraft) => {
    if (controlled && onAdd) {
      onAdd(draft);
    } else {
      setStore((s) => {
        const next: ProjectStore = { ...s, infrastructures: [{ id: createId("infra"), ...draft }, ...s.infrastructures] };
        saveProjectStore(next);
        return next;
      });
    }
    toast.success("Infrastructure soumise sur la carte");
    setPending(null);
  };

  return (
    <div className="space-y-5">
      <div className={`flex flex-col gap-2 rounded-2xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
        canManage ? "border-emerald-200 bg-emerald-50" : "border-sky-200 bg-sky-50"
      }`}>
        <div className="flex items-start gap-3">
          <span className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl ${canManage ? "bg-emerald-100 text-emerald-700" : "bg-sky-100 text-sky-700"}`}>
            {canManage ? <MapPinned className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
          </span>
          <div>
            <p className={`text-sm font-semibold ${canManage ? "text-emerald-900" : "text-sky-900"}`}>
              Carte de Toliara 1 — {canManage ? "Mode gestion" : "Mode consultation"}
            </p>
            <p className={`mt-0.5 text-xs ${canManage ? "text-emerald-700" : "text-sky-700"}`}>
              {canManage
                ? "Cliquez sur la carte pour soumettre l'emplacement d'une infrastructure."
                : "Vous visualisez l'emplacement des infrastructures, sans possibilité de les soumettre ou de les modifier."}
            </p>
          </div>
        </div>
        <span className={`inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-xs font-medium ${
          canManage ? "bg-emerald-600 text-white" : "bg-sky-600 text-white"
        }`}>
          {canManage ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {canManage ? "Écriture" : "Lecture seule"}
        </span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[2.2fr_1fr]">
        <div className={isFullscreen ? "fixed inset-0 z-40 flex flex-col bg-white p-4" : "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"}>
          <div className="mb-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ETAT_COLORS.bon }} />Bon état</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ETAT_COLORS.moyen }} />État moyen</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ETAT_COLORS.degrade }} />Dégradé</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ETAT_COLORS.hors_service }} />Hors service</span>
            <span className="ml-auto inline-flex items-center gap-3">
              {canManage ? <span className="inline-flex items-center gap-1 text-emerald-700"><Plus className="h-3.5 w-3.5" />Cliquez pour ajouter</span> : null}
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 font-medium text-slate-600 transition-colors hover:bg-slate-50"
                title={isFullscreen ? "Quitter le plein écran" : "Plein écran"}
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {isFullscreen ? "Réduire" : "Plein écran"}
              </button>
            </span>
          </div>
          <ToliaraMap
            items={items}
            canManage={canManage}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id)}
            onMapClick={handleMapClick}
            height={isFullscreen ? "calc(100vh - 88px)" : "680px"}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Infrastructures localisées</h2>
              <p className="mt-0.5 text-xs text-slate-500">{located.length} sur la carte · {items.length} au total</p>
            </div>
          </div>
          <ul className="max-h-[680px] divide-y divide-slate-100 overflow-y-auto">
            {items.length === 0 ? (
              <li className="flex flex-col items-center gap-2 px-5 py-12 text-center text-sm text-slate-500">
                <Building2 className="h-6 w-6 text-slate-300" />
                Aucune infrastructure enregistrée.
              </li>
            ) : (
              items.map((infra) => {
                const hasCoords = typeof infra.lat === "number" && typeof infra.lng === "number";
                const d = getDomain(infra.domain);
                return (
                  <li key={infra.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(infra.id)}
                      className={`flex w-full items-start gap-3 px-5 py-3 text-left transition-colors hover:bg-slate-50 ${
                        selectedId === infra.id ? "bg-emerald-50/60" : ""
                      }`}
                    >
                      <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: DOMAIN_COLORS[infra.domain] }} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-slate-800">{infra.name}</span>
                          {!hasCoords ? <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">hors carte</span> : null}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-slate-500">{infra.code} · {d.label}</span>
                        <span className="mt-1 flex items-center gap-2">
                          <Badge className={etatClasses[infra.etat]}>{ETAT_LABELS[infra.etat]}</Badge>
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      </div>

      {pending && (
        <AddInfraModal
          initial={pending}
          onClose={() => setPending(null)}
          onSubmit={save}
        />
      )}
    </div>
  );
}
