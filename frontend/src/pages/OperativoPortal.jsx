import { useEffect, useState } from 'react';
import { Clock, Users, LayoutGrid } from 'lucide-react';
import api from '../api/client';

export default function OperativoPortal({ onFranjaChange }) {
  const [mesas, setMesas] = useState([]);
  const [reservaciones, setReservaciones] = useState([]);
  const [mesaSeleccionada, setMesaSeleccionada] = useState({});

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
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const handleAsignarMesa = async (reservaId) => {
    const mesaId = mesaSeleccionada[reservaId];
    if (!mesaId) return;
    await api.patch(`/reservaciones/${reservaId}/asignar`, { mesa_id: mesaId });
    cargarDatos();
  };

  const handleCambiarEstadoMesa = async (mesaId, nuevoEstado) => {
    await api.patch(`/mesas/${mesaId}/estado`, { estado: nuevoEstado });
    cargarDatos();
  };

  const colorMesa = {
    DISPONIBLE: 'border-emerald-300 bg-emerald-50 text-emerald-900',
    RESERVADA: 'border-amber-300 bg-amber-50 text-amber-900',
    OCUPADA: 'border-rose-300 bg-rose-50 text-rose-900',
  };

  return (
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
          <p className="text-sm text-stone-500">Aún no hay reservaciones registradas.</p>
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
  );
}
