import { httpClient } from '@/shared/lib/httpClient';

export interface LoginRequestDto {
  username: string;
  password: string;
}

export interface PerfilUsuarioDto {
  id: number;
  username: string;
  nombreCompleto: string | null;
  rolId: number | null;
  empresaId: number | null;
  mfaHabilitado?: boolean;
  mfaObligatorio?: boolean;
}

export interface LoginSesionExitosaDto {
  requiereMfa?: false;
  accessToken: string;
  tokenType: string;
  usuario: PerfilUsuarioDto;
}

export interface LoginRequiereMfaDto {
  requiereMfa: true;
  requiereConfigurarMfa?: boolean;
  mfaToken: string;
  qrDataUrl?: string;
  secretoManual?: string;
}

export type LoginResponseDto = LoginSesionExitosaDto | LoginRequiereMfaDto;

export interface ConfigurarMfaResponseDto {
  otpauthUrl: string;
  qrDataUrl: string;
  secretoManual: string;
}

export const authService = {
  async login(credentials: LoginRequestDto): Promise<LoginResponseDto> {
    const { data } = await httpClient.post<LoginResponseDto>('/auth/login', credentials);
    return data;
  },

  async verificarMfa(mfaToken: string, codigo: string): Promise<LoginSesionExitosaDto> {
    const { data } = await httpClient.post<LoginSesionExitosaDto>('/auth/mfa/verificar', {
      mfaToken,
      codigo,
    });
    return data;
  },

  async me(): Promise<PerfilUsuarioDto> {
    const { data } = await httpClient.get<PerfilUsuarioDto>('/auth/me');
    return data;
  },

  async logout(): Promise<void> {
    await httpClient.post('/auth/logout');
  },

  async configurarMfa(): Promise<ConfigurarMfaResponseDto> {
    const { data } = await httpClient.post<ConfigurarMfaResponseDto>('/auth/mfa/configurar');
    return data;
  },

  async activarMfa(codigo: string): Promise<{ mensaje: string; mfaHabilitado: boolean }> {
    const { data } = await httpClient.post<{ mensaje: string; mfaHabilitado: boolean }>(
      '/auth/mfa/activar',
      { codigo }
    );
    return data;
  },

  async desactivarMfa(codigo: string): Promise<{ mensaje: string; mfaHabilitado: boolean }> {
    const { data } = await httpClient.post<{ mensaje: string; mfaHabilitado: boolean }>(
      '/auth/mfa/desactivar',
      { codigo }
    );
    return data;
  },
};
