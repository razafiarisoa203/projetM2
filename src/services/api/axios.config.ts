import axios from 'axios';
import Cookies from "js-cookie";
import { ENV } from "../../config/env";

const axiosConfig = axios.create({
    baseURL: ENV.API_BASE_URL,
});

// Add a request interceptor
axiosConfig.interceptors.request.use(
    (config) => {
        // [TODO-PROD] En développement local (DEV), les appels /api/* passent par le proxy Vite vers localhost:3001.
        // En production (npm run build), VITE_API_URL (https://gateway.tsirylab.com) est utilisé automatiquement.
        if (import.meta.env.DEV && typeof config.url === 'string' && config.url.startsWith('/api/')) {
            config.baseURL = '';
        }
        // Prefer the current SSO application token over legacy token storage.
        const token = sessionStorage.getItem('app_jwt') || localStorage.getItem('access_token') || Cookies.get('access_token');
        if (token) {
            config.headers['Authorization'] = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Intercepteur pour les réponses
axiosConfig.interceptors.response.use(
    (response) => {
        return response;
    },
    async (error) => {
        const config = error.config;
        const method = (config?.method ?? "get").toLowerCase();
        const status = error.response?.status;
        const retryable = method === "get" && !config?._retry && (!error.response || status >= 500);

        if (retryable) {
            config._retry = true;
            await new Promise((resolve) => setTimeout(resolve, 500));
            return axiosConfig(config);
        }

        if (status === 401) {
            console.error("[API] Requête refusée (401):", {
                method: config?.method,
                url: config?.url,
            });
        }
        return Promise.reject(error);
    }
);

export default axiosConfig;