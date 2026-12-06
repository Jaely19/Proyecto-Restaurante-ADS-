import { useEffect, useState } from 'react';
import { Calendar, CheckCircle, AlertCircle, Clock, XCircle, Plus, Minus, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

function obtenerFechaHoyLocal() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
  }).format(new Date());
}

const badgeEstado = {
  PENDIENTE: 'bg-amber-100 text-amber-800',
  CONFIRMADA: 'bg-emerald-100 text-emerald-800',
  COMPLETADA: 'bg-sky-100 text-sky-800',
  CANCELADA: 'bg-stone-200 text-stone-700',
  RECHAZADA: 'bg-rose-100 text-rose-800',
  NO_SHOW: 'bg-rose-100 text-rose-800',
};

export default function ClientePortal({ onFranjaChange }) {
  const { user } = useAuth();
  const hoy = obtenerFechaHoyLocal();

  const [menuData, setMenuData] = useState({ franjaActiva: '', platillos: [] });
  const [filtroHorario, setFiltroHorario] = useState('MENU_DEL_DIA');
  const [misReservas, setMisReservas] = useState([]);
  const [platillosSeleccionados, setPlatillosSeleccionados] = useState([]);
  const [alerta, setAlerta] = useState(null);

  const [form, setForm] = useState({
    fecha: hoy,
    hora: '14:00',
    num_personas: 2,
    notas: '',
  });

  const cargarDatos = async () => {
    try {
      const [resMenu, resReservas] = await Promise.all([
        api.get('/menu'),
        api.get('/reservaciones'),
      ]);
      setMenuData(resMenu.data);
      onFranjaChange?.(resMenu.data.franjaActiva);
      setMisReservas(resReservas.data);
    } catch (err) {
      console.error('Error cargando datos del cliente:', err);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const agregarPlatillo = (platillo) => {
    setPlatillosSeleccionados((prev) => {
      const existente = prev.find((item) => item.id === platillo.id);
      if (existente) {
        return prev.map((item) =>
          item.id === platillo.id ? { ...item, cantidad: item.cantidad + 1 } : item
        );
      }
      return [...prev, { ...platillo, cantidad: 1 }];
    });
  };

  const cambiarCantidadPlatillo = (id, delta) => {
    setPlatillosSeleccionados((prev) =>
      prev
        .map((item) => (item.id === id ? { ...item, cantidad: item.cantidad + delta } : item))
        .filter((item) => item.cantidad > 0)
    );
  };

  const handleReservar = async (e) => {
    e.preventDefault();
    setAlerta(null);

    const fechaHoraReserva = new Date(`${form.fecha}T${form.hora}:00-06:00`);
    const diferenciaHoras = (fechaHoraReserva.getTime() - Date.now()) / (1000 * 60 * 60);
    if (diferenciaHoras < 2) {
      setAlerta({
        tipo: 'error',
        texto: 'Debes hacer tu reservación con al menos 2 horas de anticipación.',
      });
      return;
    }

    try {
      await api.post('/reservaciones', {
        ...form,
        platillos: platillosSeleccionados.map((p) => ({
          platillo_id: p.id,
          cantidad: p.cantidad,
        })),
      });
      setAlerta({
        tipo: 'ok',
        texto: '¡Solicitud de reservación enviada! Recuerda que tienes 15 minutos de tolerancia al llegar.',
      });
      setForm({ ...form, notas: '' });
      setPlatillosSeleccionados([]);
      await cargarDatos();
    } catch (err) {
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'No se pudo crear la reservación.',
      });
    }
  };

  const handleCancelar = async (reservaId) => {
    setAlerta(null);
    try {
      await api.patch(`/reservaciones/${reservaId}/cancelar`);
      setAlerta({ tipo: 'ok', texto: 'Reservación cancelada correctamente.' });
      await cargarDatos();
    } catch (err) {
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'No se pudo cancelar la reservación.',
      });
    }
  };

  const platillosFiltrados =
    filtroHorario === 'TODOS'
      ? menuData.platillos
      : filtroHorario === 'MENU_DEL_DIA'
      ? menuData.franjaActiva && menuData.franjaActiva !== 'CERRADO'
        ? menuData.platillos.filter((p) => p.categoria_horario === menuData.franjaActiva)
        : menuData.platillos
      : menuData.platillos.filter((p) => p.categoria_horario === filtroHorario);

  const totalPreorden = platillosSeleccionados.reduce(
    (acc, p) => acc + Number(p.precio) * p.cantidad,
    0
  );

  return (
    <div className="space-y-8">
      <div className="grid lg:grid-cols-3 gap-8">
        {/* Columna izquierda (2/3): Menú del día y selección */}
        <section className="lg:col-span-2 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-stone-900">Menú del Día</h2>
              {menuData.franjaActiva && (
                <p className="text-xs text-stone-500">
                  Franja actual: <span className="font-semibold text-amber-700">{menuData.franjaActiva}</span>
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'MENU_DEL_DIA', label: 'Menú de hoy (Activo)' },
                { id: 'TODOS', label: 'Todos' },
                { id: 'DESAYUNO', label: 'Desayuno (8-12)' },
                { id: 'COMIDA', label: 'Comida (12-6)' },
                { id: 'CENA', label: 'Cena (6-11)' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setFiltroHorario(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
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
                className="bg-white rounded-2xl p-5 shadow-sm border border-stone-200 flex flex-col justify-between gap-3"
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

                <button
                  type="button"
                  onClick={() => agregarPlatillo(platillo)}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-xs font-bold bg-stone-100 hover:bg-amber-100 text-stone-800 transition cursor-pointer"
                >
                  <Plus size={14} /> Agregar a mi reservación
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Columna derecha (1/3): Solicitud de reservación */}
        <aside className="bg-white rounded-2xl p-6 shadow-sm border border-stone-200 h-fit">
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="text-amber-600" size={22} />
            <h2 className="text-xl font-bold text-stone-900">Reserva tu Mesa</h2>
          </div>
          <p className="text-xs text-stone-500 mb-3">
            Reservando como <span className="font-semibold text-stone-700">{user?.nombre} {user?.apellido}</span>
          </p>

          <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-3 text-xs mb-4">
            <strong>Reglas:</strong> Reserva mínimo con <strong>2 horas de anticipación</strong>. Al llegar cuentas con <strong>15 minutos de tolerancia</strong> o la mesa se libera automáticamente.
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase text-stone-500 mb-1">Fecha</label>
                <input
                  type="date"
                  min={hoy}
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
                  min="08:00"
                  max="23:00"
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

            {/* Platillos agregados a la reserva */}
            <div className="border-t border-stone-200 pt-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold uppercase text-stone-500">
                  Platillos agregados ({platillosSeleccionados.length})
                </span>
                {totalPreorden > 0 && (
                  <span className="text-xs font-bold text-stone-900">
                    Total: ${totalPreorden.toFixed(2)}
                  </span>
                )}
              </div>

              {platillosSeleccionados.length === 0 ? (
                <p className="text-xs text-stone-400">
                  Opcional: agrega platillos desde el menú de la izquierda.
                </p>
              ) : (
                <ul className="space-y-2 max-h-40 overflow-y-auto pr-1">
                  {platillosSeleccionados.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between text-xs bg-stone-50 px-2.5 py-1.5 rounded-lg border border-stone-200"
                    >
                      <span className="font-medium text-stone-800 truncate mr-2">
                        {item.nombre}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => cambiarCantidadPlatillo(item.id, -1)}
                          className="p-1 rounded bg-white border border-stone-300 cursor-pointer"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="font-bold w-4 text-center">{item.cantidad}</span>
                        <button
                          type="button"
                          onClick={() => cambiarCantidadPlatillo(item.id, 1)}
                          className="p-1 rounded bg-white border border-stone-300 cursor-pointer"
                        >
                          <Plus size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => cambiarCantidadPlatillo(item.id, -item.cantidad)}
                          className="p-1 text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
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

      {/* Mis reservaciones */}
      <section className="bg-white rounded-2xl p-6 shadow-sm border border-stone-200">
        <div className="flex items-center gap-2 mb-4">
          <Clock className="text-amber-600" size={20} />
          <h2 className="text-lg font-bold text-stone-900">Mis Reservaciones</h2>
        </div>
        {misReservas.length === 0 ? (
          <p className="text-sm text-stone-500">Aún no tienes reservaciones registradas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-stone-500 uppercase text-xs">
                <tr>
                  <th className="py-2.5">Fecha y Hora</th>
                  <th className="py-2.5">Personas</th>
                  <th className="py-2.5">Platillos / Notas</th>
                  <th className="py-2.5">Estado</th>
                  <th className="py-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {misReservas.map((res) => (
                  <tr key={res.id}>
                    <td className="py-2.5">
                      {(res.fecha_formato || res.fecha.split('T')[0])} • <span className="font-semibold">{res.hora.slice(0, 5)}</span>
                    </td>
                    <td className="py-2.5">{res.num_personas} pers.</td>
                    <td className="py-2.5 text-stone-600">
                      {Array.isArray(res.platillos) && res.platillos.length > 0 && (
                        <ul className="text-xs text-stone-700 mb-1">
                          {res.platillos.map((p) => (
                            <li key={p.platillo_id}>• {p.cantidad}x {p.nombre}</li>
                          ))}
                        </ul>
                      )}
                      <span className="text-xs text-stone-400">{res.notas || (res.platillos?.length ? '' : '-')}</span>
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          badgeEstado[res.estado] || 'bg-stone-100 text-stone-800'
                        }`}
                      >
                        {res.estado}
                        {res.numero_mesa ? ` • Mesa #${res.numero_mesa}${res.mesa_ubicacion ? ` (${res.mesa_ubicacion})` : ''}` : ''}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {['PENDIENTE', 'CONFIRMADA'].includes(res.estado) && (
                        <button
                          onClick={() => handleCancelar(res.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-800 cursor-pointer"
                        >
                          <XCircle size={14} /> Cancelar
                        </button>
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
  );
}