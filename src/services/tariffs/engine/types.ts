// src/services/tariffs/engine/types.ts
/**
 * Types et interfaces pour le Moteur Universel de Calcul Tarifaire (MATAC)
 * Supporte l'ensemble des 16 modes de calcul (A à P).
 */

export type CalculationMode =
  | 'FIXED_AMOUNT'          // A: Montant fixe
  | 'UNIT'                  // B: Calcul par unité
  | 'SURFACE'               // C: Selon la superficie (m²)
  | 'LENGTH'                // D: Selon la longueur (mètre linéaire)
  | 'DURATION'              // E: Selon la durée (jours, mois, ans)
  | 'QUANTITY'              // F: Selon la quantité (m³, tonnes, etc.)
  | 'TIERED_FLAT'           // G: Calcul par tranche simple (forfait ou unitaire)
  | 'PERCENTAGE'            // H: Calcul en pourcentage sur une base définie
  | 'PROGRESSIVE_BRACKETS'  // I: Calcul progressif cumulatif par tranches
  | 'CATEGORY'              // J: Calcul selon une catégorie (matrice zone/type)
  | 'FLOORS_LEVELS'         // K: Calcul selon le nombre de niveaux / étages
  | 'COMBINED'              // L: Calcul combiné
  | 'CONDITIONAL'           // M: Calcul conditionnel
  | 'CUSTOM_FORMULA';       // P: Calcul par formule ou règles avancées

export type GridStatus = 'DRAFT' | 'PENDING_VALIDATION' | 'PUBLISHED' | 'ARCHIVED';

export type ConditionOperator =
  | 'EQUALS'
  | 'NOT_EQUALS'
  | 'IN'
  | 'NOT_IN'
  | 'GREATER_THAN'
  | 'GREATER_OR_EQUAL'
  | 'LESS_THAN'
  | 'LESS_OR_EQUAL';

export interface TariffCondition {
  field: string;               // ex: "categories.zoneImplantation", "measurements.surfacePlancherProjet"
  operator: ConditionOperator;
  value: any;                  // Valeur cible ou tableau de valeurs pour IN
}

export interface TariffTier {
  min: number;                 // Borne inférieure (incluse)
  max: number | null;          // Borne supérieure (excluse ou infinie si null)
  rate: number;                // Montant forfaitaire ou taux unitaire
  isFixed: boolean;            // true = forfait pour toute la tranche, false = taux multiplié par la valeur
  label?: string;              // ex: "De 0 à 100 m²"
}

export interface TariffRule {
  id: string;
  code: string;                      // Identifiant unique de la règle (ex: "DROIT_VOIRIE_FIXE")
  label: string;                     // Libellé officiel
  feeCategory: string;               // Catégorie de frais (ex: "Frais de dossier", "Redevance voirie")
  mode: CalculationMode;
  order: number;                     // Ordre de priorité / calcul
  isCumulative: boolean;             // Si true, s'additionne aux autres règles applicables
  regulatoryReference: string;       // Référence du texte officiel (Délibération communale N° ...)
  description?: string;

  // Paramètres selon le mode
  baseRate?: number;                 // Taux ou montant fixe de base
  unit?: string;                     // "dossier", "m2", "ml", "jour", "étage", "m3", etc.
  
  // Mode G & I: Tranches
  tiers?: TariffTier[];

  // Mode H: Pourcentage
  percentageRate?: number;           // Pourcentage à appliquer (ex: 1.5 pour 1.5%)
  percentageBaseField?: string;      // Champ servant de base (ex: "declaredEstimatedCost")

  // Mode J: Catégories
  categoryField?: string;            // ex: "categories.typeAffectation" ou "categories.zoneImplantation"
  categoryRates?: Record<string, number>; // Mapping catégorie -> montant ou taux

  // Mode K: Niveaux & Étages
  baseLevelCount?: number;           // Nombre de niveaux inclus dans le forfait (ex: 1 pour RDC)
  extraLevelRate?: number;           // Coût par niveau supplémentaire
  levelMultipliers?: Record<number, number>; // Ou barème spécifique par niveau (RDC, R+1, etc.)

  // Mode M: Conditions
  conditions?: TariffCondition[];

  // Mode N: Bornage Min / Max sur cette règle
  minAmount?: number;
  maxAmount?: number;

  // Mode P: Arrondi fraction entamée
  roundUpToFraction?: boolean;       // Si true, arrondit au supérieur (ex: 1.2 jour -> 2 jours)
}

export interface ExemptionRule {
  id: string;
  code: string;
  label: string;
  discountType: 'PERCENTAGE' | 'FIXED_AMOUNT' | 'FULL';
  discountValue: number;             // ex: 100 pour 100%, ou 50000 Ar
  requiredJustification: boolean;    // Motif obligatoire et pièce justificative requise
  conditions?: TariffCondition[];
  regulatoryReference: string;
  description?: string;
}

export interface TariffGrid {
  id: string;
  communeId: string | number;
  communeName: string;
  serviceCode: 'ALIGNEMENT' | 'PERMIS_CONSTRUIRE' | 'PERMIS_REMBLAI' | string;
  serviceName: string;
  version: number;
  status: GridStatus;
  validFrom: string;                 // Date YYYY-MM-DD
  validTo?: string | null;           // Date YYYY-MM-DD ou null si indéterminé
  rules: TariffRule[];
  exemptions: ExemptionRule[];
  regulatoryTitle: string;           // ex: "Arrêté municipal N° 2024-045"
  deliberationDate?: string;         // Date de la délibération communale (YYYY-MM-DD)
  minTotalAmount?: number;           // Montant minimum global pour le dossier
  maxTotalAmount?: number;           // Montant plafond global
  createdAt: string;
  createdBy: string;
  validatedAt?: string;
  validatedBy?: string;
  comments?: string;
}

// --- CONTRAT D'ENTRÉE NORMALISÉ DEPUIS LES FORMULAIRES EXTERNES ---

export interface ExternalDossierData {
  dossierId: string;
  dossierReference?: string;
  communeId: string | number;
  communeName?: string;
  serviceCode: string;
  dateApplication?: string;          // Date prise en compte pour la validité (défaut = aujourd'hui)

  // Mesures physiques quantifiables
  measurements?: {
    surfaceTerrain?: number;         // m²
    surfacePlancherProjet?: number;  // m²
    surfacePlancherExistant?: number;// m²
    surfaceConstruiteTotale?: number;// m²
    longueurLineaire?: number;       // ml
    nombreNiveaux?: number;          // Nb d'étages
    hauteurProjet?: number;          // mètres
    volumeRemblai?: number;          // m³
    dureeJours?: number;             // jours
    dureeMois?: number;              // mois
    nombreDocuments?: number;        // unités
    quantiteGenerale?: number;       // quantité personnalisée
  };

  // Caractéristiques qualitatives / catégorielles
  categories?: {
    zoneImplantation?: string;       // ex: "Urbain Centre", "Périurbain", "Zone Rurale", "Zone Résidentielle"
    natureTravaux?: string;          // ex: "Construction neuve", "Clôture", "Réhabilitation"
    typeAffectation?: string;        // ex: "Habitation", "Commercial", "Industriel", "Service Public"
    typeTerrain?: string;            // ex: "Titre", "Cadastre", "Domaine public"
    usageTerrain?: string;
    typeDemandeur?: string;          // ex: "Particulier", "Société commerciale", "Association", "Organisme public"
    [key: string]: any;
  };

  // Demande d'exonération
  exemptionClaim?: {
    exemptionCode: string;
    reason: string;
    justificationDocumentRef?: string;
  };

  // Base financière déclarée
  declaredEstimatedCost?: number;    // Montant estimatif des travaux en Ariary
}

// --- DÉTAIL DU CALCUL ET SNAPSHOT IMMUABLE ---

export interface RuleCalculationTrace {
  ruleId: string;
  ruleCode: string;
  label: string;
  feeCategory: string;
  mode: CalculationMode;
  appliedValue: number;              // Quantité ou mesure utilisée (ex: 150 m²)
  unit?: string;
  rateUsed: number;                  // Taux unitaire ou montant de base
  formulaExplained: string;          // Explication lisible (ex: "150 m² × 2 000 Ar = 300 000 Ar")
  rawAmount: number;
  clampedMinMax?: boolean;
  finalAmount: number;
  regulatoryReference: string;
}

export type EvaluationDiagnosticSeverity = 'INFO' | 'WARNING' | 'ERROR';

export interface EvaluationDiagnostic {
  code:
    | 'SUCCESS'
    | 'NO_GRID_FOUND'
    | 'GRID_EXPIRED'
    | 'GRID_NOT_PUBLISHED'
    | 'NO_RULES_MATCHED'
    | 'MISSING_DATA'
    | 'INCOMPATIBLE_RULES'
    | 'CALCULATION_ERROR';
  severity: EvaluationDiagnosticSeverity;
  message: string;
  field?: string;
}

export interface CalculationSnapshot {
  snapshotId: string;
  dossierId: string;
  dossierReference: string;
  communeId: string | number;
  communeName: string;
  serviceCode: string;
  gridId: string;
  gridVersion: number;
  regulatoryTitle: string;
  calculatedAt: string;
  calculatedBy?: string;

  inputDataSnapshot: ExternalDossierData;
  traces: RuleCalculationTrace[];

  subtotalAmount: number;
  exemptionDeduction: number;
  exemptionDetails?: {
    code: string;
    label: string;
    discountType: string;
    discountValue: number;
    reason: string;
    regulatoryReference: string;
  };
  totalFinalAmount: number;
  currency: 'MGA';
  
  diagnostics: EvaluationDiagnostic[];
  isValid: boolean;
  isLocked: boolean;
}

// --- PAIEMENTS & QUITTANCES ---

export type PaymentMethod = 'MOBILE_MONEY' | 'TREASURY_CASH';

export type PaymentStatus =
  | 'INITIATED'
  | 'PENDING'
  | 'TO_VERIFY'
  | 'PAID'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'FAILED';

export interface PaymentAuditEntry {
  timestamp: string;
  action: string;
  actor: string;
  details: string;
}

export interface PaymentTransaction {
  transactionId: string;
  snapshotId: string;
  dossierId: string;
  dossierReference: string;
  communeId: string | number;
  communeName?: string;
  serviceCode?: 'ALIGNEMENT' | 'PERMIS_CONSTRUIRE' | 'PERMIS_REMBLAI' | string;
  serviceName?: string;
  citizenId?: string | number;
  citizenName?: string;
  citizenEmail?: string;
  amount: number;
  currency: 'MGA';
  method: PaymentMethod;
  status: PaymentStatus;
  createdAt?: string;
  paidAt?: string;
  mobileMoneyDetails?: {
    provider: 'MVola' | 'OrangeMoney' | 'AirtelMoney';
    phoneNumber: string;
    externalReference: string;
    initiatedAt: string;
    confirmedAt?: string;
    callbackPayload?: any;
  };
  treasuryDetails?: {
    quittanceNumber: string;
    quittanceDate: string;
    receiptFileUrl?: string;
    depositedAt?: string;
    verifiedAt?: string;
    verifiedBy?: string;
    rejectionReason?: string;
  };
  auditTrail: PaymentAuditEntry[];
}
