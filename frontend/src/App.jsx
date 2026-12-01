import { useEffect, useState } from 'react';
import axios from 'axios';
import { Utensils, Calendar, Clock, Users, CheckCircle, AlertCircle, LayoutGrid } from 'lucide-react';

const API = 'http://localhost:4000/api';

export default function App() {
  const [vista, setVista] = useState('CLIENTE'); // 'CLIENTE' | 'OPERATIVO'
  const [menuData, setMenuData] = useState({ franjaActiva: '', platillos: [] });
  const [filtroHorario, setFiltroHorario] = useState('TODOS');
  const [mesas, setMesas] = useState([]);
  const [reservaciones, setReservaciones] = useState([]);
  const [mesaSeleccionada, setMesaSeleccionada] = useState({});

  // Formulario de reservación
  const [form, setForm] = useState({
    nombre_cliente: '',
    fecha: new Date().toISOString().split('T')[0],
    hora: '14:00',
    num_personas: 2,
    notas: '',
  });
  const [alerta, setAlerta] = useState(null);

  const cargarDatos = async () => {
    try {
      const [resMenu, resMesas, resReservas] = await Promise.all([
        axios.get(`${API}/menu`),
        axios.get(`${API}/mesas`),
        axios.get(`${API}/reservaciones`),
      ]);
      setMenuData(resMenu.data);
      setMesas(resMesas.data);
      setReservaciones(resReservas.data);
    } catch (err) {
      console.error('Error cargando datos:', err);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const handleReservar = async (e) => {
    e.preventDefault();
    setAlerta(null);
    try {
      await axios.post(`${API}/reservaciones`, form);
      setAlerta({ tipo: 'ok', texto: '¡Solicitud de reservación enviada! En breve te asignaremos mesa.' });
      setForm({ ...form, nombre_cliente: '', notas: '' });
      cargarDatos();
    } catch (err) {
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'No se pudo crear la reservación.',
      });
    }
  };

  const handleAsignarMesa = async (reservaId) => {
    const mesaId = mesaSeleccionada[reservaId];
    if (!mesaId) return;
    await axios.patch(`${API}/reservaciones/${reservaId}/asignar`, { mesa_id: mesaId });
    cargarDatos();
  };

  const handleCambiarEstadoMesa = async (mesaId, nuevoEstado) => {
    await axios.patch(`${API}/mesas/${mesaId}/estado`, { estado: nuevoEstado });
    cargarDatos();
  };

  const platillosFiltrados =
    filtroHorario === 'TODOS'
      ? menuData.platillos
      : menuData.platillos.filter((p) => p.categoria_horario === filtroHorario);

  const colorMesa = {
    DISPONIBLE: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    RESERVADA: 'border-amber-300 bg-amber-50 text-amber-900',
    OCUPADA: 'border-rose-300 bg-rose-50 text-rose-900',
  };

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      {/* Barra superior */}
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
                <span className="text-amber-400 font-semibold">{menuData.franjaActiva || 'Cargando...'}</span>
              </p>
            </div>
          </div>

          {/* Selector de rol rápido */}
          <div className="flex bg-stone-800 p-1 rounded-xl">
            <button
              onClick={() => setVista('CLIENTE')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                vista === 'CLIENTE' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
              }`}
            >
              Portal Cliente
            </button>
            <button
              onClick={() => setVista('OPERATIVO')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                vista === 'OPERATIVO' ? 'bg-amber-500 text-stone-950' : 'text-stone-300 hover:text-white'
              }`}
            >
              Encargado y Mesero
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {vista === 'CLIENTE' ? (
          <div className="grid lg:grid-cols-3 gap-8">
            {/* Columna izquierda (2/3): Menú por horarios */}
            <section className="lg:col-span-2 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold text-stone-900">Nuestro Menú</h2>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'TODOS', label: 'Todos' },
                    { id: 'DESAYUNO', label: 'Desayuno (8-12)' },
                    { id: 'COMIDA', label: 'Comida (12-6)' },
                    { id: 'CENA', label: 'Cena (6-11)' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setFiltroHorario(tab.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                        filtroHorario === tab.id
                          ? 'bg-stone-900 text-white border-stone-900'
                          : 'bg-white text-stone-600 border-stone-300 hover:border-stone-500'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                {platillosFiltrados.map((platillo) => (
                  <div
                    key={platillo.id}
                    className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {platillo.categoria_horario}
                        </span>
                        <span className="text-lg font-bold text-stone-900">${platillo.precio}</span>
                      </div>
                      <h3 className="font-bold text-stone-900 text-base">{platillo.nombre}</h3>
                      <p className="text-sm text-stone-500 mt-1">{platillo.descripcion}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Columna derecha (1/3): Solicitud de reservación */}
            <aside className="bg-white rounded-2xl p-6 shadow-sm border border-stone-200 h-fit">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="text-amber-600" size={22} />
                <h2 className="text-xl font-bold text-stone-900">Reserva tu Mesa</h2>
              </div>

              {alerta && (
                <div
                  className={`p-3 rounded-xl text-sm mb-4 flex items-start gap-2 ${
                    alerta.tipo === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                  }`}
                >
                  {alerta.tipo === 'ok' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
                  <span>{alerta.texto}</span>
                </div>
              )}

              <form onSubmit={handleReservar} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">Tu Nombre</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Kevin Sandoval"
                    value={form.nombre_cliente}
                    onChange={(e) => setForm({ ...form, nombre_cliente: e.target.value })}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">Fecha</label>
                    <input
                      type="date"
                      required
                      value={form.fecha}
                      onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                      className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">Hora (8am-11pm)</label>
                    <input
                      type="time"
                      required
                      value={form.hora}
                      onChange={(e) => setForm({ ...form, hora: e.target.value })}
                      className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">Comensales</label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    required
                    value={form.num_personas}
                    onChange={(e) => setForm({ ...form, num_personas: Number(e.target.value) })}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">Notas (opcional)</label>
                  <textarea
                    rows="2"
                    placeholder="Ej. Mesa cerca de ventana, silla para bebé..."
                    value={form.notas}
                    onChange={(e) => setForm({ ...form, notas: e.target.value })}
                    className="w-full border border-stone-300 rounded-xl px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full bg-amber-500 hover:bg-amber-600 text-stone-950 font-bold py-2.5 rounded-xl transition cursor-pointer"
                >
                  Solicitar Reservación
                </button>
              </form>
            </aside>
          </div>
        ) : (
          /* VISTA OPERATIVA: ENCARGADO DE RESERVACIONES Y MESERO */
          <div className="space-y-8">
            {/* Mapa visual de mesas */}
            <section>
              <div className="flex items-center gap-2 mb-4">
                <LayoutGrid className="text-amber-600" size={22} />
                <h2 className="text-2xl font-bold text-stone-900">Mapa de Mesas en Tiempo Real</h2>
              </div>

              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
                {mesas.map((mesa) => (
                  <div
                    key={mesa.id}
                    className={`rounded-2xl p-5 border-2 transition ${colorMesa[mesa.estado]}`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs font-bold uppercase opacity-75">{mesa.ubicacion}</span>
                        <h3 className="text-xl font-extrabold">Mesa #{mesa.numero_mesa}</h3>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/80">
                        {mesa.estado}
                      </span>
                    </div>

                    <p className="text-sm mt-2 flex items-center gap-1.5 font-medium">
                      <Users size={16} /> Capacidad: {mesa.capacidad} personas
                    </p>

                    <div className="mt-4 flex gap-2">
                      {mesa.estado !== 'OCUPADA' && (
                        <button
                          onClick={() => handleCambiarEstadoMesa(mesa.id, 'OCUPADA')}
                          className="text-xs bg-stone-900 text-white px-3 py-1.5 rounded-lg hover:bg-stone-700 cursor-pointer"
                        >
                          Ocupar (Mesero)
                        </button>
                      )}
                      {mesa.estado !== 'DISPONIBLE' && (
                        <button
                          onClick={() => handleCambiarEstadoMesa(mesa.id, 'DISPONIBLE')}
                          className="text-xs bg-white border border-stone-400 text-stone-800 px-3 py-1.5 rounded-lg hover:bg-stone-100 cursor-pointer"
                        >
                          Liberar Mesa
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Gestión de Reservaciones */}
            <section className="bg-white rounded-2xl p-6 shadow-sm border border-stone-200">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="text-amber-600" size={22} />
                <h2 className="text-xl font-bold text-stone-900">Solicitudes de Reservación</h2>
              </div>

              {reservaciones.length === 0 ? (
                <p className="text-sm text-stone-500">Aún no hay reservaciones registradas. Crea una en el Portal Cliente.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-stone-200 text-stone-500 uppercase text-xs">
                      <tr>
                        <th className="py-3">Cliente</th>
                        <th className="py-3">Fecha y Hora</th>
                        <th className="py-3">Personas</th>
                        <th className="py-3">Estado</th>
                        <th className="py-3">Asignar Mesa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {reservaciones.map((res) => (
                        <tr key={res.id}>
                          <td className="py-3 font-medium">
                            {res.cliente_nombre} {res.cliente_apellido}
                            {res.notas && <p className="text-xs text-stone-400">Nota: {res.notas}</p>}
                          </td>
                          <td className="py-3">
                            {res.fecha.split('T')[0]} • <span className="font-semibold">{res.hora.slice(0, 5)}</span>
                          </td>
                          <td className="py-3">{res.num_personas} pers.</td>
                          <td className="py-3">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                res.estado === 'CONFIRMADA'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {res.estado} {res.numero_mesa ? `(Mesa #${res.numero_mesa})` : ''}
                            </span>
                          </td>
                          <td className="py-3">
                            {res.estado === 'PENDIENTE' ? (
                              <div className="flex items-center gap-2">
                                <select
                                  value={mesaSeleccionada[res.id] || ''}
                                  onChange={(e) =>
                                    setMesaSeleccionada({ ...mesaSeleccionada, [res.id]: e.target.value })
                                  }
                                  className="border border-stone-300 rounded-lg px-2 py-1 text-xs"
                                >
                                  <option value="">Elegir mesa...</option>
                                  {mesas
                                    .filter((m) => m.estado === 'DISPONIBLE' && m.capacidad >= res.num_personas)
                                    .map((m) => (
                                      <option key={m.id} value={m.id}>
                                        Mesa #{m.numero_mesa} ({m.capacidad} pers.)
                                      </option>
                                    ))}
                                </select>
                                <button
                                  onClick={() => handleAsignarMesa(res.id)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                                >
                                  Confirmar
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-stone-400">Asignada</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}