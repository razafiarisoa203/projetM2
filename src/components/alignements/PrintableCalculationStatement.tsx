// src/components/tariffs/PrintableCalculationStatement.tsx
//
// Décompte officiel imprimable (A4) — uniquement la partie « décompte »,
// sans menu, sans formulaire, sans reste de l'écran.
// Impression dans un iframe isolé : aucun conflit avec index.css, Tailwind, MUI,
// le layout ou le thème sombre de l'application.
// 100 % dynamique : tout vient du CalculationSnapshot (et de `meta` / `inputs`).

import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CalculationSnapshot } from '../../services/tariffs/engine/types';
import { formatMGA } from '../../services/tariffs/engine/calculators';

/* -------------------------------------------------------------------------- */
/*  Métadonnées optionnelles (à brancher sur le backend quand disponibles)     */
/* -------------------------------------------------------------------------- */
export interface StatementMeta {
  /** Ex. « REPOBLIKAN'I MADAGASIKARA » */
  republicLabel?: string;
  /** Ex. « Fitiavana – Tanindrazana – Fandrosoana » */
  republicMotto?: string;
  /** Ex. « Région Atsinanana » */
  regionLabel?: string;
  /** Logo / armoiries de la commune (URL ou data URI) */
  logoUrl?: string;
  /** Adresse, téléphone, email de la commune */
  communeAddress?: string;
  communeContact?: string;
  /** Identifiants fiscaux de la commune (NIF, STAT…) */
  taxIds?: string;
  /** Dossier / demandeur */
  dossierNumber?: string;
  applicantName?: string;
  applicantEmail?: string;
  applicantPhone?: string;
  applicantAddress?: string;
  parcelReference?: string;
  /** Édité par */
  issuedByName?: string;
  issuedByRole?: string;
  /** Lieu de signature, ex. « Fianarantsoa » */
  place?: string;
  /** URL ou texte encodé dans le QR de vérification (si vous ajoutez un QR) */
  verificationUrl?: string;
}

interface Props {
  snapshot: CalculationSnapshot;
  meta?: StatementMeta;
  /** Force le mode simulation. Par défaut : détecté via snapshotId contenant « SIMUL » */
  isSimulation?: boolean;
  /** Paramètres saisis (ex. { 'Longueur de façade': '25 ml' }) affichés dans le bloc « Données retenues » */
  inputs?: Record<string, string | number>;
}

/* -------------------------------------------------------------------------- */
/*  Montant en lettres (français)                                              */
/* -------------------------------------------------------------------------- */
const UNITS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'];
const TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];

function below100(n: number, final = false): string {
  if (n < 17) return UNITS[n];
  if (n < 20) return `dix-${UNITS[n - 10]}`;
  if (n < 70) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    return TENS[t] + (u === 1 ? ' et un' : u ? `-${UNITS[u]}` : '');
  }
  if (n < 80) return n === 71 ? 'soixante et onze' : `soixante-${below100(n - 60)}`;
  if (n === 80) return final ? 'quatre-vingts' : 'quatre-vingt';
  return `quatre-vingt-${below100(n - 80)}`;
}

function below1000(n: number, final = false): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h === 0) return below100(r, final);
  const hundreds = h === 1 ? 'cent' : `${UNITS[h]} cent${!r && final ? 's' : ''}`;
  return r ? `${hundreds} ${below100(r, final)}` : hundreds;
}

export function amountToFrenchWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return 'zéro';
  const billions = Math.floor(n / 1e9);
  const millions = Math.floor((n % 1e9) / 1e6);
  const thousands = Math.floor((n % 1e6) / 1e3);
  const rest = n % 1e3;
  const parts: string[] = [];
  if (billions) parts.push(`${below1000(billions)} milliard${billions > 1 ? 's' : ''}`);
  if (millions) parts.push(`${below1000(millions)} million${millions > 1 ? 's' : ''}`);
  if (thousands) parts.push(thousands === 1 ? 'mille' : `${below1000(thousands)} mille`);
  if (rest) parts.push(below1000(rest, true));
  return parts.join(' ');
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* -------------------------------------------------------------------------- */
/*  Styles (injectés une fois, uniquement pour l'impression)                   */
/* -------------------------------------------------------------------------- */
export const PRINT_CSS = `
@page { size: A4; margin: 0; }
html, body { margin: 0; padding: 0; background: #fff; }
* { -webkit-print-color-adjust: exact; print-color-adjust: exact; box-sizing: border-box; }

.ps-page {
  box-sizing: border-box;
  width: 210mm;
  min-height: 296mm;
  padding: 16mm 16mm 22mm;
  margin: 0 auto;
  background: #fff;
  color: #111827;
  font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
  font-size: 10pt;
  line-height: 1.45;
  position: relative;
}
.ps-serif { font-family: Georgia, 'Times New Roman', serif; }

/* En-tête officiel */
.ps-head { display: grid; grid-template-columns: 1fr auto 1fr; gap: 8mm; align-items: start; }
.ps-head-left { font-size: 8.5pt; text-align: center; }
.ps-head-left strong { display: block; font-size: 9.5pt; letter-spacing: .02em; }
.ps-head-center { text-align: center; }
.ps-head-center img { height: 20mm; width: auto; display: block; margin: 0 auto; }
.ps-head-right { font-size: 8.5pt; text-align: center; }
.ps-head-right strong { display: block; font-size: 9.5pt; }
.ps-rule { border: 0; border-top: 1.5pt solid #269745; margin: 5mm 0 0; }
.ps-rule-thin { border: 0; border-top: .5pt solid #269745; margin: 1mm 0 5mm; }

/* Titre */
.ps-title { text-align: center; margin: 2mm 0 6mm; }
.ps-title h1 { margin: 0; font-size: 18pt; letter-spacing: .04em; color: #269745; font-weight: 700; }
.ps-title p { margin: 1.5mm 0 0; font-size: 9pt; color: #4b5563; }

/* Bloc d'identification */
.ps-meta { display: grid; grid-template-columns: 1fr 1fr; border: .5pt solid #9ca3af; margin-bottom: 6mm; }
.ps-meta > div { padding: 2.2mm 3.5mm; border-bottom: .5pt solid #d1d5db; }
.ps-meta > div:nth-last-child(-n+2) { border-bottom: 0; }
.ps-meta > div:nth-child(odd) { border-right: .5pt solid #d1d5db; }
.ps-meta dt { font-size: 7.5pt; color: #6b7280; margin: 0; }
.ps-meta dd { margin: 0; font-size: 9.5pt; font-weight: 600; word-break: break-word; }

.ps-section-title { font-size: 10pt; font-weight: 700; margin: 0 0 2mm; color: #269745; }

/* Tableau */
.ps-table { width: 100%; border-collapse: collapse; margin-bottom: 4mm; }
.ps-table th {
  background: #269745; color: #fff; font-size: 8pt; font-weight: 600;
  text-align: left; padding: 2.2mm 3mm; border: .5pt solid #269745;
}
.ps-table td { padding: 2.6mm 3mm; border: .5pt solid #d1d5db; vertical-align: top; font-size: 9pt; }
.ps-table tr { break-inside: avoid; page-break-inside: avoid; }
.ps-table tbody tr:nth-child(even) td { background: #f9fafb; }
.ps-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ps-center { text-align: center; width: 9mm; }
.ps-label { font-weight: 600; }
.ps-ref { color: #6b7280; font-size: 8pt; font-style: italic; margin-top: .8mm; }
.ps-formula { font-family: 'Consolas', 'Courier New', monospace; font-size: 8.3pt; color: #374151; }
.ps-clamp { display: block; font-size: 7.5pt; color: #92400e; margin-top: .8mm; }
.ps-chip { display: inline-block; font-size: 7.5pt; padding: .4mm 2mm; border: .5pt solid #9ca3af; border-radius: 2mm; color: #374151; }

/* Totaux */
.ps-totals { margin-left: auto; width: 88mm; break-inside: avoid; page-break-inside: avoid; }
.ps-totals-row { display: flex; justify-content: space-between; padding: 1.8mm 3mm; font-size: 9.5pt; border-bottom: .5pt solid #e5e7eb; }
.ps-totals-exo { color: #269745; background: #f0fdf4; }
.ps-totals-grand {
  display: flex; justify-content: space-between; align-items: baseline;
  padding: 3mm; margin-top: 1.5mm; background: #269745; color: #fff;
  font-weight: 700; font-size: 12pt;
}
.ps-words { margin: 4mm 0 8mm; padding: 3mm 4mm; border-left: 2pt solid #269745; background: #f3f4f6; font-size: 9.5pt; break-inside: avoid; }

/* Mentions + signatures */
.ps-legal { font-size: 8.3pt; color: #374151; margin-bottom: 8mm; break-inside: avoid; }
.ps-legal p { margin: 0 0 1.5mm; }
.ps-sign { display: grid; grid-template-columns: 1fr 1fr; gap: 14mm; margin-top: 6mm; break-inside: avoid; page-break-inside: avoid; }
.ps-sign > div { text-align: center; font-size: 9pt; }
.ps-sign .ps-sign-space { height: 24mm; border-bottom: .5pt dotted #9ca3af; }
.ps-sign small { display: block; color: #6b7280; font-size: 7.5pt; }

/* Filigrane simulation */
.ps-watermark {
  position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
  pointer-events: none; z-index: 0;
}
.ps-watermark span {
  transform: rotate(-30deg); font-size: 64pt; font-weight: 800; letter-spacing: .15em;
  color: rgba(38, 151, 69, .07); white-space: nowrap;
}
.ps-content { position: relative; z-index: 1; }

/* Pied de page */
.ps-footer {
  position: absolute; left: 16mm; right: 16mm; bottom: 9mm;
  border-top: .5pt solid #9ca3af; padding-top: 2mm;
  display: flex; justify-content: space-between; gap: 6mm;
  font-size: 7.5pt; color: #6b7280;
}
`;

/* -------------------------------------------------------------------------- */
/*  Document                                                                   */
/* -------------------------------------------------------------------------- */
export const CalculationStatementDocument: React.FC<Props> = ({
  snapshot,
  meta = {},
  isSimulation,
  inputs,
}) => {
  const {
    communeName,
    serviceCode,
    gridVersion,
    regulatoryTitle,
    traces,
    subtotalAmount,
    exemptionDeduction,
    exemptionDetails,
    totalFinalAmount,
    isValid,
    snapshotId,
  } = snapshot;

  const simulation = isSimulation ?? /SIMUL/i.test(String(snapshotId));
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Indian/Antananarivo',
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Indian/Antananarivo',
  }).format(now);

  const republic = meta.republicLabel ?? "REPOBLIKAN'I MADAGASIKARA";
  const motto = meta.republicMotto ?? 'Fitiavana – Tanindrazana – Fandrosoana';

  const words = capitalize(amountToFrenchWords(totalFinalAmount));
  const hasExemption = !!exemptionDetails && exemptionDeduction > 0;

  const metaItems: Array<[string, string | undefined]> = [
    ['Service', serviceCode],
    ['Référence du décompte', String(snapshotId)],
    ['N° de dossier', meta.dossierNumber],
    ['Demandeur', meta.applicantName],
    ['Téléphone', meta.applicantPhone],
    ['Email', meta.applicantEmail],
    ['Adresse', meta.applicantAddress],
    ['Parcelle / Localisation', meta.parcelReference],
    ['Grille tarifaire appliquée', `Version ${gridVersion}`],
  ];
  const visibleMeta = metaItems.filter(([, v]) => v && v !== 'undefined');
  // Garde un nombre pair de cellules pour la grille 2 colonnes
  if (visibleMeta.length % 2 === 1) visibleMeta.push(['', '']);

  return (
    <div className="ps-page">
      {simulation && (
        <div className="ps-watermark" aria-hidden="true">
          <span>SIMULATION</span>
        </div>
      )}

      <div className="ps-content">
        {/* En-tête officiel */}
        <header>
          <div className="ps-head">
            <div className="ps-head-left ps-serif">
              <strong>{republic}</strong>
              {motto}
            </div>
            <div className="ps-head-center">
              {meta.logoUrl && <img src={meta.logoUrl} alt="" />}
            </div>
            <div className="ps-head-right ps-serif">
              {meta.regionLabel && <strong>{meta.regionLabel}</strong>}
              <strong>{communeName}</strong>
              {meta.communeAddress && <div>{meta.communeAddress}</div>}
              {meta.communeContact && <div>{meta.communeContact}</div>}
              {meta.taxIds && <div>{meta.taxIds}</div>}
            </div>
          </div>
          <hr className="ps-rule" />
          <hr className="ps-rule-thin" />
        </header>

        {/* Titre */}
        <div className="ps-title ps-serif">
          <h1>DÉCOMPTE DES FRAIS</h1>
          <p>
            Établi le {dateLabel} à {timeLabel}
          </p>
        </div>

        {/* Identification */}
        <dl className="ps-meta">
          {visibleMeta.map(([k, v], i) => (
            <div key={`${k}-${i}`}>
              <dt>{k || '\u00A0'}</dt>
              <dd>{v || '\u00A0'}</dd>
            </div>
          ))}
        </dl>

        {/* Données saisies (dynamiques) */}
        {inputs && Object.keys(inputs).length > 0 && (
          <div style={{ marginBottom: '5mm' }}>
            <p className="ps-section-title">Données retenues pour le calcul</p>
            <table className="ps-table" style={{ marginBottom: 0 }}>
              <tbody>
                {Object.entries(inputs).map(([k, v]) => (
                  <tr key={k}>
                    <td style={{ width: '55%' }}>{k}</td>
                    <td className="ps-num" style={{ fontWeight: 600 }}>
                      {v}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Détail des droits */}
        <p className="ps-section-title">Détail des droits et frais</p>
        <table className="ps-table">
          <thead>
            <tr>
              <th className="ps-center">N°</th>
              <th>Désignation</th>
              <th>Base de calcul</th>
              <th className="ps-num">Montant</th>
            </tr>
          </thead>
          <tbody>
            {traces.map((t, i) => (
              <tr key={i}>
                <td className="ps-center">{i + 1}</td>
                <td>
                  <div className="ps-label">{t.label}</div>
                  <div style={{ marginTop: '.8mm' }}>
                    <span className="ps-chip">{t.feeCategory}</span>
                  </div>
                  {t.regulatoryReference && <div className="ps-ref">Réf. : {t.regulatoryReference}</div>}
                </td>
                <td className="ps-formula">
                  {t.formulaExplained}
                  {t.clampedMinMax && <span className="ps-clamp">Montant ajusté par seuil légal</span>}
                </td>
                <td className="ps-num" style={{ fontWeight: 700 }}>
                  {formatMGA(t.finalAmount)}
                </td>
              </tr>
            ))}
            {traces.length === 0 && (
              <tr>
                <td colSpan={4} style={{ textAlign: 'center', padding: '8mm', color: '#6b7280' }}>
                  Aucune règle tarifaire applicable.
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Totaux */}
        <div className="ps-totals">
          <div className="ps-totals-row">
            <span>Sous-total brut</span>
            <strong>{formatMGA(subtotalAmount)}</strong>
          </div>
          {hasExemption && (
            <div className="ps-totals-row ps-totals-exo">
              <span>
                Exonération : {exemptionDetails!.label}
                <span style={{ display: 'block', fontSize: '7.5pt' }}>
                  {exemptionDetails!.reason} ({exemptionDetails!.regulatoryReference})
                </span>
              </span>
              <strong style={{ whiteSpace: 'nowrap' }}>− {formatMGA(exemptionDeduction)}</strong>
            </div>
          )}
          <div className="ps-totals-grand">
            <span>MONTANT TOTAL EXIGIBLE</span>
            <span>{formatMGA(totalFinalAmount)}</span>
          </div>
        </div>

        <div className="ps-words">
          Arrêté le présent décompte à la somme de : <strong>{words} ariary (Ar).</strong>
        </div>

        {/* Mentions */}
        <div className="ps-legal">
          <p>
            <strong>Fondement juridique :</strong> {regulatoryTitle}
          </p>
          {simulation ? (
            <p>
              <strong>Document de simulation :</strong> estimation à titre indicatif, sans valeur de quittance. Aucun
              paiement n’est enregistré.
            </p>
          ) : (
            <p>
              Les droits et frais ci-dessus sont établis conformément au cadre tarifaire communal en vigueur
              {isValid ? '.' : ' ; ce calcul n’a pas été certifié conforme.'}
            </p>
          )}
        </div>

        {/* Signatures */}
        <div className="ps-sign">
          <div>
            <div>Le demandeur</div>
            <div className="ps-sign-space" />
            <small>{meta.applicantName ?? '\u00A0'}</small>
          </div>
          <div>
            <div>
              {meta.place ? `${meta.place}, le ${dateLabel}` : `Le ${dateLabel}`}
              <br />
              <strong>{meta.issuedByRole ?? 'Le Maire'}</strong>
            </div>
            <div className="ps-sign-space" />
            <small>{meta.issuedByName ?? '\u00A0'}</small>
          </div>
        </div>
      </div>

      {/* Pied de page */}
      <footer className="ps-footer">
        <span>
          {communeName} — Décompte {String(snapshotId)}
        </span>
        <span>
          Imprimé le {dateLabel} à {timeLabel}
        </span>
      </footer>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  Impression via iframe isolé                                                */
/* -------------------------------------------------------------------------- */
export function printCalculationStatement(props: Props): void {
  const html = renderToStaticMarkup(<CalculationStatementDocument {...props} />);
  const title = `Decompte-${String(props.snapshot.snapshotId)}`;

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(
    `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title><style>${PRINT_CSS}</style></head><body>${html}</body></html>`,
  );
  doc.close();

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 500);
  };
  win.addEventListener('afterprint', cleanup);

  // Laisse le temps au navigateur d'appliquer le CSS et de charger le logo éventuel
  const images = Array.from(doc.images);
  const ready = Promise.all(
    images.map((img) => (img.complete ? Promise.resolve() : new Promise<void>((r) => { img.onload = img.onerror = () => r(); }))),
  );
  ready.then(() => {
    setTimeout(() => {
      win.focus();
      win.print();
    }, 150);
  });
}

/** Hook pratique : renvoie une fonction qui imprime le décompte donné. */
export function usePrintStatement() {
  return React.useCallback((props: Props) => printCalculationStatement(props), []);
}