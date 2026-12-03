// src/components/alignements/PaymentNoticeModal.tsx
// Modal compact d'affichage de l'Avis de paiement (respectant le design et la typographie MATAC)
// pour éviter un long défilement vertical dans le récapitulatif, avec impression A4 isolée.

import React from 'react';
import { X, Printer, FileText } from 'lucide-react';
import { formatMGA } from '../../services/tariffs/engine/calculators';
import type { CalculationSnapshot } from '../../services/tariffs/engine/types';
import {
  StatementMeta,
  printCalculationStatement,
} from './PrintableCalculationStatement';

interface PaymentNoticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  snapshot: CalculationSnapshot;
  meta: StatementMeta;
  inputs?: Record<string, string | number>;
  calculationSource: 'backend' | 'official_grid';
}

export const PaymentNoticeModal: React.FC<PaymentNoticeModalProps> = ({
  isOpen,
  onClose,
  snapshot,
  meta,
  inputs,
  calculationSource,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Avis de paiement"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-2xl">
        {/* En-tête modal aligné au design MATAC */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 shrink-0 rounded-md bg-green-50 dark:bg-green-900/30 text-[#269745] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="font-[Manrope] text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                Avis de paiement — {snapshot.serviceCode}
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-400 truncate">
                {snapshot.communeName} •{' '}
                {calculationSource === 'backend'
                  ? 'Calcul officiel serveur'
                  : `Barème communal officiel (v${snapshot.gridVersion})`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                printCalculationStatement({
                  snapshot,
                  meta,
                  inputs,
                  isSimulation: false,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#269745] hover:bg-[#1e7a38] text-white text-xs font-semibold transition-colors"
            >
              <Printer className="w-4 h-4" />
              Imprimer (A4)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-gray-400 dark:hover:text-white hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corps scrollable */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Informations du demandeur & dossier */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-lg bg-gray-50 dark:bg-gray-700/30 p-4 border border-gray-200 dark:border-gray-700">
            <div>
              <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">Demandeur</dt>
              <dd className="mt-1 text-[13px] font-medium text-slate-900 dark:text-white">
                {meta.applicantName || 'Non renseigné'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">
                Contact (Tél. / Email)
              </dt>
              <dd className="mt-1 text-[13px] font-medium text-slate-900 dark:text-white break-words">
                {[meta.applicantPhone, meta.applicantEmail].filter(Boolean).join(' • ') ||
                  'Non renseigné'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-normal text-slate-500 dark:text-gray-400">
                Parcelle / Adresse
              </dt>
              <dd className="mt-1 text-[13px] font-medium text-slate-900 dark:text-white break-words">
                {[meta.parcelReference, meta.applicantAddress].filter(Boolean).join(' • ') ||
                  meta.dossierNumber ||
                  'Non renseigné'}
              </dd>
            </div>
          </dl>

          {/* Fondement juridique */}
          <div className="rounded-lg border border-gray-200 dark:border-gray-700 px-4 py-3 text-xs text-slate-600 dark:text-gray-300">
            <span className="font-semibold text-slate-900 dark:text-white">
              Fondement juridique :
            </span>{' '}
            {snapshot.regulatoryTitle}
          </div>

          {/* Tableau transparent des droits */}
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[#269745] text-white text-xs">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">N°</th>
                  <th className="px-3.5 py-2.5 font-semibold">Désignation</th>
                  <th className="px-3.5 py-2.5 font-semibold">Base de calcul</th>
                  <th className="px-3.5 py-2.5 font-semibold text-right">Montant</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {snapshot.traces.map((trace, idx) => (
                  <tr
                    key={trace.ruleId || idx}
                    className="bg-white dark:bg-gray-800"
                  >
                    <td className="px-3.5 py-2.5 text-slate-500 dark:text-gray-400">
                      {idx + 1}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <span className="block font-medium text-slate-900 dark:text-white">
                        {trace.label}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-gray-400">
                        {trace.feeCategory}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-600 dark:text-gray-300">
                      {trace.formulaExplained}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatMGA(trace.finalAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50 dark:bg-gray-700/40 border-t border-gray-200 dark:border-gray-600">
                <tr>
                  <td
                    colSpan={3}
                    className="px-3.5 py-2.5 text-right text-xs font-medium text-slate-600 dark:text-gray-300"
                  >
                    Sous-total brut
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {formatMGA(snapshot.subtotalAmount)}
                  </td>
                </tr>
                {snapshot.exemptionDeduction > 0 && (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3.5 py-2 text-right text-xs text-green-700 dark:text-green-400"
                    >
                      Exonération / Réduction
                    </td>
                    <td className="px-3.5 py-2 text-right font-semibold text-green-700 dark:text-green-400 whitespace-nowrap">
                      - {formatMGA(snapshot.exemptionDeduction)}
                    </td>
                  </tr>
                )}
                <tr className="bg-green-50/70 dark:bg-green-900/20">
                  <td
                    colSpan={3}
                    className="px-3.5 py-3 text-right text-sm font-bold text-slate-900 dark:text-white"
                  >
                    Total à régler
                  </td>
                  <td className="px-3.5 py-3 text-right text-base font-bold text-[#269745] whitespace-nowrap">
                    {formatMGA(snapshot.totalFinalAmount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentNoticeModal;
