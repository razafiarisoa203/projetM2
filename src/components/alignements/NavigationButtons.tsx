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
    <div className="flex justify-between mt-8">
      {currentStep > 1 && (
        <button
          type="button"
          onClick={() => setCurrentStep(currentStep - 1)}
          className="px-4 py-2 bg-gray-300 text-white font-semibold rounded-md hover:bg-[#269745]"
        >
          {t('alignment.boutton')}
        </button>
      )}
      <div className="flex gap-4">
        {currentStep < 5 && (
          <button
            type="button"
            onClick={handleNext}
            disabled={isNextDisabled}
            className={`px-4 py-2 font-semibold rounded-md ${
              isNextDisabled
                ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                : "bg-[#269745] text-white hover:bg-green-600"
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
        {currentStep === 5 && (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className={`px-4 py-2 font-semibold rounded-md ${
              isSubmitting
                ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                : "bg-green-500 text-white hover:bg-green-600"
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
