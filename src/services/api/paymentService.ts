import axiosConfig from "./axios.config";

export type PaymentCategory = "TERRAIN" | "ALIGNEMENT" | "PERMIS_CONSTRUIRE" | "OTHER";
export type PaymentMethodCategory = "CASH" | "MOBILE_MONEY" | "OTHER";

export interface PaymentHistoryRecord {
  id: string;
  reference: string;
  serviceCode: string;
  serviceName: string;
  category: PaymentCategory;
  amount: number;
  method: string;
  methodCategory: PaymentMethodCategory;
  status: string;
  createdAt: string;
}

type ApiRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is ApiRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const firstString = (...values: unknown[]): string => {
  const value = values.find(
    (item) =>
      (typeof item === "string" && item.trim()) ||
      (typeof item === "number" && Number.isFinite(item))
  );
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
};

const classifyService = (code: string, name: string): PaymentCategory => {
  const value = `${code} ${name}`.toLocaleLowerCase("fr");
  if (value.includes("terrain")) return "TERRAIN";
  if (value.includes("align")) return "ALIGNEMENT";
  if (value.includes("construction")) return "PERMIS_CONSTRUIRE";
  return "OTHER";
};

const normalizePayment = (value: unknown, index: number): PaymentHistoryRecord => {
  if (!isRecord(value)) {
    throw new Error(`L'historique de paiement contient une entrée invalide (ligne ${index + 1}).`);
  }

  const id = firstString(
    value.transactionId,
    value.transaction_id,
    value.id,
    value.transactionReference,
    value.transaction_reference
  );
  const reference = firstString(
    value.dossierReference,
    value.dossier_reference,
    value.dossierId,
    value.dossier_id,
    value.reference,
    id
  );
  const serviceCode = firstString(value.serviceCode, value.service_code, value.serviceType, value.service_type);
  const serviceName = firstString(value.serviceName, value.service_name, value.serviceLabel, value.service_label);
  const rawAmount = value.amount ?? value.totalAmount ?? value.total_amount;
  const amount = typeof rawAmount === "number" ? rawAmount : Number(rawAmount);

  if (!id || !Number.isFinite(amount) || amount < 0) {
    throw new Error(`L'historique de paiement contient des données incomplètes (ligne ${index + 1}).`);
  }

  const rawMethod = firstString(value.method, value.paymentMethod, value.payment_method).toUpperCase();
  const methodCategory: PaymentMethodCategory =
    ["TREASURY_CASH", "CASH", "ESPECE", "ESPECES"].includes(rawMethod)
      ? "CASH"
      : ["MOBILE_MONEY", "MOBILE"].includes(rawMethod)
        ? "MOBILE_MONEY"
        : "OTHER";
  const mobileMoneyDetails = isRecord(value.mobileMoneyDetails)
    ? value.mobileMoneyDetails
    : isRecord(value.mobile_money_details)
      ? value.mobile_money_details
      : {};
  const provider = firstString(value.provider, mobileMoneyDetails.provider);
  const method =
    methodCategory === "CASH"
      ? "Espèces"
      : methodCategory === "MOBILE_MONEY"
        ? `Mobile Money${provider ? ` (${provider})` : ""}`
        : firstString(value.method, value.paymentMethod, value.payment_method) || "Non précisé";

  return {
    id,
    reference,
    serviceCode,
    serviceName: serviceName || serviceCode || "Service non précisé",
    category: classifyService(serviceCode, serviceName),
    amount,
    method,
    methodCategory,
    status: firstString(value.status, value.paymentStatus, value.payment_status) || "UNKNOWN",
    createdAt: firstString(
      value.paidAt,
      value.paid_at,
      value.createdAt,
      value.created_at,
      value.date,
      value.paymentDate,
      value.payment_date
    ),
  };
};

export const paymentService = {
  async getMyPayments(): Promise<PaymentHistoryRecord[]> {
    // L'API doit limiter les résultats au compte associé au jeton d'authentification.
    const response = await axiosConfig.get("/api/payments/");
    const body: unknown = response.data;
    const payload = isRecord(body) && "data" in body ? body.data : body;
    const list = Array.isArray(payload)
      ? payload
      : isRecord(payload)
        ? payload.items ?? payload.payments ?? payload.transactions
        : null;

    if (!Array.isArray(list)) {
      throw new Error("Le service de paiement n'a pas renvoyé une liste d'historique valide.");
    }

    return list.map(normalizePayment);
  },
};
