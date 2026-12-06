import { useEffect, useState } from 'react';
import { Clock, Users, LayoutGrid, CheckCircle, AlertCircle } from 'lucide-react';
import api from '../api/client';

const badgeEstado = {
  PENDIENTE: 'bg-amber-100 text-amber-800',
  CONFIRMADA: 'bg-emerald-100 text-emerald-800',
  COMPLETADA: 'bg-sky-100 text-sky-800',
  CANCELADA: 'bg-stone-200 text-stone-700',
  RECHAZADA: 'bg-rose-100 text-rose-800',
  NO_SHOW: 'bg-rose-100 text-rose-800',
};

export default function OperativoPortal({ onFranjaChange }) {
  const [mesas, setMesas] = useState([]);
  const [reservaciones, setReservaciones] = useState([]);
  const [mesaSeleccionada, setMesaSeleccionada] = useState({});
  const [filtroEstado, setFiltroEstado] = useState('TODAS');
  const [filtroFecha, setFiltroFecha] = useState('');
  const [alerta, setAlerta] = useState(null);

  const cargarDatos = async () => {
    try {
      const [resMenu, resMesas, resReservas] = await Promise.all([
        api.get('/menu'),
        api.get('/mesas'),
        api.get('/reservaciones'),
      ]);
      onFranjaChange?.(resMenu.data.franjaActiva);
      setMesas(resMesas.data);
      setReservaciones(resReservas.data);
    } catch (err) {
      console.error('Error cargando datos operativos:', err);
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'Error al cargar los datos operativos.',
      });
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const handleAsignarMesa = async (reservaId) => {
    const mesaId = mesaSeleccionada[reservaId];
    if (!mesaId) {
      setAlerta({ tipo: 'error', texto: 'Selecciona una mesa antes de confirmar.' });
      return;
    }
    setAlerta(null);
    try {
      await api.patch(`/reservaciones/${reservaId}/asignar`, { mesa_id: Number(mesaId) });
      setAlerta({ tipo: 'ok', texto: 'Mesa asignada y reservación confirmada.' });
      await cargarDatos();
    } catch (err) {
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'No se pudo asignar la mesa.',
      });
    }
  };

  const handleCambiarEstadoReserva = async (reservaId, nuevoEstado) => {
    setAlerta(null);
    try {
      await api.patch(`/reservaciones/${reservaId}/estado`, { estado: nuevoEstado });
      setAlerta({ tipo: 'ok', texto: `Reservación marcada como ${nuevoEstado}.` });
      await cargarDatos();
    } catch (err) {
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'No se pudo actualizar el estado.',
      });
    }
  };

  const handleCambiarEstadoMesa = async (mesaId, nuevoEstado) => {
    setAlerta(null);
    try {
      await api.patch(`/mesas/${mesaId}/estado`, { estado: nuevoEstado });
      await cargarDatos();
    } catch (err) {
      setAlerta({
        tipo: 'error',
        texto: err.response?.data?.error || 'No se pudo cambiar el estado de la mesa.',
      });
    }
  };

  const colorMesa = {
    DISPONIBLE: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    RESERVADA: 'border-amber-300 bg-amber-50 text-amber-900',
    OCUPADA: 'border-rose-300 bg-rose-50 text-rose-900',
  };

  const reservacionesFiltradas = reservaciones.filter((res) => {
    const fechaRes = res.fecha_formato || res.fecha.split('T')[0];
    const coincideEstado = filtroEstado === 'TODAS' || res.estado === filtroEstado;
    const coincideFecha = !filtroFecha || fechaRes === filtroFecha;
    return coincideEstado && coincideFecha;
  });

  return (
    <div className="space-y-8">
      {alerta && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-center gap-2 border ${
            alerta.tipo === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {alerta.tipo === 'ok' ? <CheckCircle size={18} /> : <AlertCircle size={18} />}
          <span>{alerta.texto}</span>
        </div>
      )}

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
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <Clock className="text-amber-600" size={22} />
            <h2 className="text-xl font-bold text-stone-900">Solicitudes de Reservación</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="TODAS">Todos los estados</option>
              <option value="PENDIENTE">Pendientes</option>
              <option value="CONFIRMADA">Confirmadas</option>
              <option value="COMPLETADA">Completadas</option>
              <option value="CANCELADA">Canceladas</option>
              <option value="RECHAZADA">Rechazadas</option>
              <option value="NO_SHOW">No-Show</option>
            </select>

            <input
              type="date"
              value={filtroFecha}
              onChange={(e) => setFiltroFecha(e.target.value)}
              className="border border-stone-300 rounded-lg px-2.5 py-1.5 text-xs"
            />

            {filtroFecha && (
              <button
                onClick={() => setFiltroFecha('')}
                className="text-xs text-stone-500 hover:text-stone-800 underline cursor-pointer"
              >
                Limpiar fecha
              </button>
            )}
          </div>
        </div>

        {reservacionesFiltradas.length === 0 ? (
          <p className="text-sm text-stone-500">No hay reservaciones que coincidan con el filtro.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 text-stone-500 uppercase text-xs">
                <tr>
                  <th className="py-3">Cliente</th>
                  <th className="py-3">Fecha y Hora</th>
                  <th className="py-3">Personas</th>
                  <th className="py-3">Estado</th>
                  <th className="py-3">Acciones / Mesa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {reservacionesFiltradas.map((res) => (
                  <tr key={res.id}>
                    <td className="py-3 font-medium">
                      {res.cliente_nombre} {res.cliente_apellido}
                      {res.notas && <p className="text-xs text-stone-400">Nota: {res.notas}</p>}
                    </td>
                    <td className="py-3">
                      {(res.fecha_formato || res.fecha.split('T')[0])} • <span className="font-semibold">{res.hora.slice(0, 5)}</span>
                    </td>
                    <td className="py-3">{res.num_personas} pers.</td>
                    <td className="py-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          badgeEstado[res.estado] || 'bg-stone-100 text-stone-800'
                        }`}
                      >
                        {res.estado} {res.numero_mesa ? `(Mesa #${res.numero_mesa})` : ''}
                      </span>
                    </td>
                    <td className="py-3">
                      {res.estado === 'PENDIENTE' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={mesaSeleccionada[res.id] || ''}
                            onChange={(e) =>
                              setMesaSeleccionada({ ...mesaSeleccionada, [res.id]: e.target.value })
                            }
                            className="border border-stone-300 rounded-lg px-2 py-1 text-xs"
                          >
                            <option value="">Elegir mesa...</option>
                            {mesas
                              .filter((m) => m.capacidad >= res.num_personas)
                              .map((m) => (
                                <option key={m.id} value={m.id}>
                                  Mesa #{m.numero_mesa} ({m.capacidad} pers. • {m.estado})
                                </option>
                              ))}
                          </select>
                          <button
                            onClick={() => handleAsignarMesa(res.id)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            onClick={() => handleCambiarEstadoReserva(res.id, 'RECHAZADA')}
                            className="bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Rechazar
                          </button>
                        </div>
                      )}

                      {res.estado === 'CONFIRMADA' && (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={() => handleCambiarEstadoReserva(res.id, 'COMPLETADA')}
                            className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Completar
                          </button>
                          <button
                            onClick={() => handleCambiarEstadoReserva(res.id, 'NO_SHOW')}
                            className="bg-stone-600 hover:bg-stone-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            No-Show
                          </button>
                        </div>
                      )}

                      {!['PENDIENTE', 'CONFIRMADA'].includes(res.estado) && (
                        <span className="text-xs text-stone-400">Sin acciones</span>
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