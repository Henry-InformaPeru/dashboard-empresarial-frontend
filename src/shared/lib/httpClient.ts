import axios from 'axios';
import { limpiarSesionYRedirigir } from './auth';

export const httpClient = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3100',
  timeout: 15000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor de respuesta: si la sesión en cookie HttpOnly expiró o fue revocada (401), limpia el perfil local y redirige al login
httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = String(error.config?.url ?? '');
    const esAuthPublico =
      url.includes('/auth/login') ||
      url.includes('/auth/mfa/verificar') ||
      url.includes('/auth/logout');
    if (typeof window !== 'undefined' && error.response?.status === 401 && !esAuthPublico) {
      limpiarSesionYRedirigir('/');
    }
    return Promise.reject(error);
  }
);
