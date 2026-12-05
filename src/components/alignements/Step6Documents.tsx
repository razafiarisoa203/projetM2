import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";

const readDataURL = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => resolve(String(event.target?.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

const Step6Documents = ({ files, setFiles, handleFileUpload }) => {
  const fileRefs = {
    propriete: useRef(null),
    plan: useRef(null),
    certificat: useRef(null),
  };

  const [loading, setLoading] = useState({
    propriete: false,
    plan: false,
    certificat: false,
  });

    const { t } = useTranslation();

  const handleChangeFile = async (e, type) => {
    const file = e.target.files[0];
    if (!file) return;

    setLoading(prev => ({ ...prev, [type]: true }));
    try {
      const dataURL = await readDataURL(file);
      const name = `${type.toUpperCase()}-${Date.now()}.${file.name.split('.').pop()}`;
      const newFile = {
        type,
        name,
        dataURL,
        original_name: file.name,
        mime_type: file.type || null,
        size_bytes: file.size ?? null,
      };

      // Afficher immédiatement la sélection, puis conserver l'object_name
      // renvoyé par le service upload.
      setFiles(prev => [...prev.filter(f => f.type !== type), newFile]);

      const result = await handleFileUpload(newFile);
      const objectName = result?.object_name ?? result?.filename ?? result?.data?.filename;

      if (!objectName) {
        throw new Error("Le service upload n'a pas renvoyé de référence de fichier.");
      }

      setFiles(prev =>
        prev.map(f => (f.type === type ? { ...f, object_name: objectName } : f))
      );
    } catch (error) {
      setFiles(prev => prev.filter(f => f.type !== type));
      toast.error(
        error instanceof Error
          ? `Échec du téléversement : ${error.message}`
          : "Échec du téléversement du document."
      );
    } finally {
      setLoading(prev => ({ ...prev, [type]: false }));
      e.target.value = "";
    }
  };

  const handleRemoveFile = (type) => {
    setFiles(prev => prev.filter(f => f.type !== type));
  };

  return (
    <>
      <h3 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-6">Documents administratifs</h3>

      <div className="space-y-6">
        {["propriete", "plan", "certificat"].map((type) => (
          <div key={type}>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {type === "propriete" ? "Pièce justifiant le droit de propriété"
                : type === "plan" ? "Plan officiel" : "Certificat situation juridique"}
              {type !== "propriete" && <span className="text-red-500 ml-1">*</span>}
            </label>
            <input
              type="file"
              ref={fileRefs[type]}
              className="w-full p-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-[#269745]/50 focus:border-[#269745] dark:bg-gray-800 dark:text-white transition-colors file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-[#269745] file:text-white hover:file:bg-[#1e7a38]"
              accept=".pdf,.jpg,.png,.jpeg,.doc,.docx"
              onChange={(e) => handleChangeFile(e, type)}
            />
            {loading[type] && (
              <div className="mt-2 flex items-center gap-2 text-sm text-[#269745]">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[#269745]"></div>
                <span>Chargement...</span>
              </div>
            )}
          </div>
        ))}

        {/* Liste des fichiers */}
        <div className="mt-4">
          {files.length > 0 ? (
            <ul className="space-y-3">
              {files.map((file) => (
                <li key={file.type} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700/30 rounded-lg border border-gray-200 dark:border-gray-600">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-[#269745]/10 rounded-lg flex items-center justify-center">
                      <Trash2 className="w-4 h-4 text-[#269745]" />
                    </div>
                    <span className="text-sm text-gray-700 dark:text-gray-200">
                      {file.original_name || file.name}
                      {file.object_name && (
                        <span className="ml-2 text-xs text-emerald-600 dark:text-emerald-400">
                          téléversé
                        </span>
                      )}
                    </span>
                  </div>
                  <button
                    onClick={() => handleRemoveFile(file.type)}
                    className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 transition-colors p-1"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-4 bg-gray-50 dark:bg-gray-700/30 rounded-lg border border-dashed border-gray-300 dark:border-gray-600">
              <p className="text-sm text-gray-500 dark:text-gray-400 text-center">{t('alignment.aucun_fichier_selectionne')}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default Step6Documents;
