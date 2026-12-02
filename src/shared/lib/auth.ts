import { useSyncExternalStore } from 'react';

// Utilidades para validación de sesión y token JWT

export interface UsuarioLocal {
  id?: number;
  username?: string;
  nombreCompleto?: string | null;
  rolId?: number | null;
  empresaId?: number | null;
  mfaHabilitado?: boolean;
  mfaObligatorio?: boolean;
}

const oyentesLocales = new Set<() => void>();

const suscribirStorage = (aviso: () => void) => {
  oyentesLocales.add(aviso);
  window.addEventListener('storage', aviso);
  return () => {
    oyentesLocales.delete(aviso);
    window.removeEventListener('storage', aviso);
  };
};

let ultimaCadenaUser: string | null = null;
let ultimoUsuarioCache: UsuarioLocal | null = null;

function leerUsuarioLocal(): UsuarioLocal | null {
  try {
    const raw = localStorage.getItem('user');
    if (raw === ultimaCadenaUser) return ultimoUsuarioCache;
    ultimaCadenaUser = raw;
    ultimoUsuarioCache = raw ? (JSON.parse(raw) as UsuarioLocal) : null;
    return ultimoUsuarioCache;
  } catch {
    return null;
  }
}

export function guardarUsuarioLocal(usuario: UsuarioLocal): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('token');
    localStorage.setItem('user', JSON.stringify(usuario));
  } catch {
    /* sin localStorage */
  }
  oyentesLocales.forEach((aviso) => aviso());
}

export function useUsuarioLocal(): UsuarioLocal | null {
  return useSyncExternalStore(suscribirStorage, leerUsuarioLocal, () => null);
}

export function isTokenExpired(token: string): boolean {
  try {
    const payloadPart = token.split('.')[1];
    if (!payloadPart) return true;
    const base64 = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    if (!payload.exp) return false;
    // Si la fecha actual supera el timestamp de exp (exp está en segundos)
    return Date.now() >= payload.exp * 1000;
  } catch {
    return true;
  }
}

export function limpiarSesionYRedirigir(destino: string = '/') {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  } catch {
    /* sin localStorage */
  }
  if (window.location.pathname !== destino) {
    window.location.href = destino;
  }
}
