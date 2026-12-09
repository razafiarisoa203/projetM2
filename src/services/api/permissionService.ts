import axiosConfig from "./axios.config";
import { getAppToken } from "./tokenStorage";

const DEFAULT_APP_ID = Number(import.meta.env.VITE_APP_ID) || 65;

function normalizeList(payload: any) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.items)) return payload.items;
  if (Array.isArray(payload?.permissions)) return payload.permissions;
  if (Array.isArray(payload?.data?.permissions)) return payload.data.permissions;
  return [];
}

function normalizePermission(p: any) {
  if (!p || typeof p !== "object") return p;
  return {
    ...p,
    permission_id: p.permission_id ?? p.id,
    permission_name: p.permission_name ?? p.name ?? "",
    permission_slug: p.permission_slug ?? p.slug ?? "",
    description: p.description ?? p.permission_description ?? "",
  };
}

export const permissionService = {
  async getPermissions(appId: number | string = DEFAULT_APP_ID) {
    const token = getAppToken();
    if (!token) throw new Error("Non authentifi?");
    try {
      const res = await axiosConfig.get(`serviceauth/permissions/application/${appId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return normalizeList(res.data).map(normalizePermission);
    } catch (e: any) {
      if (e?.response?.status === 404) {
        const res = await axiosConfig.get(`serviceauth/permissions`, {
          params: { application_id: appId, app_id: appId },
          headers: { Authorization: `Bearer ${token}` },
        });
        return normalizeList(res.data).map(normalizePermission);
      }
      throw e;
    }
  },

  async createPermission(
    data: { permission_name: string; permission_slug: string; description?: string },
    appId: number | string = DEFAULT_APP_ID
  ) {
    const token = getAppToken();
    if (!token) throw new Error("Non authentifi?");
    const res = await axiosConfig.post(
      "serviceauth/permissions",
      { ...data, app_id: appId, application_id: appId },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return normalizePermission(res.data?.data || res.data);
  },

  async updatePermission(
    id: number | string,
    data: { permission_name?: string; permission_slug?: string; description?: string }
  ) {
    const token = getAppToken();
    if (!token) throw new Error("Non authentifi?");
    const res = await axiosConfig.put(`serviceauth/permissions/${id}`, data, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return normalizePermission(res.data?.data || res.data);
  },

  async deletePermission(id: number | string) {
    const token = getAppToken();
    if (!token) throw new Error("Non authentifi?");
    const res = await axiosConfig.delete(`serviceauth/permissions/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data;
  },
};

export default permissionService;
