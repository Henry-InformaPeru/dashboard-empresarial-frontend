import { httpClient } from '@/shared/lib/httpClient';

export interface PeriodoResponseDto {
  id: number;
  dashboardId: number;
  periodo: string; // Formato YYYYMM (ej. 202610)
  urlPowerbi: string | null; // el del periodo si tiene uno propio; si no, el del reporte
  urlMega: string | null;
}

export const periodoService = {
  // GET /dashboards/:dashboardId/periodos
  async getPeriodosPorDashboard(dashboardId: number): Promise<PeriodoResponseDto[]> {
    const { data } = await httpClient.get<PeriodoResponseDto[]>(`/dashboards/${dashboardId}/periodos`);
    return data;
  },
};