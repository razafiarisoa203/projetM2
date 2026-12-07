import { useTranslation } from 'react-i18next';

const NavigationButtons = ({
  currentStep,
  setCurrentStep,
  handleNext,
  handleSubmit,
  isSubmitting,
  selectedRegion,
  selectedCommune,
  terrainVerified = true,
}) => {
  const { t } = useTranslation();

  // Étape 1 = identité terrain → bloquer si terrain non vérifié / non disponible
  // Étape 2 = implantation → bloquer si région/commune non sélectionnées
  const isNextDisabled =
    (currentStep === 1 && !terrainVerified) ||
    (currentStep === 2 && (!selectedRegion || !selectedCommune));

  return (
    <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
      {currentStep > 1 && (
        <button
          type="button"
          onClick={() => setCurrentStep(currentStep - 1)}
          className="w-full sm:w-auto px-6 py-2.5 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 font-medium rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          {t('alignment.boutton')}
        </button>
      )}
      <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
        {currentStep < 6 && (
          <button
            type="button"
            onClick={handleNext}
            disabled={isNextDisabled}
            className={`w-full sm:w-auto px-6 py-2.5 font-medium rounded-lg transition-colors ${
              isNextDisabled
                ? "bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                : "bg-[#269745] text-white hover:bg-[#1e7a38] shadow-sm"
            }`}
            title={
              currentStep === 1 && !terrainVerified
                ? "Veuillez d'abord vérifier que le terrain est disponible"
                : currentStep === 2 && (!selectedRegion || !selectedCommune)
                ? "Sélectionnez une région et une commune"
                : ""
            }
          >
            {t('alignment.suivant')}
          </button>
        )}
        {currentStep === 6 && (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={`w-full sm:w-auto px-6 py-2.5 font-medium rounded-lg transition-colors ${
              isSubmitting
                ? "bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                : "bg-[#269745] text-white hover:bg-[#1e7a38] shadow-sm"
            }`}
          >
            {isSubmitting ? t('alignment.soumission') : t('alignment.soumi')}
          </button>
        )}
      </div>
    </div>
  );
};

export default NavigationButtons;
