import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';

// ——— Présentation ———
const CARD =
  "rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 sm:p-6";
const LABEL = "block text-xs font-medium text-slate-900 dark:text-gray-200 mb-2 first-letter:uppercase";
const CONTROL =
  "w-full h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 px-3.5 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#269745]/30 focus:border-[#269745] transition-colors";
const TITLE = "font-[Manrope] text-lg sm:text-xl font-bold text-slate-900 dark:text-white break-words";
const SUBTITLE = "mt-1 text-[13px] font-normal text-slate-500 dark:text-gray-400";

const Step3Proprietaire = ({ formData, handleInputChange }) => {
  const { t } = useTranslation();
  return (
    <section className={`${CARD} lg:w-[calc(100vw-16rem-9.25rem)]`}>
      <div className="mb-5">
        <h3 className={TITLE}>Informations du propriétaire</h3>
        <p className={SUBTITLE}>Vérifiez les coordonnées du propriétaire.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Nom issu du terrain vérifié (lecture seule) */}
        {formData.nom_proprietaire && (
          <div className="sm:col-span-2">
            <span className={LABEL}>{t('alignment.nom_proprietaire')}</span>
            <div className="flex items-center justify-between gap-3 min-h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700/30 px-3.5 py-2.5">
              <span className="min-w-0 break-words text-sm text-slate-900 dark:text-white">{formData.nom_proprietaire}</span>
              <Lock className="w-4 h-4 shrink-0 text-slate-400" />
            </div>
          </div>
        )}
        <div className="sm:col-span-2">
          <label className={LABEL}>{t('alignment.adresse')}</label>
          <input
            type="text"
            name="adresse_proprietaire"
            value={formData.adresse_proprietaire || ""}
            onChange={handleInputChange}
            placeholder="Adresse"
            className={CONTROL}
          />
          {!formData.adresse_proprietaire && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>}
        </div>
        <div>
          <label className={LABEL}>{t('alignment.contact')}</label>
          <input
            type="tel"
            name="contact_proprietaire"
            value={formData.contact_proprietaire || ""}
            onChange={handleInputChange}
            placeholder="Numéro de contact"
            className={CONTROL}
          />
          {!formData.contact_proprietaire && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>}
        </div>
        <div>
          <label className={LABEL}>{t('alignment.email')}</label>
          <textarea
            name="email_proprietaire"
            value={formData.email_proprietaire || ""}
            onChange={handleInputChange}
            placeholder="Adresse électronique"
            rows="1"
            className={`${CONTROL} py-2.5 resize-none`}
          />
          {!formData.email_proprietaire && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{t('alignment.champ_requis')}</p>}
        </div>
      </div>
    </section>
  );
};

export default Step3Proprietaire;