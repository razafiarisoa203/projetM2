import { useRef, useState } from "react";
import { Download, Eye, FileUp, Layers3, Trash2, Upload, X } from "lucide-react";
import { toast } from "react-toastify";
import AdminLayout from "./AdminLayout";

type LayerFile = {
  id: string;
  name: string;
  format: string;
  size: number;
  importedAt: string;
  file: File;
};

type AttributeValue = string | number | boolean | null;
type AttributeRow = Record<string, AttributeValue>;

type LayerPreview =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "table"; columns: string[]; rows: AttributeRow[]; note?: string }
  | { status: "message"; message: string };

const ACCEPTED_EXTENSIONS = [".geojson", ".json", ".kml", ".kmz", ".gpx", ".zip", ".shp", ".csv"];
const MAX_SIZE = 20 * 1024 * 1024;
const PREVIEW_ROW_LIMIT = 50;

const createId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `layer-${Date.now()}-${Math.random().toString(16).slice(2)}`;

const extensionOf = (name: string) => {
  const i = name.lastIndexOf(".");
  return i >= 0 ? name.slice(i).toLowerCase() : "";
};

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const normalizeValue = (value: unknown): AttributeValue => {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.map((v) => (v === null || v === undefined ? "" : String(v))).join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "[objet]";
    }
  }
  return String(value);
};

const parseCsvLine = (line: string, delimiter: string): string[] => {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result.map((v) => v.trim());
};

const parseCsv = (text: string): { columns: string[]; rows: AttributeRow[]; note?: string } => {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { columns: [], rows: [], note: "Fichier CSV vide." };

  const header = lines[0];
  const commaCount = (header.match(/,/g) || []).length;
  const semiCount = (header.match(/;/g) || []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";
  const columns = parseCsvLine(header, delimiter).map((c, i) => c || `colonne_${i + 1}`);

  const dataLines = lines.slice(1);
  const rows = dataLines.slice(0, PREVIEW_ROW_LIMIT).map((line) => {
    const values = parseCsvLine(line, delimiter);
    const row: AttributeRow = {};
    columns.forEach((col, idx) => {
      row[col] = values[idx] ?? null;
    });
    return row;
  });

  const note =
    dataLines.length > PREVIEW_ROW_LIMIT
      ? `Affichage des ${PREVIEW_ROW_LIMIT} premières lignes sur ${dataLines.length}.`
      : undefined;
  return { columns, rows, note };
};

const parseGeoJson = (text: string): { columns: string[]; rows: AttributeRow[]; note?: string } => {
  const data = JSON.parse(text);
  const features: any[] = Array.isArray(data?.features)
    ? data.features
    : data?.type === "Feature"
      ? [data]
      : [];

  if (features.length === 0) {
    if (data && typeof data === "object" && !Array.isArray(data)) {
      const columns = Object.keys(data);
      const row: AttributeRow = {};
      columns.forEach((k) => {
        row[k] = normalizeValue((data as any)[k]);
      });
      return { columns, rows: columns.length ? [row] : [], note: "Aucune entité GeoJSON détectée ; affichage de l'objet racine." };
    }
    return { columns: [], rows: [], note: "Aucune entité trouvée dans le fichier." };
  }

  const propertyObjects = features.map((f) =>
    f?.properties && typeof f.properties === "object" && !Array.isArray(f.properties) ? f.properties : {},
  );
  const columnSet = new Set<string>();
  propertyObjects.forEach((props) => Object.keys(props).forEach((k) => columnSet.add(k)));
  const columns = Array.from(columnSet);

  const rows = propertyObjects.slice(0, PREVIEW_ROW_LIMIT).map((props) => {
    const row: AttributeRow = {};
    columns.forEach((col) => {
      row[col] = normalizeValue((props as any)[col]);
    });
    return row;
  });

  const noteParts: string[] = [`${features.length} entité(s).`];
  if (features.length > PREVIEW_ROW_LIMIT) noteParts.push(`Affichage des ${PREVIEW_ROW_LIMIT} premières.`);
  if (columns.length === 0) noteParts.push("Aucun attribut (properties) détecté.");
  return { columns, rows, note: noteParts.join(" ") };
};

const buildPreview = async (layer: LayerFile): Promise<LayerPreview> => {
  const ext = extensionOf(layer.name);
  if (ext === ".geojson" || ext === ".json") {
    const text = await layer.file.text();
    const { columns, rows, note } = parseGeoJson(text);
    return { status: "table", columns, rows, note };
  }
  if (ext === ".csv") {
    const text = await layer.file.text();
    const { columns, rows, note } = parseCsv(text);
    return { status: "table", columns, rows, note };
  }
  return {
    status: "message",
    message:
      "Aperçu des attributs non disponible pour ce format. Exportez le fichier ou connectez l'API de traitement pour visualiser ses attributs.",
  };
};

const displayValue = (value: AttributeValue) => {
  if (value === null) return <span className="text-slate-400">—</span>;
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  return String(value);
};

export default function BdluCouches() {
  const [layers, setLayers] = useState<LayerFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<LayerFile | null>(null);
  const [preview, setPreview] = useState<LayerPreview | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = (files: FileList | File[]) => {
    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    const existingNames = new Set(layers.map((l) => l.name));
    const errors: string[] = [];
    const valid: LayerFile[] = [];

    for (const file of incoming) {
      const extension = extensionOf(file.name);
      if (!ACCEPTED_EXTENSIONS.includes(extension)) {
        errors.push(`${file.name} : format non supporté`);
        continue;
      }
      if (file.size > MAX_SIZE) {
        errors.push(`${file.name} : dépasse 20 Mo`);
        continue;
      }
      if (existingNames.has(file.name)) {
        errors.push(`${file.name} : déjà importé`);
        continue;
      }
      existingNames.add(file.name);
      valid.push({
        id: createId(),
        name: file.name,
        format: extension.replace(".", "").toUpperCase(),
        size: file.size,
        importedAt: new Date().toISOString(),
        file,
      });
    }

    if (valid.length > 0) {
      setLayers((prev) => [...valid, ...prev]);
      toast.success(`${valid.length} couche(s) importée(s) (local)`);
    }
    if (errors.length > 0) {
      toast.error(errors.join(" • "));
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(e.target.files);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  };

  const exportLayer = (layer: LayerFile) => {
    downloadBlob(layer.file, layer.name);
    toast.success(`${layer.name} exporté`);
  };

  const exportList = () => {
    if (layers.length === 0) {
      toast.info("Aucune couche à exporter.");
      return;
    }
    const header = "Nom;Format;Taille (octets);Importée le";
    const rows = layers.map((l) => [l.name, l.format, String(l.size), formatDate(l.importedAt)].join(";"));
    const csv = "\uFEFF" + [header, ...rows].join("\r\n");
    const stamp = new Date().toISOString().slice(0, 10);
    downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8;" }), `couches-bdlu-${stamp}.csv`);
    toast.success("Liste des couches exportée");
  };

  const remove = (id: string) => {
    setLayers((prev) => prev.filter((l) => l.id !== id));
    setSelected((prev) => (prev?.id === id ? null : prev));
    if (selected?.id === id) setPreview(null);
    toast.success("Couche retirée (local)");
  };

  const openPreview = async (layer: LayerFile) => {
    setSelected(layer);
    setPreview({ status: "loading" });
    try {
      const next = await buildPreview(layer);
      setPreview(next);
    } catch (e) {
      console.error(e);
      setPreview({ status: "error", message: "Impossible de lire les attributs de ce fichier." });
    }
  };

  const closePreview = () => {
    setSelected(null);
    setPreview(null);
  };

  return (
    <AdminLayout title="Gestion des couches">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Couches cartographiques</h2>
            <p className="mt-0.5 text-xs text-slate-500">{layers.length} couche(s) importée(s)</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
            >
              <Upload className="h-4 w-4" />
              Importer
            </button>
            <button
              type="button"
              onClick={exportList}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Exporter la liste
            </button>
          </div>
        </div>

        <div className="p-5">
          <p role="status" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Mode local : les couches importées restent dans cette session et ne sont pas encore enregistrées côté
            serveur (API en attente).
          </p>

          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPTED_EXTENSIONS.join(",")}
            onChange={handleInputChange}
            className="hidden"
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className={`mb-5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
              dragging
                ? "border-emerald-400 bg-emerald-50/60"
                : "border-slate-200 bg-slate-50/60 hover:border-emerald-300 hover:bg-emerald-50/40"
            }`}
          >
            <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-white text-emerald-600 ring-1 ring-slate-200">
              <FileUp className="h-6 w-6" />
            </span>
            <p className="text-sm font-medium text-slate-700">Glissez-déposez vos fichiers ici</p>
            <p className="mt-1 text-xs text-slate-500">ou cliquez pour sélectionner un fichier</p>
            <p className="mt-2 text-[11px] text-slate-400">
              Formats acceptés : {ACCEPTED_EXTENSIONS.join(", ")} — 20 Mo max par fichier
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {["Couche", "Format", "Taille", "Importée le", "Actions"].map((h, i) => (
                    <th
                      key={h}
                      className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide ${i === 4 ? "text-right" : "text-left"}`}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {layers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center gap-2">
                        <Layers3 className="h-6 w-6 text-slate-300" />
                        <span>Aucune couche importée.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  layers.map((layer) => (
                    <tr key={layer.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Layers3 className="h-4 w-4 text-emerald-600" />
                          <span className="font-medium text-slate-800">{layer.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-100">
                          {layer.format}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{formatSize(layer.size)}</td>
                      <td className="px-4 py-3 text-slate-600">{formatDate(layer.importedAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openPreview(layer)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            title="Voir les attributs"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => exportLayer(layer)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                            title="Exporter"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(layer.id)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-red-600 hover:border-red-200 hover:bg-red-50"
                            title="Supprimer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm" onClick={closePreview}>
          <div className="flex max-h-[85vh] w-full max-w-5xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4">
              <div className="min-w-0">
                <h3 className="truncate text-base font-semibold text-slate-900">Attributs de la couche</h3>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {selected.name} · {selected.format} · {formatSize(selected.size)}
                </p>
              </div>
              <button type="button" onClick={closePreview} className="text-slate-400 hover:text-slate-700" aria-label="Fermer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-auto p-5">
              {preview?.status === "loading" && <p className="text-sm text-slate-500">Lecture des attributs...</p>}

              {preview?.status === "error" && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{preview.message}</p>
              )}

              {preview?.status === "message" && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">{preview.message}</p>
              )}

              {preview?.status === "table" && (
                <>
                  {preview.note && (
                    <p className="mb-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">{preview.note}</p>
                  )}
                  {preview.columns.length === 0 ? (
                    <p className="text-sm text-slate-500">Aucun attribut à afficher.</p>
                  ) : (
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="min-w-full text-sm">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide">#</th>
                            {preview.columns.map((col) => (
                              <th key={col} className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {preview.rows.length === 0 ? (
                            <tr>
                              <td colSpan={preview.columns.length + 1} className="px-4 py-8 text-center text-slate-500">
                                Aucune ligne d'attribut.
                              </td>
                            </tr>
                          ) : (
                            preview.rows.map((row, idx) => (
                              <tr key={idx} className="hover:bg-slate-50/70">
                                <td className="px-4 py-2 text-xs text-slate-400">{idx + 1}</td>
                                {preview.columns.map((col) => (
                                  <td key={col} className="px-4 py-2 text-slate-700 whitespace-nowrap max-w-xs truncate" title={row[col] === null ? "" : String(row[col])}>
                                    {displayValue(row[col])}
                                  </td>
                                ))}
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
