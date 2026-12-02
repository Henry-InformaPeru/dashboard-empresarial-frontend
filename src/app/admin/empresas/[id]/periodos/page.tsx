'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { httpClient } from '@/shared/lib/httpClient';
import { extraerEnlacePowerBi, periodoSiguiente, validarEnlaceDescarga } from '@/modules/dashboards/lib/enlaces';
import { IconoAlerta, IconoExito } from '@/shared/components/ui/Icons';

interface EmpresaDto {
  id: number;
  nombre: string;
  ruc: string | null;
  estado: string;
}

interface DashboardAsignadoDto {
  id: number;
  nombre: string;
  codigo: string;
  estado: string;
  urlPowerbi: string | null; // vínculo de Power BI del reporte
}

interface PeriodoAdminDto {
  id: number;
  dashboardId: number;
  periodo: string;
  urlPowerbi: string | null; // el del periodo si tiene uno propio; si no, el del reporte
  urlMega: string | null;
}

// El servidor manda su mensaje como texto o como lista de textos; si no hay, se usa el de siempre.
function mensajeDelServidor(err: unknown, porDefecto: string): string {
  const mensaje = (err as { response?: { data?: { message?: string | string[] } } })?.response?.data?.message;
  return Array.isArray(mensaje) ? mensaje.join(' ') : mensaje || porDefecto;
}

const quitarPrefijo = (nombre: string) => nombre.replace(/^Dashboard\s+/i, '');

export default function AdminEmpresaPeriodosPage() {
  const params = useParams();
  const empresaId = params.id;

  const [empresa, setEmpresa] = useState<EmpresaDto | null>(null);
  const [dashboards, setDashboards] = useState<DashboardAsignadoDto[]>([]);
  const [selectedDashboardId, setSelectedDashboardId] = useState<number | null>(null);
  const [periodos, setPeriodos] = useState<PeriodoAdminDto[]>([]);

  const [loadingEmpresa, setLoadingEmpresa] = useState(true);
  const [loadingPeriodos, setLoadingPeriodos] = useState(false);
  const [guardandoVinculo, setGuardandoVinculo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Vínculo de Power BI del reporte: se pega una sola vez. Lo pegado puede ser el HTML de «Código para insertar» o su vínculo:
  // se analiza al instante y se guarda solo el vínculo.
  const [urlPowerbi, setUrlPowerbi] = useState('');
  const [editandoVinculo, setEditandoVinculo] = useState(false);
  const analisisPowerbi = useMemo(() => (urlPowerbi.trim() ? extraerEnlacePowerBi(urlPowerbi) : null), [urlPowerbi]);

  // Periodos (opcionales): cada uno puede llevar la descarga de MEGA de ese mes
  const [nuevoPeriodo, setNuevoPeriodo] = useState('');
  const [urlMega, setUrlMega] = useState('');
  const analisisMega = useMemo(() => (urlMega.trim() ? validarEnlaceDescarga(urlMega) : null), [urlMega]);

  const dashboardActual = dashboards.find((d) => d.id === selectedDashboardId) ?? null;
  // Los reportes anteriores guardaban el vínculo en cada periodo: si el reporte aún no lo tiene, se muestra el del periodo más reciente.
  const periodoReciente = periodos.reduce<PeriodoAdminDto | null>((a, p) => (!a || p.periodo > a.periodo ? p : a), null);
  const vinculoActual = dashboardActual?.urlPowerbi ?? periodoReciente?.urlPowerbi ?? null;

  const cargarPeriodos = async (dashboardId: number) => {
    const { data } = await httpClient.get<PeriodoAdminDto[]>(`/dashboards/${dashboardId}/periodos`);
    setPeriodos(data);
    return data;
  };

  // 1. Cargar la información de la Empresa y los reportes que tiene asignados (al registrar la empresa se le crea su dashboard)
  useEffect(() => {
    const fetchEmpresaYDashboards = async () => {
      try {
        const resEmpresa = await httpClient.get<EmpresaDto>(`/empresas/${empresaId}`);
        setEmpresa(resEmpresa.data);

        const resDashboards = await httpClient.get<DashboardAsignadoDto[]>(`/empresas/${empresaId}/dashboards`);
        setDashboards(resDashboards.data);
        if (resDashboards.data.length > 0) {
          setSelectedDashboardId(resDashboards.data[0].id);
        } else {
          setError('Esta empresa no tiene un reporte vinculado.');
        }
      } catch (err: unknown) {
        console.error('Error al cargar la información:', err);
        setError('No se pudo obtener la configuración para esta empresa.');
      } finally {
        setLoadingEmpresa(false);
      }
    };

    if (empresaId) fetchEmpresaYDashboards();
  }, [empresaId]);

  // 2. Cargar los periodos del reporte elegido y dejar listo el siguiente
  useEffect(() => {
    if (!selectedDashboardId) return;

    const fetchPeriodos = async () => {
      setLoadingPeriodos(true);
      setError('');
      setSuccessMsg('');
      setEditandoVinculo(false);
      setUrlPowerbi('');
      setUrlMega('');
      try {
        const data = await cargarPeriodos(selectedDashboardId);
        const ultimo = data.reduce<PeriodoAdminDto | null>((a, p) => (!a || p.periodo > a.periodo ? p : a), null);
        setNuevoPeriodo(periodoSiguiente(ultimo?.periodo));
      } catch (err: unknown) {
        console.error('Error al cargar periodos:', err);
        setError('No se pudieron obtener los periodos.');
      } finally {
        setLoadingPeriodos(false);
      }
    };

    fetchPeriodos();
  }, [selectedDashboardId]);

  // 3. Guardar el vínculo de Power BI del reporte (vale para todos sus periodos)
  const handleGuardarVinculo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDashboardId) {
      setError('No hay un reporte válido vinculado a esta empresa.');
      return;
    }

    setError('');
    setSuccessMsg('');
    const powerbi = extraerEnlacePowerBi(urlPowerbi);
    if (!powerbi.ok) {
      setError(powerbi.motivo);
      return;
    }

    setGuardandoVinculo(true);

    try {
      await httpClient.patch(`/dashboards/${selectedDashboardId}/powerbi`, { urlPowerbi: powerbi.url });

      setDashboards((actuales) =>
        actuales.map((d) => (d.id === selectedDashboardId ? { ...d, urlPowerbi: powerbi.url } : d)),
      );
      setUrlPowerbi('');
      setEditandoVinculo(false);
      const data = await cargarPeriodos(selectedDashboardId);
      setSuccessMsg(
        data.length === 0
          ? 'Vínculo de Power BI guardado: el cliente ya ve su reporte. Los periodos son opcionales.'
          : data.length === 1
            ? 'Vínculo de Power BI guardado: ya lo usa el periodo de este reporte.'
            : `Vínculo de Power BI guardado: ya lo usan los ${data.length} periodos de este reporte.`,
      );
    } catch (err: unknown) {
      console.error('Error al guardar el vínculo:', err);
      setError(mensajeDelServidor(err, 'Error al guardar el vínculo en el servidor.'));
    } finally {
      setGuardandoVinculo(false);
    }
  };

  // 4. Registrar un periodo (opcional): el periodo y, si hay, su descarga de MEGA
  const handleCrearPeriodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDashboardId) {
      setError('No hay un reporte válido vinculado a esta empresa.');
      return;
    }

    setError('');
    setSuccessMsg('');
    if (!/^\d{4}(0[1-9]|1[0-2])$/.test(nuevoPeriodo)) {
      setError('El periodo debe tener el formato AAAAMM, por ejemplo 202610.');
      return;
    }
    const descarga = validarEnlaceDescarga(urlMega);
    if (!descarga.ok) {
      setError(descarga.motivo);
      return;
    }

    setSubmitting(true);

    try {
      await httpClient.post(`/dashboards/${selectedDashboardId}/periodos`, {
        periodo: nuevoPeriodo,
        urlMega: descarga.url,
      });

      setSuccessMsg(`Periodo ${nuevoPeriodo} registrado.`);
      setNuevoPeriodo(periodoSiguiente(nuevoPeriodo));
      setUrlMega('');
      await cargarPeriodos(selectedDashboardId);
    } catch (err: unknown) {
      console.error('Error al crear periodo:', err);
      setError(mensajeDelServidor(err, 'Error al guardar el periodo en el servidor.'));
    } finally {
      setSubmitting(false);
    }
  };

  const areaTexto =
    'w-full px-3 py-2.5 sm:py-2 border border-gray-300 rounded-lg text-base sm:text-xs text-[#231F20] focus:ring-2 focus:ring-[#1B4589] focus:outline-none bg-gray-50/50';

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="bg-white px-4 sm:px-6 py-4 sm:py-5 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#1B4589]">
            Gestión de Periodos y Enlaces
          </h2>
          <p className="text-gray-500 text-xs mt-0.5">
            Define el vínculo de Power BI del reporte de esta empresa y, si quieres, sus periodos con la descarga de MEGA.
          </p>
        </div>
        <a
          href="/admin/empresas"
          className="inline-flex items-center justify-center w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-[#1B4589] font-bold text-xs rounded-lg transition-all"
        >
          ← Volver a Empresas
        </a>
      </div>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-[#ED1C24] text-xs font-medium flex items-center gap-2">
          <IconoAlerta className="w-4 h-4 shrink-0" /> <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-700 text-xs font-medium flex items-center gap-2">
          <IconoExito className="w-4 h-4 shrink-0" /> <span>{successMsg}</span>
        </div>
      )}

      {/* Empresa y reporte */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-wrap items-center gap-2 sm:gap-3">
        <span className="text-xs font-bold text-[#1B4589] uppercase tracking-wider">EMPRESA:</span>
        <span className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-bold text-[#231F20]">
          {loadingEmpresa ? 'Cargando...' : empresa?.nombre || 'Empresa No Encontrada'} {empresa?.ruc ? `(RUC: ${empresa.ruc})` : ''}
        </span>
        {dashboards.length > 1 && (
          <>
            <span className="text-xs font-bold text-[#1B4589] uppercase tracking-wider sm:ml-2">REPORTE:</span>
            <select
              value={selectedDashboardId ?? ''}
              onChange={(e) => setSelectedDashboardId(Number(e.target.value))}
              className="px-2 py-2 sm:py-1 border border-gray-300 rounded text-base sm:text-xs text-[#231F20] focus:ring-2 focus:ring-[#1B4589] focus:outline-none bg-white font-semibold"
            >
              {dashboards.map((d) => (
                <option key={d.id} value={d.id}>
                  {quitarPrefijo(d.nombre)}
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      {/* Vínculo de Power BI del reporte */}
      <div className="bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-100">
        <h3 className="font-bold text-sm text-[#1B4589]">Vínculo de Power BI del reporte</h3>
        <p className="text-gray-500 text-xs mt-0.5 mb-4">
          Se pega una sola vez y vale para todos los periodos. El cliente ve su reporte apenas lo guardes, aunque no cargues ningún periodo.
        </p>

        {vinculoActual && !editandoVinculo ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 text-[11px] text-green-700">
              ✓ Vínculo de Power BI configurado.{' '}
              <a href={vinculoActual} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                Probarlo
              </a>
              <span className="block font-mono text-gray-500 truncate">{vinculoActual}</span>
            </div>
            <button
              type="button"
              onClick={() => setEditandoVinculo(true)}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-[#1B4589] font-bold text-xs rounded-lg transition-all shrink-0"
            >
              Cambiar vínculo
            </button>
          </div>
        ) : (
          <form onSubmit={handleGuardarVinculo} className="space-y-3">
            <div>
              <label htmlFor="powerbi" className="block text-xs font-medium text-[#231F20] mb-1">
                Power BI (HTML o vínculo)
              </label>
              <textarea
                id="powerbi"
                rows={3}
                spellCheck={false}
                placeholder={'Pega aquí el «HTML para pegar en un sitio web» de Power BI (empieza con <iframe …>) o su vínculo https://app.powerbi.com/view?r=…'}
                value={urlPowerbi}
                onChange={(e) => setUrlPowerbi(e.target.value)}
                required
                className={`${areaTexto} font-mono`}
              />
              {analisisPowerbi === null ? (
                <p className="mt-1.5 text-[11px] text-gray-500">
                  En Power BI: «Publicar en la web» → «Código para insertar». Copia el «HTML para pegar en un sitio web»; también sirve el vínculo.
                </p>
              ) : analisisPowerbi.ok ? (
                <div className="mt-1.5 text-[11px] text-green-700">
                  ✓ Vínculo de Power BI detectado{analisisPowerbi.titulo ? ` · reporte «${analisisPowerbi.titulo}»` : ''}. Se guarda solo el vínculo.{' '}
                  <a href={analisisPowerbi.url} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                    Probarlo
                  </a>
                  <span className="block font-mono text-gray-500 truncate">{analisisPowerbi.url}</span>
                </div>
              ) : (
                <p className="mt-1.5 text-[11px] text-[#ED1C24] flex items-center gap-1">
                  <IconoAlerta className="w-3.5 h-3.5 shrink-0" /> <span>{analisisPowerbi.motivo}</span>
                </p>
              )}
            </div>

            {!vinculoActual && !loadingPeriodos && selectedDashboardId && (
              <p className="text-[11px] text-yellow-800 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2">
                Este reporte todavía no tiene vínculo de Power BI: el cliente no verá nada hasta que lo guardes.
              </p>
            )}
            {editandoVinculo && periodos.length > 0 && (
              <p className="text-[11px] text-gray-500">
                El vínculo nuevo se aplica también {periodos.length === 1 ? 'al periodo ya cargado' : `a los ${periodos.length} periodos ya cargados`}. Las descargas de MEGA no cambian.
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="submit"
                disabled={guardandoVinculo || !selectedDashboardId}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-5 py-2 bg-[#1B4589] hover:bg-[#143468] text-white font-bold text-xs rounded-lg transition-all shadow-sm disabled:opacity-50"
              >
                {guardandoVinculo ? 'Guardando...' : 'Guardar vínculo'}
              </button>
              {editandoVinculo && (
                <button
                  type="button"
                  onClick={() => {
                    setEditandoVinculo(false);
                    setUrlPowerbi('');
                  }}
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-5 py-2 bg-gray-100 hover:bg-gray-200 text-[#1B4589] font-bold text-xs rounded-lg transition-all"
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>
        )}
      </div>

      {/* Periodos (opcionales): descarga de MEGA por mes */}
      <div className="bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-100">
        <h3 className="font-bold text-sm text-[#1B4589]">Periodos y descargas — opcional</h3>
        <p className="text-gray-500 text-xs mt-0.5 mb-4">
          Los periodos no hacen falta para ver el reporte. Sirven para que el cliente descargue de MEGA el archivo de cada mes.
        </p>

        <form onSubmit={handleCrearPeriodo} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-start">
          <div className="md:col-span-1">
            <label htmlFor="periodo" className="block text-xs font-medium text-[#231F20] mb-1">
              Periodo (AAAAMM)
            </label>
            <input
              id="periodo"
              type="text"
              inputMode="numeric"
              placeholder="Ej: 202610"
              value={nuevoPeriodo}
              onChange={(e) => setNuevoPeriodo(e.target.value.replace(/\D/g, ''))}
              required
              maxLength={6}
              className={`${areaTexto} font-mono`}
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="mega" className="block text-xs font-medium text-[#231F20] mb-1">
              Link Descarga (MEGA) — opcional
            </label>
            <input
              id="mega"
              type="text"
              inputMode="url"
              spellCheck={false}
              placeholder="https://mega.nz/..."
              value={urlMega}
              onChange={(e) => setUrlMega(e.target.value)}
              className={areaTexto}
            />
            {analisisMega && !analisisMega.ok ? (
              <p className="mt-1.5 text-[11px] text-[#ED1C24] flex items-center gap-1">
                <IconoAlerta className="w-3.5 h-3.5 shrink-0" /> <span>{analisisMega.motivo}</span>
              </p>
            ) : (
              <p className="mt-1.5 text-[11px] text-gray-500">Con este vínculo el cliente descarga el periodo desde MEGA.</p>
            )}
          </div>

          <div className="md:col-span-2 md:pt-[22px]">
            <button
              type="submit"
              disabled={submitting || !selectedDashboardId}
              className="w-full min-h-[44px] sm:min-h-0 py-2 bg-[#1B4589] hover:bg-[#143468] text-white font-bold text-xs rounded-lg transition-all shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Guardando...' : '+ Registrar Periodo'}
            </button>
          </div>
        </form>
      </div>

      {/* Tabla de Periodos */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-100 bg-gray-50/50">
          <h3 className="font-bold text-sm text-[#1B4589]">
            Periodos Registrados ({periodos.length})
          </h3>
        </div>

        {loadingPeriodos ? (
          <div className="flex flex-col items-center justify-center py-20">
            <p className="text-[#1B4589] text-xs font-bold animate-pulse">Cargando periodos...</p>
          </div>
        ) : periodos.length > 0 ? (
          <>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                  <th className="py-3 px-6">Periodo</th>
                  <th className="py-3 px-6">Descarga (MEGA)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs text-[#231F20]">
                {periodos.map((p) => (
                  <tr key={p.id} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-[#1B4589]">
                      {p.periodo}
                    </td>
                    <td className="py-4 px-6 text-gray-600 truncate max-w-xs">
                      {p.urlMega ? (
                        <a href={p.urlMega} target="_blank" rel="noopener noreferrer" className="text-[#ED1C24] hover:underline">
                          {p.urlMega}
                        </a>
                      ) : (
                        <span className="text-gray-400 italic">Sin enlace</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Celular: una tarjeta por periodo */}
          <div className="md:hidden divide-y divide-gray-100">
            {periodos.map((p) => (
              <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                <p className="font-mono font-bold text-[#1B4589] text-base">{p.periodo}</p>
                {p.urlMega ? (
                  <a
                    href={p.urlMega}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center min-h-[44px] px-3 text-xs font-bold text-[#ED1C24] border border-[#ED1C24]/30 rounded-lg active:bg-red-50"
                  >
                    Descarga
                  </a>
                ) : (
                  <span className="text-xs text-gray-400 italic">Sin descarga</span>
                )}
              </div>
            ))}
          </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <p className="text-xs font-semibold text-gray-500">No hay periodos registrados para este reporte.</p>
            <p className="text-[11px] text-gray-400 mt-0.5">No pasa nada: el cliente ve su reporte igual.</p>
          </div>
        )}
      </div>
    </div>
  );
}
