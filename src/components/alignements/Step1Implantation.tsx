import { useTranslation } from 'react-i18next';
import { ChevronDown, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { territoireService } from "../../services/api/territoireService";
import Select from "react-select";

// ——— Présentation ———
const CARD =
  "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 sm:p-6";
const LABEL = "block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2 first-letter:uppercase";
const TITLE = "font-[Manrope] text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words";
const SUBTITLE = "mt-1 text-[13px] font-normal text-slate-500 dark:text-gray-400";
const SELECT_BOX = "flex items-center min-h-12 rounded-lg border px-3.5 py-2 text-sm font-normal";
const SELECT_CLASSES = {
  control: ({ isFocused }) =>
    `!min-h-12 !h-auto !rounded-lg !border !px-3.5 !bg-white dark:!bg-gray-800 text-sm ${
      isFocused
        ? "!border-[#269745] !ring-2 !ring-[#269745]/30"
        : "!border-gray-200 dark:!border-gray-600 hover:!border-[#269745]"
    }`,
  placeholder: () => "font-normal text-slate-500 dark:text-gray-400",
  input: () => "text-slate-900 dark:text-white",
  singleValue: () => "text-slate-900 dark:text-white",
  dropdownIndicator: () => "text-slate-500",
  menu: () =>
    "mt-1 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 shadow-lg overflow-hidden",
  option: ({ isFocused, isSelected }) =>
    `px-3.5 py-2.5 text-sm ${
      isSelected
        ? "!bg-[#269745] !text-white"
        : isFocused
        ? "!bg-green-50 dark:!bg-green-900/30 text-slate-900 dark:text-white"
        : "text-slate-900 dark:text-gray-200"
    }`,
  noOptionsMessage: () => "px-3.5 py-3 text-sm font-normal text-slate-500 dark:text-gray-400",
};

const Step1Implantation = ({
  selectedRegion,
  selectedCommune,
  setSelectedRegion,
  setSelectedCommune
}) => {
  const { t } = useTranslation();
  const [regions, setRegions] = useState([]);
  const [communes, setCommunes] = useState([]);
  const [loadingRegions, setLoadingRegions] = useState(true);
  const [loadingCommunes, setLoadingCommunes] = useState(false);
  const [error, setError] = useState('');

  // Charger les régions
  useEffect(() => {
    const loadRegions = async () => {
      try {
        setLoadingRegions(true);
        setError('');
        
        const regionsData = await territoireService.getRegions();
        console.log('Régions chargées:', regionsData.length);
        
        if (regionsData.length === 0) {
          setError('Aucune région disponible');
        }
        
        setRegions(regionsData);
        
      } catch (err) {
        console.error('Erreur chargement régions:', err);
        setError('Erreur lors du chargement des régions');
        setRegions([]);
      } finally {
        setLoadingRegions(false);
      }
    };
    
    loadRegions();
  }, []);

  // Charger les communes quand la région change
  useEffect(() => {
    if (!selectedRegion) {
      setCommunes([]);
      setSelectedCommune('');
      return;
    }
    
    const loadCommunes = async () => {
      try {
        setLoadingCommunes(true);
        setError('');
        
        console.log('Chargement communes pour région:', selectedRegion);
        
        const communesData = await territoireService.getCommunesByRegion(selectedRegion);
        console.log('Communes chargées:', communesData.length);
        
        // Si aucune commune, chercher le nom de la région pour le message
        if (communesData.length === 0) {
          const regionName = regions.find(r => 
            r.formatted_id === selectedRegion || 
            r.region_id === selectedRegion
          )?.name || selectedRegion;
          
          setError(`Aucune commune trouvée pour la région: ${regionName}`);
        }
        
        setCommunes(communesData);
        setSelectedCommune('');
        
      } catch (err) {
        console.error('Erreur chargement communes:', err);
        setError('Erreur lors du chargement des communes');
        setCommunes([]);
      } finally {
        setLoadingCommunes(false);
      }
    };
    
    // Délai pour éviter les appels trop rapides
    const timer = setTimeout(loadCommunes, 300);
    return () => clearTimeout(timer);
    
  }, [selectedRegion, regions, setSelectedCommune]);

  return (
    <section className={`${CARD} lg:w-[calc(100vw-16rem-9.25rem)]`}>
      <div className="mb-5">
        <h3 className={TITLE}>
          {t('alignment.choix_implantation') || "Choix d'implantation"}
        </h3>
        <p className={SUBTITLE}>Indiquez la région et la commune concernées par votre demande.</p>
      </div>

      {/* Message d'erreur global */}
      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">

      {/* Sélection Région */}
      <div>
        <label className={LABEL}>
          Région *
        </label>

        {loadingRegions ? (
          <div className={`${SELECT_BOX} border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800`}>
            <Loader2 className="animate-spin h-5 w-5 text-[#269745] mr-2" />
            <span className="text-sm text-gray-600 dark:text-gray-400">Chargement des régions...</span>
          </div>
        ) : (
          <Select
            options={regions.map(region => ({
              value: region.formatted_id || region.region_id || region.id,
              label: region.name
            }))}
            onChange={(option) => {
              console.log("Région sélectionnée:", option.value);
              setSelectedRegion(option.value);
            }}
            placeholder="Sélectionnez une région"
            isSearchable
            classNamePrefix="react-select"
            unstyled
            classNames={SELECT_CLASSES}
          />
        )}
      </div>

      {/* Sélection Commune */}
      <div>
        <label className={LABEL}>
          Commune *
        </label>

        {!selectedRegion ? (
          <div className={`${SELECT_BOX} border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800`}>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Sélectionnez d'abord une région
            </span>
          </div>
        ) : loadingCommunes ? (
          <div className={`${SELECT_BOX} border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-800`}>
            <Loader2 className="animate-spin h-5 w-5 text-[#269745] mr-2" />
            <span className="text-sm text-gray-600 dark:text-gray-400">
              Chargement des communes...
            </span>
          </div>
        ) : communes.length === 0 ? (
          <div className={`${SELECT_BOX} border-amber-200 dark:border-amber-700 bg-amber-50 dark:bg-amber-900/20`}>
            <span className="text-sm text-amber-700 dark:text-amber-300">
              Aucune commune disponible pour cette région
            </span>
          </div>
        ) : (
          <Select
            options={communes.map(commune => ({
              value: commune.formatted_id || commune.commune_id || commune.id,
              label: commune.name
            }))}
            value={
              selectedCommune
                ? {
                    value: selectedCommune,
                    label: communes.find(c =>
                      (c.formatted_id || c.commune_id || c.id) === selectedCommune
                    )?.name
                  }
                : null
            }
            onChange={(option) => {
              console.log("Commune sélectionnée:", option.value);
              setSelectedCommune(option.value);
            }}
            placeholder="Sélectionnez une commune"
            isSearchable
            isDisabled={!selectedRegion}
            classNamePrefix="react-select"
            unstyled
            classNames={SELECT_CLASSES}
          />
        )}
      </div>

      </div>
    </section>
  );
};

export default Step1Implantation;