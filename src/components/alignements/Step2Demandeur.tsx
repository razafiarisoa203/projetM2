import { useTranslation } from 'react-i18next';
import { Info } from 'lucide-react';

// ——— Présentation ———
const CARD =
  "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 sm:p-6";
const LABEL = "block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2 first-letter:uppercase";
const CONTROL =
  "w-full h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#269745]/30 focus:border-[#269745] transition-colors";
const TITLE = "font-[Manrope] text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words";
const SUBTITLE = "mt-1 text-[13px] font-normal text-slate-500 dark:text-gray-400";
const GRID = "grid grid-cols-1 sm:grid-cols-2 gap-5";
const RADIO = "w-4 h-4 shrink-0 accent-[#269745]";
const NOTICE = "sm:col-span-2 flex items-start gap-3 rounded-lg px-4 py-3.5 text-xs leading-5";
const getChoiceClass = (selected) =>
  `flex items-center min-h-12 cursor-pointer px-3.5 py-2.5 rounded-lg border transition-colors ${
    selected
      ? "bg-green-50 dark:bg-green-900/20 border-[#269745]"
      : "border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
  }`;

const Step2Demandeur = ({
  statutProprietaire, setStatutProprietaire, qualiteDemandeur, setQualiteDemandeur,
  formData, handleInputChange, isLoadingUserData, userDataLoaded, resetFormData, loadUserData
}) => {
  const { t } = useTranslation();

  const filterLettersOnly = (value) => {
    return value.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ\s'-]/g, '');
  };

  const filterDigitsOnly = (value) => {
    return value.replace(/[^0-9]/g, '');
  };

  const handleFilteredInputChange = (e) => {
    const { name, value } = e.target;
    let filteredValue = value;

    if (['nom', 'prenoms', 'nationalite', 'nomRepresentant', 'prenomsRepresentant', 
        'nom_demandaire', 'prenom_mandataire', 'nationalite_demandaire', 'nom2', 'prenoms2', 'nationalite2'].includes(name)) {
      filteredValue = filterLettersOnly(value);
    } else if (['cinPasseport', 'cinPasseportRepresentant', 'cin_passeport_demandaire', 
                 'carteStatistique', 'cinPasseport2'].includes(name)) {
      filteredValue = filterDigitsOnly(value);
    }

    handleInputChange({ target: { name, value: filteredValue } });
  };

  const handleQualiteDemandeurChange = (e) => {
    const newValue = e.target.value;
    setQualiteDemandeur(newValue);
    if (newValue === "proprietaire" && statutProprietaire === "particulier") {
      loadUserData();
    } else if (newValue === "mandataire") {
      resetFormData();
    }
  };

  const renderFormContent = () => {
    return (
      <div className="space-y-5 sm:space-y-6">
        {statutProprietaire === "particulier" && qualiteDemandeur === "proprietaire" && (
          <section className={`${CARD} ${GRID}`}>
            <div className="sm:col-span-2">
              <h3 className={TITLE}>Le propriétaire</h3>
              <p className={SUBTITLE}>Le propriétaire dépose la demande lui-même.</p>
            </div>
            {isLoadingUserData && (
              <div className={`${NOTICE} bg-blue-50 dark:bg-blue-900/20`}>
                <div className="flex items-center">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
                  <span className="text-sm text-blue-700 dark:text-blue-300">{t('alignment.chargement_info')}</span>
                </div>
              </div>
            )}
            {userDataLoaded && (
              <div className={`${NOTICE} bg-green-50 dark:bg-green-900/20`}>
                <span className="text-green-800 dark:text-green-300">{t('alignment.info_chargees')}</span>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className={LABEL}>{t('alignment.civilite')}</label>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3">
                {["M", "Mme"].map((option) => (
                  <label key={option} className={getChoiceClass(formData.civilite === option)}>
                    <input
                      required
                      type="radio"
                      name="civilite"
                      value={option}
                      checked={formData.civilite === option}
                      onChange={handleInputChange} 
                      className={RADIO}
                    />
                    <span className="ml-3 text-sm text-gray-700 dark:text-gray-200 font-medium">
                      {option === "M" ? t('alignment.monsieur') : t('alignment.madame')}
                    </span>
                  </label>
                ))}
                {formData.civilite === "" && (
                  <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>
                )}
              </div>
            </div>
            <div>
              <label className={LABEL}>{t('alignment.nom')}</label>
              <input
                required
                type="text"
                name="nom"
                value={formData.nom || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_nom')}
              />
              {formData.nom === "" && (
                <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>
              )}
            </div>
            <div>
              <label className={LABEL}>{t('alignment.prenoms')}</label>
              <input
                required
                type="text"
                name="prenoms"
                value={formData.prenoms || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_prenoms')}
              />
              {formData.prenoms === "" && (
                <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>
              )}
            </div>
            <div>
              <label className={LABEL}>{t('alignment.cin_passeport')}</label>
              <input
                required
                inputMode="numeric"
                type="text"
                name="cinPasseport"
                value={formData.cinPasseport || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.numero_cin_ou_passeport')}
              />
              {formData.cinPasseport === "" && (
                <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>
              )}
            </div>
            <div>
              <label className={LABEL}>{t('alignment.fonction')}</label>
              <input
                required
                type="text"
                name="fonction"
                value={formData.fonction || ''}
                onChange={handleInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_fonction')}
              />
            </div>
            <div>
              <label className={LABEL}>{t('alignment.nationalite')}</label>
              <input
                required
                type="text"
                name="nationalite"
                value={formData.nationalite || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_nationalite')}
              />
              {formData.nationalite === "" && (
                <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>
              )}
            </div>
            <div className={`${NOTICE} bg-green-50 dark:bg-green-900/20 text-green-800 dark:text-green-300`}>
              <Info className="w-4 h-4 mt-0.5 shrink-0" />
              <span className="min-w-0">Aucune procuration n’est exigée lorsque le propriétaire est lui-même le demandeur.</span>
            </div>
          </section>
        )}

        {statutProprietaire === "particulier" && qualiteDemandeur === "mandataire" && (
          <>
            <div className={`${CARD} ${GRID}`}>
              <h3 className={`${TITLE} sm:col-span-2`}>{t('alignment.identite_demandeur_mandataire')}</h3>
              <div className="sm:col-span-2">
                <label className={LABEL}>{t('alignment.civilite')}</label>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3">
                  {["M", "Mme"].map((option) => (
                    <label key={option} className={getChoiceClass(formData.civilite === option)}>
                      <input
                        required
                        type="radio"
                        name="civilite"
                        value={option}
                        checked={formData.civilite === option}
                        onChange={handleInputChange}
                        className={RADIO}
                      />
                      <span className="ml-2 text-sm text-gray-700 dark:text-gray-200">
                        {option === "M" ? t('alignment.monsieur') : t('alignment.madame')}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className={LABEL}>{t('alignment.nom')}</label>
                <input
                  required
                  type="text"
                  name="nom"
                  value={formData.nom || ''}
                  onChange={handleFilteredInputChange}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_nom')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.prenoms')}</label>
                <input
                  required
                  type="text"
                  name="prenoms"
                  value={formData.prenoms || ''}
                  onChange={handleFilteredInputChange}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_les_prenoms')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.cin_passeport')}</label>
                <input
                  required
                  type="text"
                  name="cinPasseport"
                  value={formData.cinPasseport || ''}
                  onChange={handleFilteredInputChange}
                  className={CONTROL}
                  placeholder={t('alignment.numero_cin_ou_passeport')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.fonction')}</label>
                <input
                  required
                  type="text"
                  name="fonction"
                  value={formData.fonction || ''}
                  onChange={handleInputChange}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_fonction')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.nationalite')}</label>
                <input
                  required
                  type="text"
                  name="nationalite"
                  value={formData.nationalite || ''}
                  onChange={handleFilteredInputChange}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_nationalite')}
                />
              </div>
            </div>

            <div className={`${CARD} ${GRID}`}>
              <h3 className={`${TITLE} sm:col-span-2`}>Informations sur le Propriétaire (Mandant)</h3>
              <div className="sm:col-span-2">
                <label className={LABEL}>{t('alignment.civilite')}</label>
                <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3">
                  {["M", "Mme"].map((option) => (
                    <label key={option} className={getChoiceClass(formData.civilite2 === option)}>
                      <input
                        required
                        type="radio"
                        name="civilite2"
                        value={option}
                        checked={formData.civilite2 === option}
                        onChange={handleInputChange}
                        className={RADIO}
                      />
                      <span className="ml-2 text-sm text-gray-700 dark:text-gray-200">
                        {option === "M" ? t('alignment.monsieur') : t('alignment.madame')}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <label className={LABEL}>{t('alignment.nom')}</label>
                <input
                  required
                  type="text"
                  name="nom_demandaire"
                  value={formData.nom_demandaire || formData.nom2 || ''}
                  onChange={(e) => {
                    handleFilteredInputChange(e);
                    handleInputChange({ target: { name: 'nom2', value: e.target.value } });
                  }}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_nom')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.prenoms')}</label>
                <input
                  required
                  type="text"
                  name="prenom_mandataire"
                  value={formData.prenom_mandataire || formData.prenoms2 || ''}
                  onChange={(e) => {
                    handleFilteredInputChange(e);
                    handleInputChange({ target: { name: 'prenoms2', value: e.target.value } });
                  }}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_prenoms')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.cin_passeport')}</label>
                <input
                  required
                  type="text"
                  name="cin_passeport_demandaire"
                  value={formData.cin_passeport_demandaire || formData.cinPasseport2 || ''}
                  onChange={(e) => {
                    handleFilteredInputChange(e);
                    handleInputChange({ target: { name: 'cinPasseport2', value: e.target.value } });
                  }}
                  className={CONTROL}
                  placeholder={t('alignment.numero_cin_ou_passeport')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.fonction')}</label>
                <input
                  required
                  type="text"
                  name="fonction_demandaire"
                  value={formData.fonction_demandaire || formData.fonction2 || ''}
                  onChange={(e) => {
                    handleInputChange(e);
                    handleInputChange({ target: { name: 'fonction2', value: e.target.value } });
                  }}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_fonction')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.nationalite')}</label>
                <input
                  required
                  type="text"
                  name="nationalite_demandaire"
                  value={formData.nationalite_demandaire || formData.nationalite2 || ''}
                  onChange={(e) => {
                    handleFilteredInputChange(e);
                    handleInputChange({ target: { name: 'nationalite2', value: e.target.value } });
                  }}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_nationalite')}
                />
              </div>
              <div>
                <label className={LABEL}>{t('alignment.age')}</label>
                <input
                  required
                  type="number"
                  name="age_demandaire"
                  value={formData.age_demandaire || formData.age2 || ''}
                  onChange={(e) => {
                    handleInputChange(e);
                    handleInputChange({ target: { name: 'age2', value: e.target.value } });
                  }}
                  className={CONTROL}
                  placeholder={t('alignment.entrez_age')}
                />
              </div>
            </div>
          </>
        )}

        {statutProprietaire === "personne-morale" && (
          <section className={`${CARD} ${GRID}`}>
            <div className="sm:col-span-2">
              <h1 className={TITLE}>{t('alignment.personne_morale')}</h1>
            </div>
            <div>
              <label className={LABEL}>{t('alignment.raison_sociale')}</label>
              <input
                required
                type="text"
                name="raisonSociale"
                value={formData.raisonSociale || ''}
                onChange={handleInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_raison_sociale')}
              />
            </div>
            <div>
              <label className={LABEL}>{t('alignment.numero_carte_statistique')}</label>
              <input
                required
                type="text"
                name="carteStatistique"
                value={formData.carteStatistique || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_numero_carte_statistique')}
              />
            </div>
            <div>
              <label className={LABEL}>{t('alignment.nif')}</label>
              <input
                required
                type="text"
                name="nif"
                value={formData.nif || ''}
                onChange={handleInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_nif')}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={LABEL}>{t('alignment.civilite_representant')}</label>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 gap-3">
                {["M", "Mme", "Mlle"].map((option) => (
                  <label key={option} className={getChoiceClass(formData.civiliteRepresentant === option)}>
                    <input
                      required
                      type="radio"
                      name="civiliteRepresentant"
                      value={option}
                      checked={formData.civiliteRepresentant === option}
                      onChange={handleInputChange}
                      className={RADIO}
                    />
                    <span className="ml-3 text-sm text-gray-700 dark:text-gray-200 font-medium">
                      {option === "M" ? t('alignment.monsieur') : option === "Mme" ? t('alignment.madame') : t('alignment.mademoiselle')}
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className={LABEL}>{t('alignment.nom_representant')}</label>
              <input
                required
                type="text"
                name="nomRepresentant"
                value={formData.nomRepresentant || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_nom_representant')}
              />
            </div>
            <div>
              <label className={LABEL}>{t('alignment.prenoms_representant')}</label>
              <input
                required
                type="text"
                name="prenomsRepresentant"
                value={formData.prenomsRepresentant || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_prenoms_representant')}
              />
            </div>
            <div>
              <label className={LABEL}>{t('alignment.adresse_representant')}</label>
              <input 
                required
                type="text"
                name="adresseRepresentant"
                value={formData.adresseRepresentant || ''}
                onChange={handleInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_adresse_representant')}
              />
            </div>
            <div>
              <label className={LABEL}>{t('alignment.cin_passeport_representant')}</label>
              <input
                required
                type="text"
                name="cinPasseportRepresentant"
                value={formData.cinPasseportRepresentant || ''}
                onChange={handleFilteredInputChange}
                className={CONTROL}
                placeholder={t('alignment.entrez_cin_passeport_representant')}
              />
            </div>
          </section>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6 lg:w-[calc(100vw-16rem-9.25rem)]">
      <div className={`${CARD} grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6`}>
        <div className="lg:col-span-2">
          <h3 className={TITLE}>Choisir le demandeur</h3>
          <p className={SUBTITLE}>Le propriétaire dépose la demande lui-même ou se fait représenter par un mandataire.</p>
        </div>
        <div>
          <label className={LABEL}>Statut du propriétaire</label>
          <div className="space-y-3">
            <label className={getChoiceClass(statutProprietaire === "particulier")}>
              <input
                required
                type="radio"
                name="statutProprietaire"
                value="particulier"
                checked={statutProprietaire === "particulier"}
                onChange={(e) => setStatutProprietaire(e.target.value)}
                className={RADIO}
              />
              <span className="ml-3 text-sm text-gray-700 dark:text-gray-200 font-medium">{t('alignment.particulier')}</span>
            </label>
            <label className={getChoiceClass(statutProprietaire === "personne-morale")}>
              <input
                required
                type="radio"
                name="statutProprietaire"
                value="personne-morale"
                checked={statutProprietaire === "personne-morale"}
                onChange={(e) => setStatutProprietaire(e.target.value)}
                className={RADIO}
              />
              <span className="ml-3 text-sm text-gray-700 dark:text-gray-200 font-medium">{t('alignment.personne_morale')}</span>
            </label>
          </div>
        </div>
        <div>
          <label className={LABEL}>Qualité du demandeur</label>
          <div className="space-y-3">
            <label
              className={`flex items-center min-h-12 px-3.5 py-2.5 rounded-lg border transition-colors ${
                statutProprietaire === "personne-morale"
                  ? "cursor-not-allowed bg-gray-100 dark:bg-gray-700 border-transparent"
                  : qualiteDemandeur === "proprietaire"
                  ? "cursor-pointer bg-green-50 dark:bg-green-900/20 border-[#269745]"
                  : "cursor-pointer border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"
              }`}
            >
              <input
                required
                type="radio"
                name="qualiteDemandeur"
                value="proprietaire"
                checked={qualiteDemandeur === "proprietaire"}
                onChange={handleQualiteDemandeurChange}
                disabled={statutProprietaire === "personne-morale"}
                className={`${RADIO} ${
                  statutProprietaire === "personne-morale" ? "opacity-50 cursor-not-allowed" : ""
                }`}
              />
              <span className={`ml-3 text-sm font-medium ${statutProprietaire === "personne-morale" ? "text-gray-400 dark:text-gray-500" : "text-gray-700 dark:text-gray-200"}`}>
                {t('alignment.proprietaire')}
              </span>
            </label>
            <label className={getChoiceClass(qualiteDemandeur === "mandataire")}>
              <input 
                required
                type="radio"
                name="qualiteDemandeur"
                value="mandataire"
                checked={qualiteDemandeur === "mandataire"}
                onChange={handleQualiteDemandeurChange}
                className={RADIO}
              />
              <span className="ml-3 text-sm text-gray-700 dark:text-gray-200 font-medium">{t('alignment.mandataire')}</span>
            </label>
          </div>
        </div>
      </div>
      {renderFormContent()}
    </div>
  );
};

export default Step2Demandeur;