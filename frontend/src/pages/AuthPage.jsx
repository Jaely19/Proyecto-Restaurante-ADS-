import { useState } from 'react';
import { AlertCircle, LogIn, UserPlus, Utensils } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [loginForm, setLoginForm] = useState({
    correo: '',
    password: '',
  });

  const [registerForm, setRegisterForm] = useState({
    nombre: '',
    apellido: '',
    correo: '',
    password: '',
    rol: 'CLIENTE',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(loginForm.correo, loginForm.password);
      } else {
        await register(registerForm);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Ocurrió un error al autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-md border border-stone-200 overflow-hidden">
        <div className="bg-stone-900 text-white px-6 py-6 flex items-center gap-3">
          <div className="bg-amber-500 p-2.5 rounded-xl text-stone-950">
            <Utensils size={24} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">La Casa del Sabor — ADS</h1>
            <p className="text-xs text-stone-400">Inicia sesión o crea tu cuenta para continuar</p>
          </div>
        </div>

        <div className="p-6">
          {/* Tabs Login / Sign Up */}
          <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <LogIn size={16} />
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <UserPlus size={16} />
              Registrarse
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-xl text-sm mb-4 flex items-start gap-2 bg-rose-50 text-rose-800 border border-rose-200">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  placeholder="ejemplo@correo.com"
                  value={loginForm.correo}
                  onChange={(e) => setLoginForm({ ...loginForm, correo: e.target.value })}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                  Contraseña
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-stone-950 font-bold py-2.5 rounded-xl transition cursor-pointer"
              >
                {submitting ? 'Ingresando...' : 'Iniciar Sesión'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Nombre
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Kevin"
                    value={registerForm.nombre}
                    onChange={(e) => setRegisterForm({ ...registerForm, nombre: e.target.value })}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                    Apellido
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Sandoval"
                    value={registerForm.apellido}
                    onChange={(e) => setRegisterForm({ ...registerForm, apellido: e.target.value })}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  required
                  placeholder="ejemplo@correo.com"
                  value={registerForm.correo}
                  onChange={(e) => setRegisterForm({ ...registerForm, correo: e.target.value })}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                  Contraseña (mín. 6 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={registerForm.password}
                  onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">
                  Tipo de cuenta
                </label>
                <select
                  value={registerForm.rol}
                  onChange={(e) => setRegisterForm({ ...registerForm, rol: e.target.value })}
                  className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm bg-white focus:outline-none focus:border-amber-500"
                >
                  <option value="CLIENTE">Cliente</option>
                  <option value="MESERO">Mesero</option>
                  <option value="ENCARGADO_RESERVACIONES">Encargado de Reservaciones</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-stone-950 font-bold py-2.5 rounded-xl transition cursor-pointer"
              >
                {submitting ? 'Creando cuenta...' : 'Crear Cuenta'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
