// src/services/tariffs/engine/calculators.ts
import {
  ExternalDossierData,
  TariffRule,
  TariffCondition,
  TariffTier,
  RuleCalculationTrace,
} from './types';

/**
 * Récupère une valeur imbriquée dans un objet par notation pointée (ex: "measurements.surfaceTerrain")
 */
export function getNestedValue(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  const parts = path.split('.');
  let current = obj;
  for (const part of parts) {
    if (current == null) return undefined;
    current = current[part];
  }
  return current;
}

/**
 * Évalue une condition booléenne sur un dossier
 */
export function matchesCondition(dossier: ExternalDossierData, condition: TariffCondition): boolean {
  const actualValue = getNestedValue(dossier, condition.field);

  switch (condition.operator) {
    case 'EQUALS':
      return String(actualValue ?? '').toLowerCase() === String(condition.value ?? '').toLowerCase();
    case 'NOT_EQUALS':
      return String(actualValue ?? '').toLowerCase() !== String(condition.value ?? '').toLowerCase();
    case 'IN': {
      if (!Array.isArray(condition.value)) return false;
      const target = String(actualValue ?? '').toLowerCase();
      return condition.value.some((v) => String(v).toLowerCase() === target);
    }
    case 'NOT_IN': {
      if (!Array.isArray(condition.value)) return true;
      const target = String(actualValue ?? '').toLowerCase();
      return !condition.value.some((v) => String(v).toLowerCase() === target);
    }
    case 'GREATER_THAN':
      return Number(actualValue) > Number(condition.value);
    case 'GREATER_OR_EQUAL':
      return Number(actualValue) >= Number(condition.value);
    case 'LESS_THAN':
      return Number(actualValue) < Number(condition.value);
    case 'LESS_OR_EQUAL':
      return Number(actualValue) <= Number(condition.value);
    default:
      return false;
  }
}

/**
 * Formate un montant en Ariary avec séparateurs de milliers
 */
export function formatMGA(amount: number): string {
  const rounded = Math.round(amount);
  return `${new Intl.NumberFormat('fr-FR').format(rounded)} Ar`;
}

/**
 * Calculateur pour chaque règle tarifaire individuelle
 */
export function calculateRule(
  rule: TariffRule,
  dossier: ExternalDossierData
): RuleCalculationTrace | null {
  // 1. Vérification des conditions préalables (Mode M : Calcul conditionnel)
  if (rule.conditions && rule.conditions.length > 0) {
    const allMet = rule.conditions.every((c) => matchesCondition(dossier, c));
    if (!allMet) {
      return null; // La règle ne s'applique pas au dossier
    }
  }

  let appliedValue = 1;
  let rateUsed = rule.baseRate || 0;
  let rawAmount = 0;
  let formulaExplained = '';
  const unit = rule.unit || 'dossier';

  switch (rule.mode) {
    // === MODE A : MONTANT FIXE ===
    case 'FIXED_AMOUNT': {
      appliedValue = 1;
      rateUsed = rule.baseRate ?? 0;
      rawAmount = rateUsed;
      formulaExplained = `Forfait fixe officiel : ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE B : CALCUL PAR UNITÉ ===
    case 'UNIT': {
      appliedValue = dossier.measurements?.nombreDocuments ?? 1;
      rateUsed = rule.baseRate ?? 0;
      rawAmount = appliedValue * rateUsed;
      formulaExplained = `${appliedValue} ${unit} × ${formatMGA(rateUsed)} = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE C : SELON LA SUPERFICIE (m²) ===
    case 'SURFACE': {
      // Priorité : surface plancher projet > surface construite totale > surface terrain
      appliedValue =
        dossier.measurements?.surfacePlancherProjet ??
        dossier.measurements?.surfaceConstruiteTotale ??
        dossier.measurements?.surfaceTerrain ??
        0;

      if (rule.roundUpToFraction) {
        appliedValue = Math.ceil(appliedValue);
      }

      // Si des tranches sont définies pour la superficie
      if (rule.tiers && rule.tiers.length > 0) {
        const matchingTier = findMatchingTier(rule.tiers, appliedValue);
        if (matchingTier) {
          rateUsed = matchingTier.rate;
          if (matchingTier.isFixed) {
            rawAmount = matchingTier.rate;
            formulaExplained = `Superficie (${appliedValue} m²) dans tranche [${matchingTier.min} - ${matchingTier.max ?? '∞'}] (Forfait) = ${formatMGA(rawAmount)}`;
          } else {
            rawAmount = appliedValue * matchingTier.rate;
            formulaExplained = `Superficie (${appliedValue} m²) × ${formatMGA(matchingTier.rate)}/m² = ${formatMGA(rawAmount)}`;
          }
        } else {
          rateUsed = rule.baseRate ?? 0;
          rawAmount = appliedValue * rateUsed;
          formulaExplained = `${appliedValue} m² × ${formatMGA(rateUsed)}/m² = ${formatMGA(rawAmount)}`;
        }
      } else {
        rateUsed = rule.baseRate ?? 0;
        rawAmount = appliedValue * rateUsed;
        formulaExplained = `${appliedValue} m² × ${formatMGA(rateUsed)}/m² = ${formatMGA(rawAmount)}`;
      }
      break;
    }

    // === MODE D : SELON LA LONGUEUR (mètre linéaire) ===
    case 'LENGTH': {
      appliedValue = dossier.measurements?.longueurLineaire ?? 0;
      if (rule.roundUpToFraction) {
        appliedValue = Math.ceil(appliedValue);
      }
      rateUsed = rule.baseRate ?? 0;
      rawAmount = appliedValue * rateUsed;
      formulaExplained = `${appliedValue} ml × ${formatMGA(rateUsed)}/ml = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE E : SELON LA DURÉE (jours, mois) ===
    case 'DURATION': {
      const isDays = unit.toLowerCase().includes('jour');
      appliedValue = isDays
        ? dossier.measurements?.dureeJours ?? 1
        : dossier.measurements?.dureeMois ?? 1;

      if (rule.roundUpToFraction) {
        appliedValue = Math.ceil(appliedValue);
      }
      rateUsed = rule.baseRate ?? 0;
      rawAmount = appliedValue * rateUsed;
      formulaExplained = `${appliedValue} ${unit} × ${formatMGA(rateUsed)}/${unit} = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE F : SELON LA QUANTITÉ (m³, volume, etc.) ===
    case 'QUANTITY': {
      appliedValue =
        dossier.measurements?.volumeRemblai ??
        dossier.measurements?.quantiteGenerale ??
        0;

      if (rule.roundUpToFraction) {
        appliedValue = Math.ceil(appliedValue);
      }
      rateUsed = rule.baseRate ?? 0;
      rawAmount = appliedValue * rateUsed;
      formulaExplained = `${appliedValue} ${unit} × ${formatMGA(rateUsed)}/${unit} = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE G : PAR TRANCHE SIMPLE ===
    case 'TIERED_FLAT': {
      const baseMeasure =
        dossier.measurements?.surfacePlancherProjet ??
        dossier.measurements?.surfaceTerrain ??
        dossier.measurements?.longueurLineaire ??
        0;

      appliedValue = baseMeasure;
      const tier = findMatchingTier(rule.tiers || [], appliedValue);
      if (tier) {
        rateUsed = tier.rate;
        if (tier.isFixed) {
          rawAmount = tier.rate;
          formulaExplained = `Valeur (${appliedValue}) dans tranche [${tier.min} - ${tier.max ?? '∞'}] = Forfait ${formatMGA(rawAmount)}`;
        } else {
          rawAmount = appliedValue * tier.rate;
          formulaExplained = `Valeur (${appliedValue}) dans tranche [${tier.min} - ${tier.max ?? '∞'}] : ${appliedValue} × ${formatMGA(tier.rate)} = ${formatMGA(rawAmount)}`;
        }
      } else {
        rateUsed = rule.baseRate ?? 0;
        rawAmount = rateUsed;
        formulaExplained = `Valeur hors tranches : Tarif de repli = ${formatMGA(rawAmount)}`;
      }
      break;
    }

    // === MODE H : EN POURCENTAGE (%) ===
    case 'PERCENTAGE': {
      const baseFieldName = rule.percentageBaseField || 'declaredEstimatedCost';
      const baseValue = Number(getNestedValue(dossier, baseFieldName) ?? dossier.declaredEstimatedCost ?? 0);
      appliedValue = baseValue;
      const ratePct = rule.percentageRate ?? (rule.baseRate ? rule.baseRate : 1);
      rateUsed = ratePct;
      rawAmount = (baseValue * ratePct) / 100;
      formulaExplained = `Base estimative (${formatMGA(baseValue)}) × ${ratePct}% = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE I : CALCUL PROGRESSIF PAR TRANCHES CUMULATIVES ===
    case 'PROGRESSIVE_BRACKETS': {
      const baseValue =
        dossier.measurements?.surfacePlancherProjet ??
        dossier.measurements?.surfaceTerrain ??
        dossier.declaredEstimatedCost ??
        0;

      appliedValue = baseValue;
      const { total, breakdown } = calculateProgressive(rule.tiers || [], baseValue);
      rawAmount = total;
      rateUsed = rule.baseRate ?? 0;
      formulaExplained = `Barème progressif cumulatif sur ${appliedValue} : ${breakdown.join(' + ')} = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE J : SELON LA CATÉGORIE (zonage, type d'affectation) ===
    case 'CATEGORY': {
      const catField = rule.categoryField || 'categories.typeAffectation';
      const actualCat = String(getNestedValue(dossier, catField) ?? 'Standard');
      appliedValue = 1;
      
      const rates = rule.categoryRates || {};
      // Recherche insensible à la casse
      const matchedKey = Object.keys(rates).find(
        (k) => k.toLowerCase() === actualCat.toLowerCase()
      );

      rateUsed = matchedKey ? rates[matchedKey] : rule.baseRate ?? 0;
      rawAmount = rateUsed;
      formulaExplained = `Catégorie [${actualCat}] : Tarif correspondant = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE K : SELON LE NOMBRE DE NIVEAUX / ÉTAGES ===
    case 'FLOORS_LEVELS': {
      const levels = Math.max(1, dossier.measurements?.nombreNiveaux ?? 1);
      appliedValue = levels;
      const baseLevels = rule.baseLevelCount ?? 1;
      const baseAmount = rule.baseRate ?? 0;
      const extraRate = rule.extraLevelRate ?? 0;

      if (rule.levelMultipliers && rule.levelMultipliers[levels] !== undefined) {
        rawAmount = rule.levelMultipliers[levels];
        rateUsed = rawAmount;
        formulaExplained = `Barème spécifique pour ${levels} niveau(x) = ${formatMGA(rawAmount)}`;
      } else {
        const extraLevels = Math.max(0, levels - baseLevels);
        rawAmount = baseAmount + extraLevels * extraRate;
        rateUsed = extraRate;
        formulaExplained = `Base (${baseLevels} niveau(x)) ${formatMGA(baseAmount)} + ${extraLevels} niveau(x) suppl. × ${formatMGA(extraRate)} = ${formatMGA(rawAmount)}`;
      }
      break;
    }

    // === MODE M : CONDITIONNEL (Évalué au début, tarif appliqué) ===
    case 'CONDITIONAL': {
      appliedValue = 1;
      rateUsed = rule.baseRate ?? 0;
      rawAmount = rateUsed;
      formulaExplained = `Condition validée : Tarif spécifique appliqué = ${formatMGA(rawAmount)}`;
      break;
    }

    // === MODE P : FORMULE OU RÈGLES SPÉCIALES ===
    case 'CUSTOM_FORMULA':
    default: {
      appliedValue = 1;
      rateUsed = rule.baseRate ?? 0;
      rawAmount = rateUsed;
      formulaExplained = `Tarification réglementaire : ${formatMGA(rawAmount)}`;
      break;
    }
  }

  // === MODE N : BORNAGE MINIMUM ET MAXIMUM PAR RÈGLE ===
  let clampedMinMax = false;
  let finalAmount = rawAmount;

  if (rule.minAmount !== undefined && finalAmount < rule.minAmount) {
    finalAmount = rule.minAmount;
    clampedMinMax = true;
    formulaExplained += ` (Ajusté au montant minimum légal de ${formatMGA(rule.minAmount)})`;
  }

  if (rule.maxAmount !== undefined && finalAmount > rule.maxAmount) {
    finalAmount = rule.maxAmount;
    clampedMinMax = true;
    formulaExplained += ` (Plafonné au montant maximum légal de ${formatMGA(rule.maxAmount)})`;
  }

  return {
    ruleId: rule.id,
    ruleCode: rule.code,
    label: rule.label,
    feeCategory: rule.feeCategory,
    mode: rule.mode,
    appliedValue,
    unit,
    rateUsed,
    formulaExplained,
    rawAmount: Math.round(rawAmount),
    clampedMinMax,
    finalAmount: Math.round(finalAmount),
    regulatoryReference: rule.regulatoryReference,
  };
}

/**
 * Trouve la tranche correspondante dans un barème simple
 */
function findMatchingTier(tiers: TariffTier[], value: number): TariffTier | null {
  for (const tier of tiers) {
    const isAboveMin = value >= tier.min;
    const isBelowMax = tier.max === null || value <= tier.max;
    if (isAboveMin && isBelowMax) {
      return tier;
    }
  }
  return null;
}

/**
 * Calcule un barème progressif cumulatif par tranches (Mode I)
 */
function calculateProgressive(
  tiers: TariffTier[],
  value: number
): { total: number; breakdown: string[] } {
  let total = 0;
  const breakdown: string[] = [];

  const sortedTiers = [...tiers].sort((a, b) => a.min - b.min);

  for (const tier of sortedTiers) {
    if (value <= tier.min) continue;

    const upper = tier.max !== null ? Math.min(value, tier.max) : value;
    const slice = upper - tier.min;

    if (slice > 0) {
      const sliceCost = tier.isFixed ? tier.rate : slice * tier.rate;
      total += sliceCost;
      breakdown.push(
        tier.isFixed
          ? `[${tier.min}-${tier.max ?? '∞'}]: Forfait ${formatMGA(tier.rate)}`
          : `[${tier.min}-${tier.max ?? '∞'}]: ${slice} × ${formatMGA(tier.rate)} = ${formatMGA(sliceCost)}`
      );
    }
  }

  return { total, breakdown };
}
