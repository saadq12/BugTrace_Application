
import axios from "axios";
import { SESSION_EXPIRED_EVENT } from "./sessionEvents";

export const buildApiBaseUrl = (configuredUrl?: string): string => {
  const apiUrl = configuredUrl?.trim().replace(/\/+$/, "");

  if (!apiUrl) {
    throw new Error("VITE_API_URL must be configured with the backend URL");
  }

  return apiUrl.endsWith("/api") ? apiUrl : `${apiUrl}/api`;
};

const api = axios.create({
  baseURL: buildApiBaseUrl(import.meta.env.VITE_API_URL),
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("accessToken");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      axios.isAxiosError(error) &&
      error.response?.status === 401 &&
      sessionStorage.getItem("accessToken")
    ) {
      sessionStorage.removeItem("accessToken");
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }

    return Promise.reject(error);
  },
);

export default api;
