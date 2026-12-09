// src/services/tariffs/engine/evaluator.ts
import {
  ExternalDossierData,
  TariffGrid,
  CalculationSnapshot,
  RuleCalculationTrace,
  EvaluationDiagnostic,
  ExemptionRule,
} from './types';
import { calculateRule, matchesCondition, formatMGA } from './calculators';

export interface EvaluationOptions {
  ignoreValidityDates?: boolean;     // Utilisé pour les simulations administrateur
  allowDraftGrids?: boolean;         // Utilisé dans le simulateur de test
  calculatedBy?: string;             // Nom de l'agent ou "Système"
}

/**
 * Moteur universel d'évaluation tarifaire
 * Produit un résultat complet avec décomposition pas à pas et snapshot immuable.
 */
export function evaluateTariffGrid(
  grid: TariffGrid | null | undefined,
  dossier: ExternalDossierData,
  options: EvaluationOptions = {}
): CalculationSnapshot {
  const calculatedAt = new Date().toISOString();
  const dossierId = dossier.dossierId || 'SIMULATION';
  const dossierReference = dossier.dossierReference || dossierId;
  const snapshotId = `SNAP-${dossierId}-${Date.now()}`;

  const diagnostics: EvaluationDiagnostic[] = [];

  // 1. Contrôle de présence de la grille
  if (!grid) {
    diagnostics.push({
      code: 'NO_GRID_FOUND',
      severity: 'ERROR',
      message: `Aucune grille tarifaire trouvée pour la commune [${dossier.communeName || dossier.communeId}] et le service [${dossier.serviceCode}].`,
    });

    return createEmptySnapshot(snapshotId, dossier, calculatedAt, diagnostics, options);
  }

  // 2. Contrôle du statut de la grille
  if (!options.allowDraftGrids && grid.status !== 'PUBLISHED') {
    diagnostics.push({
      code: 'GRID_NOT_PUBLISHED',
      severity: 'ERROR',
      message: `La grille tarifaire N° ${grid.id} (version ${grid.version}) est au statut "${grid.status}". Seule une grille validée et publiée peut être appliquée.`,
    });

    return createEmptySnapshot(snapshotId, dossier, calculatedAt, diagnostics, options, grid);
  }

  // 3. Contrôle des dates de validité
  const dateApplication = dossier.dateApplication || new Date().toISOString().slice(0, 10);
  if (!options.ignoreValidityDates) {
    if (grid.validFrom && dateApplication < grid.validFrom) {
      diagnostics.push({
        code: 'GRID_EXPIRED',
        severity: 'ERROR',
        message: `La grille tarifaire n'est pas encore en vigueur à la date du dossier (${dateApplication}). Début de validité : ${grid.validFrom}.`,
      });
      return createEmptySnapshot(snapshotId, dossier, calculatedAt, diagnostics, options, grid);
    }

    if (grid.validTo && dateApplication > grid.validTo) {
      diagnostics.push({
        code: 'GRID_EXPIRED',
        severity: 'ERROR',
        message: `La grille tarifaire a expiré le ${grid.validTo}. Date du dossier : ${dateApplication}.`,
      });
      return createEmptySnapshot(snapshotId, dossier, calculatedAt, diagnostics, options, grid);
    }
  }

  // 4. Évaluation des règles tarifaires applicables
  const traces: RuleCalculationTrace[] = [];
  const sortedRules = [...(grid.rules || [])].sort((a, b) => a.order - b.order);

  for (const rule of sortedRules) {
    try {
      const trace = calculateRule(rule, dossier);
      if (trace) {
        traces.push(trace);
      }
    } catch (err: any) {
      diagnostics.push({
        code: 'CALCULATION_ERROR',
        severity: 'WARNING',
        message: `Erreur lors du calcul de la règle [${rule.code}] : ${err?.message || 'Erreur inconnue'}.`,
      });
    }
  }

  // 5. Contrôle si aucune règle n'a correspondu
  if (traces.length === 0) {
    diagnostics.push({
      code: 'NO_RULES_MATCHED',
      severity: 'WARNING',
      message: "Aucune règle tarifaire ne correspond aux caractéristiques du dossier (critères et conditions non remplis).",
    });
  }

  // 6. Calcul du sous-total cumulatif (Mode L : Calcul combiné)
  let subtotalAmount = 0;
  for (const trace of traces) {
    subtotalAmount += trace.finalAmount;
  }

  // 7. Traitement des exonérations et réductions (Mode O)
  let exemptionDeduction = 0;
  let exemptionDetails: CalculationSnapshot['exemptionDetails'] = undefined;

  if (dossier.exemptionClaim && grid.exemptions && grid.exemptions.length > 0) {
    const claim = dossier.exemptionClaim;
    const matchingExemption = grid.exemptions.find(
      (e) => e.code.toLowerCase() === claim.exemptionCode.toLowerCase()
    );

    if (matchingExemption) {
      // Vérification des conditions d'éligibilité de l'exonération
      let conditionsMet = true;
      if (matchingExemption.conditions && matchingExemption.conditions.length > 0) {
        conditionsMet = matchingExemption.conditions.every((c) => matchesCondition(dossier, c));
      }

      if (!conditionsMet) {
        diagnostics.push({
          code: 'CALCULATION_ERROR',
          severity: 'WARNING',
          message: `Les conditions d'éligibilité pour l'exonération [${matchingExemption.label}] ne sont pas satisfaites.`,
        });
      } else if (matchingExemption.requiredJustification && (!claim.reason || claim.reason.trim().length === 0)) {
        diagnostics.push({
          code: 'MISSING_DATA',
          severity: 'WARNING',
          message: `Le motif d'exonération est obligatoire pour bénéficier de [${matchingExemption.label}].`,
          field: 'exemptionClaim.reason',
        });
      } else {
        // Application de l'exonération
        if (matchingExemption.discountType === 'FULL') {
          exemptionDeduction = subtotalAmount;
        } else if (matchingExemption.discountType === 'PERCENTAGE') {
          exemptionDeduction = Math.round((subtotalAmount * matchingExemption.discountValue) / 100);
        } else if (matchingExemption.discountType === 'FIXED_AMOUNT') {
          exemptionDeduction = Math.min(subtotalAmount, matchingExemption.discountValue);
        }

        exemptionDetails = {
          code: matchingExemption.code,
          label: matchingExemption.label,
          discountType: matchingExemption.discountType,
          discountValue: matchingExemption.discountValue,
          reason: claim.reason,
          regulatoryReference: matchingExemption.regulatoryReference,
        };
      }
    }
  }

  // 8. Calcul du montant final après exonération
  let totalFinalAmount = Math.max(0, subtotalAmount - exemptionDeduction);

  // 9. Bornage global Min / Max au niveau de la grille (Mode N)
  if (grid.minTotalAmount !== undefined && totalFinalAmount < grid.minTotalAmount) {
    totalFinalAmount = grid.minTotalAmount;
    diagnostics.push({
      code: 'SUCCESS',
      severity: 'INFO',
      message: `Le montant total a été ajusté au plancher global minimum de ${formatMGA(grid.minTotalAmount)}.`,
    });
  }

  if (grid.maxTotalAmount !== undefined && totalFinalAmount > grid.maxTotalAmount) {
    totalFinalAmount = grid.maxTotalAmount;
    diagnostics.push({
      code: 'SUCCESS',
      severity: 'INFO',
      message: `Le montant total a été plafonné au montant global maximum de ${formatMGA(grid.maxTotalAmount)}.`,
    });
  }

  const hasBlockingError = diagnostics.some((d) => d.severity === 'ERROR');

  return {
    snapshotId,
    dossierId,
    dossierReference,
    communeId: grid.communeId,
    communeName: grid.communeName,
    serviceCode: grid.serviceCode,
    gridId: grid.id,
    gridVersion: grid.version,
    regulatoryTitle: grid.regulatoryTitle,
    calculatedAt,
    calculatedBy: options.calculatedBy || 'Moteur de calcul',
    inputDataSnapshot: JSON.parse(JSON.stringify(dossier)),
    traces,
    subtotalAmount: Math.round(subtotalAmount),
    exemptionDeduction: Math.round(exemptionDeduction),
    exemptionDetails,
    totalFinalAmount: Math.round(totalFinalAmount),
    currency: 'MGA',
    diagnostics,
    isValid: !hasBlockingError,
    isLocked: false,
  };
}

function createEmptySnapshot(
  snapshotId: string,
  dossier: ExternalDossierData,
  calculatedAt: string,
  diagnostics: EvaluationDiagnostic[],
  options: EvaluationOptions,
  grid?: TariffGrid
): CalculationSnapshot {
  return {
    snapshotId,
    dossierId: dossier.dossierId || 'SIMULATION',
    dossierReference: dossier.dossierReference || dossier.dossierId || 'SIMULATION',
    communeId: grid?.communeId ?? dossier.communeId ?? 'INCONNU',
    communeName: grid?.communeName ?? dossier.communeName ?? 'Non spécifiée',
    serviceCode: grid?.serviceCode ?? dossier.serviceCode ?? 'INCONNU',
    gridId: grid?.id ?? 'NONE',
    gridVersion: grid?.version ?? 0,
    regulatoryTitle: grid?.regulatoryTitle ?? 'Aucune grille applicable',
    calculatedAt,
    calculatedBy: options.calculatedBy || 'Moteur de calcul',
    inputDataSnapshot: JSON.parse(JSON.stringify(dossier)),
    traces: [],
    subtotalAmount: 0,
    exemptionDeduction: 0,
    totalFinalAmount: 0,
    currency: 'MGA',
    diagnostics,
    isValid: false,
    isLocked: false,
  };
}
