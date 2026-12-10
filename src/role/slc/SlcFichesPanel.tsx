import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  History,
  Inbox,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  FICHE_STATUS_LABELS,
  PRIORITE_LABELS,
  ficheStatusClasses,
  formatDate,
  getDomain,
  prioriteClasses,
  type FicheHistoriqueEntry,
  type FichePriorite,
  type FicheStatut,
  type FicheTechnique,
} from "../gestionnaireprojet/types";
import { Badge, EmptyState, Field, IconButton, Modal, StatCard, inputClass, textareaClass } from "../gestionnaireprojet/ui";
import { loadProjectStore, saveProjectStore, type ProjectStore } from "../../services/store/projectStore";

const makeEntry = (statut: FicheStatut, commentaire: string): FicheHistoriqueEntry => ({
  statut,
  date: new Date().toISOString(),
  auteur: "SLC",
  commentaire,
});

const formatDateTime = (iso: string) => (iso ? new Date(iso).toLocaleString("fr-FR") : "—");

const PRIORITE_ORDER: Record<FichePriorite, number> = { haute: 0, moyenne: 1, basse: 2 };

export default function SlcFichesPanel() {
  const [store, setStore] = useState<ProjectStore>(loadProjectStore);
  const [search, setSearch] = useState("");
  const [statut, setStatut] = useState<"all" | FicheStatut>("all");
  const [priorite, setPriorite] = useState<"all" | FichePriorite>("all");
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [selected, setSelected] = useState<FicheTechnique | null>(null);
  const [rejecting, setRejecting] = useState<FicheTechnique | null>(null);
  const [reason, setReason] = useState("");

  const fiches = store.fiches;
  const infraById = useMemo(() => new Map(store.infrastructures.map((i) => [i.id, i])), [store.infrastructures]);

  const submitted = useMemo(() => fiches.filter((f) => (includeDrafts ? true : f.statut !== "brouillon")), [fiches, includeDrafts]);

  const stats = useMemo(() => {
    const aTraiter = fiches.filter((f) => f.statut === "soumis").length;
    const enInstruction = fiches.filter((f) => f.statut === "en_cours").length;
    const validees = fiches.filter((f) => f.statut === "validee").length;
    const rejetees = fiches.filter((f) => f.statut === "rejetee").length;
    return { aTraiter, enInstruction, validees, rejetees };
  }, [fiches]);

  const priorites = useMemo(() => {
    const pending = fiches.filter((f) => f.statut === "soumis" || f.statut === "en_cours");
    return {
      haute: pending.filter((f) => f.priorite === "haute").length,
      moyenne: pending.filter((f) => f.priorite === "moyenne").length,
      basse: pending.filter((f) => f.priorite === "basse").length,
      pending: pending.length,
    };
  }, [fiches]);

  const highPriorityPending = useMemo(
    () => fiches.filter((f) => f.priorite === "haute" && (f.statut === "soumis" || f.statut === "en_cours")),
    [fiches],
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return submitted
      .filter((fiche) => {
        const matchStatut = statut === "all" || fiche.statut === statut;
        const matchPriorite = priorite === "all" || fiche.priorite === priorite;
        const matchTerm =
          !term ||
          fiche.title.toLowerCase().includes(term) ||
          fiche.reference.toLowerCase().includes(term) ||
          (fiche.technicien || "").toLowerCase().includes(term);
        return matchStatut && matchPriorite && matchTerm;
      })
      .sort((a, b) => {
        if (PRIORITE_ORDER[a.priorite] !== PRIORITE_ORDER[b.priorite]) {
          return PRIORITE_ORDER[a.priorite] - PRIORITE_ORDER[b.priorite];
        }
        return (b.date || "").localeCompare(a.date || "");
      });
  }, [submitted, search, statut, priorite]);

  const updateFiche = (id: string, patch: Partial<FicheTechnique>, entry?: FicheHistoriqueEntry) => {
    setStore((s) => {
      const next: ProjectStore = {
        ...s,
        fiches: s.fiches.map((f) =>
          f.id === id ? { ...f, ...patch, historique: entry ? [entry, ...(f.historique ?? [])] : f.historique } : f,
        ),
      };
      saveProjectStore(next);
      return next;
    });
  };

  const startInstruction = (fiche: FicheTechnique) => {
    updateFiche(fiche.id, { statut: "en_cours" }, makeEntry("en_cours", "Fiche prise en instruction par la SLC"));
    toast.success("Fiche mise en instruction");
  };

  const validate = (fiche: FicheTechnique) => {
    updateFiche(fiche.id, { statut: "validee" }, makeEntry("validee", "Fiche validée par la SLC"));
    toast.success("Fiche validée");
    setSelected(null);
  };

  const confirmReject = () => {
    if (!rejecting) return;
    updateFiche(
      rejecting.id,
      { statut: "rejetee" },
      makeEntry("rejetee", reason.trim() || "Fiche rejetée par la SLC"),
    );
    toast.success("Fiche rejetée");
    setRejecting(null);
    setReason("");
    setSelected(null);
  };

  const cards = [
    { label: "À traiter", value: String(stats.aTraiter), icon: Inbox, tone: "bg-sky-50 text-sky-700" },
    { label: "En instruction", value: String(stats.enInstruction), icon: ClipboardCheck, tone: "bg-amber-50 text-amber-700" },
    { label: "Validées", value: String(stats.validees), icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700" },
    { label: "Rejetées", value: String(stats.rejetees), icon: XCircle, tone: "bg-red-50 text-red-700" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon, tone }) => (
          <StatCard key={label} label={label} value={value} icon={icon} tone={tone} />
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Analyse des priorités</h2>
            <p className="mt-0.5 text-xs text-slate-500">{priorites.pending} fiche(s) en attente de décision</p>
          </div>
        </div>
        <div className="grid gap-4 p-5 sm:grid-cols-3">
          {(["haute", "moyenne", "basse"] as FichePriorite[]).map((p) => (
            <div key={p} className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
              <div className="flex items-center justify-between">
                <Badge className={prioriteClasses[p]}>{PRIORITE_LABELS[p]}</Badge>
                <span className="text-lg font-semibold text-slate-800">{priorites[p]}</span>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">Fiches en attente</p>
            </div>
          ))}
        </div>
        {highPriorityPending.length > 0 ? (
          <div className="mx-5 mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p className="font-medium">Priorité haute à traiter en premier :</p>
            <ul className="mt-1 list-inside list-disc text-xs">
              {highPriorityPending.slice(0, 4).map((f) => (
                <li key={f.id}>
                  {f.reference} · {f.title} ({getDomain(f.domain).label})
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Fiches techniques soumises</h2>
            <p className="mt-0.5 text-xs text-slate-500">Fiches transmises par le gestionnaire de projet pour instruction.</p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={includeDrafts} onChange={(e) => setIncludeDrafts(e.target.checked)} className="h-4 w-4 rounded border-slate-300" />
            Inclure les brouillons
          </label>
        </div>

        <div className="p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher une fiche, référence ou technicien…" className={`${inputClass} pl-9`} />
            </div>
            <select value={statut} onChange={(e) => setStatut(e.target.value as "all" | FicheStatut)} className={`${inputClass} sm:w-48`}>
              <option value="all">Tous les statuts</option>
              {(Object.keys(FICHE_STATUS_LABELS) as FicheStatut[]).map((s) => (
                <option key={s} value={s}>{FICHE_STATUS_LABELS[s]}</option>
              ))}
            </select>
            <select value={priorite} onChange={(e) => setPriorite(e.target.value as "all" | FichePriorite)} className={`${inputClass} sm:w-44`}>
              <option value="all">Toutes priorités</option>
              {(Object.keys(PRIORITE_LABELS) as FichePriorite[]).map((p) => (
                <option key={p} value={p}>{PRIORITE_LABELS[p]}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Référence", "Fiche", "Domaine", "Priorité", "Technicien", "Date", "Statut", "Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 7 ? "text-right" : "text-left"}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <EmptyState icon={FilePlus2} message="Aucune fiche soumise par le gestionnaire de projet." colSpan={8} />
                ) : (
                  filtered.map((fiche) => {
                    const d = getDomain(fiche.domain);
                    const canDecide = fiche.statut === "soumis" || fiche.statut === "en_cours";
                    return (
                      <tr key={fiche.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-slate-500">{fiche.reference}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">{fiche.title}</p>
                          {fiche.type ? <p className="mt-0.5 text-xs text-slate-500">{fiche.type}</p> : null}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 text-slate-600">
                            <span className={`h-1.5 w-1.5 rounded-full ${d.dot}`} />
                            {d.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={prioriteClasses[fiche.priorite]}>{PRIORITE_LABELS[fiche.priorite]}</Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{fiche.technicien || <span className="text-slate-400">{d.technicien}</span>}</td>
                        <td className="px-4 py-3 text-slate-600">{formatDate(fiche.date)}</td>
                        <td className="px-4 py-3">
                          <Badge className={ficheStatusClasses[fiche.statut]}>{FICHE_STATUS_LABELS[fiche.statut]}</Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex justify-end gap-1.5">
                            <IconButton onClick={() => setSelected(fiche)} title="Consulter l'historique" icon={History} />
                            <IconButton onClick={() => startInstruction(fiche)} title="Mettre en instruction" icon={ClipboardCheck} tone="slate" disabled={fiche.statut !== "soumis"} />
                            <IconButton onClick={() => validate(fiche)} title="Valider la fiche" icon={CheckCircle2} tone="emerald" disabled={!canDecide} />
                            <IconButton onClick={() => { setRejecting(fiche); setReason(""); }} title="Rejeter la fiche" icon={XCircle} tone="red" disabled={!canDecide} />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selected && (
        <Modal
          title="Fiche technique"
          subtitle={`${selected.reference} · ${FICHE_STATUS_LABELS[selected.statut]}`}
          onClose={() => setSelected(null)}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5">
            <div>
              <h4 className="text-lg font-semibold text-slate-900">{selected.title}</h4>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge className={ficheStatusClasses[selected.statut]}>{FICHE_STATUS_LABELS[selected.statut]}</Badge>
                <Badge className={prioriteClasses[selected.priorite]}>{PRIORITE_LABELS[selected.priorite]}</Badge>
                <span className="text-xs text-slate-500">{getDomain(selected.domain).label}</span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["Type", selected.type || "—"],
                ["Technicien", selected.technicien || getDomain(selected.domain).technicien],
                ["Localisation", selected.location || "—"],
                ["Date", formatDate(selected.date)],
                ["Infrastructure", selected.infrastructureId ? infraById.get(selected.infrastructureId)?.name ?? "—" : "—"],
                ["Domaine", getDomain(selected.domain).label],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-slate-50 px-3 py-2">
                  <p className="text-[11px] uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-0.5 text-sm font-medium text-slate-800">{value}</p>
                </div>
              ))}
            </div>

            {selected.description ? (
              <div>
                <p className="text-xs font-medium text-slate-600">Description</p>
                <p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{selected.description}</p>
              </div>
            ) : null}

            <div>
              <p className="text-xs font-medium text-slate-600">Historique et état</p>
              <ol className="mt-2 space-y-3">
                {(selected.historique ?? []).length === 0 ? (
                  <li className="text-sm text-slate-500">Aucun historique disponible.</li>
                ) : (
                  [...selected.historique].reverse().map((entry, idx) => (
                    <li key={`${entry.date}-${idx}`} className="relative border-l-2 border-slate-200 pl-4">
                      <span className="absolute -left-[5px] top-1.5 h-2 w-2 rounded-full bg-emerald-500" />
                      <p className="text-sm font-medium text-slate-800">{FICHE_STATUS_LABELS[entry.statut]}</p>
                      <p className="text-[11px] text-slate-500">{formatDateTime(entry.date)} · {entry.auteur}</p>
                      {entry.commentaire ? <p className="mt-0.5 text-xs text-slate-600">{entry.commentaire}</p> : null}
                    </li>
                  ))
                )}
              </ol>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
              {(selected.statut === "soumis" || selected.statut === "en_cours") ? (
                <>
                  <button type="button" onClick={() => { setRejecting(selected); setReason(""); }} className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
                    <XCircle className="h-4 w-4" />
                    Rejeter
                  </button>
                  <button type="button" onClick={() => validate(selected)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Valider
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setSelected(null)} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
                  Fermer
                </button>
              )}
            </div>
          </div>
        </Modal>
      )}

      {rejecting && (
        <Modal
          title="Rejeter la fiche"
          subtitle={`${rejecting.reference} · ${rejecting.title}`}
          onClose={() => { setRejecting(null); setReason(""); }}
          maxWidth="max-w-lg"
        >
          <div className="space-y-4">
            <Field label="Motif du rejet" htmlFor="reject-reason" hint="Le motif sera ajouté à l'historique de la fiche.">
              <textarea
                id="reject-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                placeholder="Précisez le motif du rejet…"
                className={textareaClass}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => { setRejecting(null); setReason(""); }} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
                Annuler
              </button>
              <button type="button" onClick={confirmReject} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">
                Confirmer le rejet
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
