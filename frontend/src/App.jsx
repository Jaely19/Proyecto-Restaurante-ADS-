import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LogOut, Utensils } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import ClientePortal from './pages/ClientePortal';
import OperativoPortal from './pages/OperativoPortal';

const STAFF_ROLES = ['ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'];

function getDefaultRoute(user) {
  if (!user) return '/login';
  return STAFF_ROLES.includes(user.rol) ? '/operativo' : '/cliente';
}

function ProtectedLayout({ allowedRoles, children }) {
  const { user, logout } = useAuth();
  const [franjaActiva, setFranjaActiva] = useState('');

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.rol)) {
    return <Navigate to={getDefaultRoute(user)} replace />;
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="bg-stone-900 text-white shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-amber-500 p-2 rounded-lg text-stone-950">
              <Utensils size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">La Casa del Sabor — ADS</h1>
              <p className="text-xs text-stone-400">
                Horario: 8:00 a.m. - 11:00 p.m. • Menú activo ahora:{' '}
                <span className="text-amber-400 font-semibold">{franjaActiva || 'Cargando...'}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-semibold leading-tight">
                {user.nombre} {user.apellido}
              </p>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                {user.rol}
              </span>
            </div>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 px-3 py-2 rounded-xl text-sm font-medium transition cursor-pointer"
            >
              <LogOut size={16} />
              Cerrar Sesión
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">{children(setFranjaActiva)}</main>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-100 flex items-center justify-center text-stone-600 text-sm font-medium">
        Cargando sesión...
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to={getDefaultRoute(user)} replace /> : <AuthPage />}
      />
      <Route
        path="/cliente"
        element={
          <ProtectedLayout allowedRoles={['CLIENTE']}>
            {(setFranjaActiva) => <ClientePortal onFranjaChange={setFranjaActiva} />}
          </ProtectedLayout>
        }
      />
      <Route
        path="/operativo"
        element={
          <ProtectedLayout allowedRoles={STAFF_ROLES}>
            {(setFranjaActiva) => <OperativoPortal onFranjaChange={setFranjaActiva} />}
          </ProtectedLayout>
        }
      />
      <Route path="*" element={<Navigate to={getDefaultRoute(user)} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
