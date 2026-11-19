import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  FileText,
  Lock,
  Upload,
} from "lucide-react";
import PolygonDrawMap, {
  type LatLngPoint,
} from "../../components/Terrain/PolygonDrawMap";
import { TERRAIN_DOCUMENTS_TEMPLATE } from "../../data/terrainMock";

type DocFile = {
  type: string;
  obligation: string;
  file: File | null;
};

const TerrainAddManualPage = () => {
  const navigate = useNavigate();

  const [designation, setDesignation] = useState("Parcelle Ankeniheny");
  const [region, setRegion] = useState("Analamanga");
  const [district, setDistrict] = useState("Antananarivo Atsimondrano");
  const [commune, setCommune] = useState("Tanjombato");
  const [fokontany, setFokontany] = useState("Ankeniheny");
  const [localisation, setLocalisation] = useState(
    "À proximité de la voie locale d'Ankeniheny, à environ 100 m du carrefour de Tanjombato."
  );
  const [typeTerrain, setTypeTerrain] = useState<"Urbain" | "Rural">("Urbain");
  const [nature, setNature] = useState<"Terrain nu" | "Bâti">("Terrain nu");
  const [surface, setSurface] = useState("250");
  const [statutFoncier, setStatutFoncier] = useState("Titré");
  const [usageActuel, setUsageActuel] = useState("Habitation");
  const [documents, setDocuments] = useState<DocFile[]>(
    TERRAIN_DOCUMENTS_TEMPLATE.map((d) => ({
      type: d.type,
      obligation: d.obligation,
      file: null,
    }))
  );
  const [polygonPoints, setPolygonPoints] = useState<LatLngPoint[]>([]);
  const [polygonArea, setPolygonArea] = useState(0);

  const onFileChange = (index: number, file: File | null) => {
    setDocuments((prev) =>
      prev.map((d, i) => (i === index ? { ...d, file } : d))
    );
  };

  const filesCount = documents.filter((d) => d.file).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (polygonPoints.length < 3) {
      alert("Veuillez dessiner ou importer un polygone de terrain (au moins 3 sommets).");
      return;
    }
    // TODO: envoyer designation, localisation, polygonPoints, documents à l'API
    navigate("/terrain");
  };

  const selectClass =
    "h-11 w-full px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";
  const inputClass =
    "h-11 w-full px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-[#0B1220] text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-[#0B1220]">
      <main className="pt-8 pb-10 px-4 md:px-8 max-w-6xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold text-gray-900 dark:text-white">
              Ajouter un terrain
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              Renseignez le formulaire et associez les pièces justificatives à votre
              terrain.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/terrain")}
            className="shrink-0 px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
          >
            Retour à la liste
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-5">
          <button
            type="button"
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
          >
            Remplir le formulaire
          </button>
          <button
            type="button"
            onClick={() => navigate("/terrain/ajouter-reference")}
            className="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
          >
            Ajouter par référence
          </button>
          <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
            * Champs obligatoires
          </span>
        </div>

        <form onSubmit={handleSubmit}>
          {/* 1 Identification */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                1
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Identification et localisation
              </h2>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-5 ml-10">
              La désignation permet d&apos;identifier le terrain dans votre liste.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Identifiant du terrain{" "}
                  <span className="text-gray-400">Automatique</span>
                </label>
                <div className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-sm text-gray-500 flex items-center justify-between">
                  Attribué à l&apos;enregistrement
                  <Lock className="w-4 h-4" />
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Désignation du terrain <span className="text-red-500">*</span>
                </label>
                <input
                  className={inputClass}
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Date d&apos;enregistrement dans MATAC{" "}
                  <span className="text-gray-400">Automatique</span>
                </label>
                <div className="h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/50 text-sm text-gray-500 flex items-center justify-between">
                  05/11/2026 · date de l&apos;exemple
                  <Lock className="w-4 h-4" />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Région <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                >
                  <option>Analamanga</option>
                  <option>Itasy</option>
                  <option>Vakinankaratra</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  District <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                >
                  <option>Antananarivo Atsimondrano</option>
                  <option>Antananarivo Renivohitra</option>
                  <option>Ambohidratrimo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Commune <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={commune}
                  onChange={(e) => setCommune(e.target.value)}
                >
                  <option>Tanjombato</option>
                  <option>Ivato</option>
                  <option>Alasora</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Fokontany <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={fokontany}
                  onChange={(e) => setFokontany(e.target.value)}
                >
                  <option>Ankeniheny</option>
                  <option>Ivato</option>
                  <option>Alasora</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-gray-500 mb-1">
                Localisation / Adresse <span className="text-red-500">*</span>
              </label>
              <input
                className={inputClass}
                value={localisation}
                onChange={(e) => setLocalisation(e.target.value)}
                required
              />
              <p className="mt-1 text-xs text-gray-400">
                Adresse ou indication précise. Localisation illustrative, non certifiée.
              </p>
            </div>
          </section>

          {/* 2 Caractéristiques */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                2
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Caractéristiques géographiques
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-5">
              <div>
                <p className="text-xs text-gray-500 mb-2">
                  Type de terrain <span className="text-red-500">*</span>
                </p>
                <div className="flex gap-2">
                  {(["Urbain", "Rural"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTypeTerrain(t)}
                      className={`flex-1 h-11 rounded-lg border text-sm font-medium transition-colors ${
                        typeTerrain === t
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {typeTerrain === t && (
                        <Check className="w-4 h-4 inline mr-1" />
                      )}
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-2">
                  Nature du terrain <span className="text-red-500">*</span>
                </p>
                <div className="flex gap-2">
                  {(["Terrain nu", "Bâti"] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setNature(n)}
                      className={`flex-1 h-11 rounded-lg border text-sm font-medium transition-colors ${
                        nature === n
                          ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                          : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {nature === n && <Check className="w-4 h-4 inline mr-1" />}
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-2">
                  Superficie en m² <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    min={1}
                    className={inputClass}
                    value={surface}
                    onChange={(e) => setSurface(e.target.value)}
                    required
                  />
                  <span className="h-11 px-3 flex items-center rounded-lg border border-gray-200 dark:border-gray-600 text-sm text-gray-500">
                    m²
                  </span>
                </div>
              </div>
            </div>

            <div className="mb-3">
              <p className="text-sm text-gray-700 dark:text-gray-300">
                Géométrie du terrain <span className="text-red-500">*</span>
                <span className="block text-xs text-gray-500 mt-0.5">
                  Dessinez un polygone fermé représentant les limites, ou importez un
                  fichier GeoJSON / KML.
                </span>
              </p>
            </div>

            <PolygonDrawMap
              label={
                polygonPoints.length >= 3
                  ? `${fokontany} · ${Math.round(polygonArea).toLocaleString("fr-FR")} m²`
                  : "Tracez le polygone"
              }
              onChange={(points, areaM2) => {
                setPolygonPoints(points);
                setPolygonArea(areaM2);
                if (areaM2 > 0) {
                  setSurface(String(Math.round(areaM2)));
                }
              }}
              height="360px"
            />
            {polygonPoints.length >= 3 && (
              <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                Polygone enregistré · {polygonPoints.length} sommets · surface calculée{" "}
                {Math.round(polygonArea).toLocaleString("fr-FR")} m²
                {commune ? ` · ${commune} · ${region}` : ""}
              </p>
            )}
          </section>

          {/* 3 Situation foncière */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                3
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Situation foncière
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Statut foncier <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={statutFoncier}
                  onChange={(e) => setStatutFoncier(e.target.value)}
                >
                  <option>Titré</option>
                  <option>Cadastré</option>
                  <option>Certifié</option>
                  <option>Non titré</option>
                </select>
                <p className="mt-1 text-xs text-gray-400">
                  Titré, cadastré, certifié ou non titré.
                </p>
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Usage actuel <span className="text-red-500">*</span>
                </label>
                <select
                  className={selectClass}
                  value={usageActuel}
                  onChange={(e) => setUsageActuel(e.target.value)}
                >
                  <option>Habitation</option>
                  <option>Agriculture</option>
                  <option>Commerce</option>
                  <option>Industrie</option>
                </select>
                <p className="mt-1 text-xs text-gray-400">
                  Habitation, agriculture, commerce, industrie, etc.
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              Les pièces conditionnelles dépendent du statut foncier et de la procédure.
              Leur présence ne constitue pas une validation juridique.
            </p>
          </section>

          {/* 4 Documents */}
          <section className="bg-white dark:bg-[#101A2E] rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5 md:p-6 mb-5">
            <div className="flex items-center gap-3 mb-2">
              <span className="w-7 h-7 rounded-full bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center">
                4
              </span>
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Documents justificatifs
              </h2>
            </div>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 ml-10">
              Joignez les documents applicables. Les conditions ci-dessous sont à
              respecter selon votre situation.
            </p>

            <div className="mb-4 rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-800/40 px-4 py-6 text-center">
              <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Glissez vos fichiers ou utilisez « Parcourir » pour chaque pièce
              </p>
              <p className="text-xs text-gray-400 mt-1">
                PDF, JPG, PNG ou ZIP pour les photographies · 10 Mo maximum par fichier
              </p>
              <p className="text-xs text-gray-400 mt-2">
                {filesCount} fichier{filesCount > 1 ? "s" : ""} ajouté
                {filesCount > 1 ? "s" : ""}
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-gray-100 dark:border-gray-700">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-800/60 text-left text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    <th className="px-4 py-3 font-medium">Type de document</th>
                    <th className="px-4 py-3 font-medium">Obligation</th>
                    <th className="px-4 py-3 font-medium">Fichier à joindre</th>
                    <th className="px-4 py-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {documents.map((doc, index) => (
                    <tr
                      key={doc.type}
                      className="border-t border-gray-100 dark:border-gray-700"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-gray-900 dark:text-gray-100">
                            {doc.type}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                        {doc.obligation}
                      </td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                        {doc.file ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {doc.file.name}
                          </span>
                        ) : (
                          "Aucun fichier sélectionné"
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-600 text-sm cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700">
                          <Upload className="w-3.5 h-3.5" />
                          Parcourir
                          <input
                            type="file"
                            className="hidden"
                            accept=".pdf,.jpg,.jpeg,.png,.zip"
                            onChange={(e) =>
                              onFileChange(index, e.target.files?.[0] ?? null)
                            }
                          />
                        </label>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Vérifiez les champs obligatoires et les pièces applicables avant
              l&apos;enregistrement.
            </p>
            <div className="flex gap-2 self-end">
              <button
                type="button"
                onClick={() => navigate("/terrain")}
                className="px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
              >
                <Check className="w-4 h-4" />
                Enregistrer le terrain
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
};

export default TerrainAddManualPage;