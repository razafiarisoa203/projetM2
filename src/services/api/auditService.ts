import axiosConfig from "./axios.config";
import { getAppToken } from "./tokenStorage";

export type AuditLog = {
  id?: string | number;
  action?: string;
  event?: string;
  user?: any;
  user_id?: string;
  user_email?: string;
  entity?: string;
  entity_id?: string;
  details?: any;
  ip_address?: string;
  created_at?: string;
  timestamp?: string;
  [key: string]: any;
};

function normalize(payload: any) {
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.logs)
          ? payload.logs
          : [];
  const total = payload?.total ?? payload?.meta?.total ?? list.length;
  const totalPages = payload?.totalPages ?? payload?.meta?.totalPages ?? 1;
  const page = payload?.page ?? payload?.meta?.page ?? 1;
  const limit = payload?.limit ?? payload?.meta?.limit ?? list.length;
  return { logs: list as AuditLog[], total, totalPages, page, limit };
}

export const auditService = {
  async getLogs(page = 1, limit = 20, search = "") {
    const token = getAppToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const params: any = { page, limit };
    if (search) params.search = search;

    const candidates = [
      "serviceauth/audit-logs",
      "serviceauth/audits",
      "serviceauth/logs",
    ];

    let lastErr: any = null;
    for (const path of candidates) {
      try {
        const res = await axiosConfig.get(path, { params, headers });
        return { ...normalize(res.data), source: path };
      } catch (e: any) {
        lastErr = e;
        if (e?.response?.status && e.response.status !== 404) throw e;
      }
    }
    throw lastErr || new Error("Aucun endpoint d'audit disponible.");
  },
};

export default auditService;
