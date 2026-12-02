'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import axios from 'axios';
import { authService } from '../services/authService';
import { guardarUsuarioLocal } from '@/shared/lib/auth';
import { IconoAlerta } from '@/shared/components/ui/Icons';

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [requiereConfigurarMfa, setRequiereConfigurarMfa] = useState(false);
  const [mfaQrDataUrl, setMfaQrDataUrl] = useState<string | null>(null);
  const [mfaSecretoManual, setMfaSecretoManual] = useState<string | null>(null);
  const [codigoMfa, setCodigoMfa] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const redirigirSegunRol = (rolId: number | null) => {
    if (rolId === 1) {
      router.push('/admin/empresas');
    } else {
      router.push('/cliente/periodos');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authService.login({ username, password });

      if (response.requiereMfa) {
        setMfaToken(response.mfaToken);
        setRequiereConfigurarMfa(Boolean(response.requiereConfigurarMfa));
        setMfaQrDataUrl(response.qrDataUrl ?? null);
        setMfaSecretoManual(response.secretoManual ?? null);
        setCodigoMfa('');
        return;
      }

      if (response.usuario) {
        guardarUsuarioLocal(response.usuario);
      }

      redirigirSegunRol(response.usuario?.rolId ?? null);
    } catch (err: unknown) {
      console.error('Error de login:', err);
      if (axios.isAxiosError<{ message?: string | string[] }>(err) && err.response) {
        const msg = err.response.data?.message;
        setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Credenciales incorrectas.');
      } else {
        setError('No se pudo conectar con el servidor backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerificarMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaToken) return;
    setError('');
    setLoading(true);

    try {
      const response = await authService.verificarMfa(mfaToken, codigoMfa.trim());
      if (response.usuario) {
        guardarUsuarioLocal(response.usuario);
      }
      redirigirSegunRol(response.usuario?.rolId ?? null);
    } catch (err: unknown) {
      console.error('Error al verificar MFA:', err);
      if (axios.isAxiosError<{ message?: string | string[] }>(err) && err.response) {
        const msg = err.response.data?.message;
        setError(Array.isArray(msg) ? msg.join(', ') : msg || 'Código de verificación incorrecto.');
      } else {
        setError('No se pudo conectar con el servidor backend.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center bg-[#E8ECF3] p-4">
      {/* Tarjeta de Login */}
      <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-gray-100">
        
        {/* Borde superior de acento rojo fino */}
        <div className="h-1 w-full bg-[#ED1C24]" />

        {/* Encabezado Azul Corporativo */}
        <div className="bg-[#1B4589] py-5 text-center">
          <span className="text-white text-base font-semibold tracking-wide">
            Plataforma Empresarial
          </span>
        </div>

        {/* Cuerpo del Formulario */}
        <div className="p-6 sm:p-8">
          {/* Logo Oficial de Informa Perú */}
          <div className="flex justify-center mb-6">
            <Image
              src="/logo-informa-peru.png"
              alt="Informa Perú"
              width={200}
              height={60}
              priority
              className="h-auto w-auto object-contain"
            />
          </div>

          <h2 className="text-xl font-bold text-center text-[#231F20] mb-6">
            {mfaToken ? 'Verificación en dos pasos (MFA)' : 'Iniciar Sesión'}
          </h2>

          {error && (
            <div className="mb-4 p-3 text-sm text-[#ED1C24] bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <IconoAlerta className="w-4 h-4 shrink-0" /> <span>{error}</span>
            </div>
          )}

          {mfaToken ? (
            <form onSubmit={handleVerificarMfa} className="space-y-4">
              {requiereConfigurarMfa && mfaQrDataUrl ? (
                <div className="space-y-3 bg-blue-50/70 border border-blue-100 rounded-xl p-4">
                  <p className="text-xs text-[#1B4589] font-semibold text-center">
                    Configura tu autenticador por única vez (Google / Microsoft Authenticator)
                  </p>
                  <div className="flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={mfaQrDataUrl}
                      alt="Código QR para verificación en dos pasos"
                      className="w-40 h-40 bg-white p-1.5 rounded-lg border border-blue-200 shadow-sm"
                    />
                  </div>
                  {mfaSecretoManual && (
                    <div className="text-center">
                      <p className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                        Clave manual (si no puedes escanear el QR)
                      </p>
                      <p className="mt-0.5 text-[11px] font-mono text-[#1B4589] bg-white px-2 py-1 rounded border border-blue-100 break-all select-all">
                        {mfaSecretoManual}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-gray-600 text-center">
                  Ingresa el código de 6 dígitos generado por tu aplicación autenticadora.
                </p>
              )}
              <div>
                <label className="block text-sm font-medium text-[#231F20] mb-1">
                  Código de verificación (6 dígitos)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={codigoMfa}
                  onChange={(e) => setCodigoMfa(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  className="w-full px-4 py-3 text-center text-xl tracking-[0.4em] font-mono border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B4589] focus:border-[#1B4589] focus:outline-none text-[#231F20]"
                  placeholder="000000"
                />
              </div>

              <button
                type="submit"
                disabled={loading || codigoMfa.length !== 6}
                className="w-full min-h-[48px] py-3 text-base bg-[#1B4589] text-white font-bold rounded-lg hover:bg-[#143468] active:scale-[0.99] transition-all duration-200 disabled:opacity-50 shadow-md"
              >
                {loading
                  ? 'Verificando...'
                  : requiereConfigurarMfa
                    ? 'Activar MFA e ingresar'
                    : 'Verificar e ingresar'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMfaToken(null);
                  setRequiereConfigurarMfa(false);
                  setMfaQrDataUrl(null);
                  setMfaSecretoManual(null);
                  setCodigoMfa('');
                  setError('');
                }}
                className="w-full py-2 text-xs font-semibold text-gray-500 hover:text-[#1B4589]"
              >
                ← Volver al inicio de sesión
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-[#231F20] mb-1">
                Usuario
              </label>
              <input
                type="text"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full px-4 py-3 text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B4589] focus:border-[#1B4589] focus:outline-none text-[#231F20] transition-colors"
                placeholder="Ingresa tu usuario"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#231F20] mb-1">
                Contraseña
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-4 pr-12 py-3 text-base border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1B4589] focus:border-[#1B4589] focus:outline-none text-[#231F20] transition-colors"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-gray-500 hover:text-[#1B4589] focus:outline-none transition-colors"
                  aria-label={showPassword ? "Ocultar contraseña" : "Ver contraseña"}
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                    </svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] py-3 text-base bg-[#1B4589] text-white font-bold rounded-lg hover:bg-[#143468] active:scale-[0.99] transition-all duration-200 disabled:opacity-50 shadow-md"
            >
              {loading ? 'Ingresando...' : 'Ingresar'}
            </button>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}