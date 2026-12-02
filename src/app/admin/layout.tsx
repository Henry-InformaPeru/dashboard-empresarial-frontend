'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/shared/components/layout/AppShell';
import { authService } from '@/modules/auth/services/authService';
import { guardarUsuarioLocal, limpiarSesionYRedirigir } from '@/shared/lib/auth';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let activo = true;

    const verificarSesion = async () => {
      try {
        const perfil = await authService.me();
        if (!activo) return;
        guardarUsuarioLocal(perfil);
        if (perfil.rolId !== 1) {
          router.push('/cliente/periodos');
          return;
        }
        setAuthorized(true);
      } catch {
        if (!activo) return;
        limpiarSesionYRedirigir('/');
      }
    };

    void verificarSesion();

    // Si el usuario regresa a la pestaña tras dejarla inactiva, revalidar la sesión HttpOnly contra la API
    const alReactivar = () => {
      if (document.visibilityState === 'visible') {
        void verificarSesion();
      }
    };

    document.addEventListener('visibilitychange', alReactivar);
    window.addEventListener('focus', alReactivar);

    return () => {
      activo = false;
      document.removeEventListener('visibilitychange', alReactivar);
      window.removeEventListener('focus', alReactivar);
    };
  }, [router]);

  if (!authorized) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#E8ECF3]">
        <p className="text-[#1B4589] font-bold">Cargando panel de administración...</p>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
