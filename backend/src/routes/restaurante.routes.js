const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

const ESTADOS_MESA = ['DISPONIBLE', 'RESERVADA', 'OCUPADA'];
const ESTADOS_RESERVA_STAFF = ['PENDIENTE', 'CONFIRMADA', 'RECHAZADA', 'CANCELADA', 'COMPLETADA', 'NO_SHOW'];

function obtenerFechaHoyLocal() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City'
  }).format(new Date());
}

function esIdValido(id) {
  const num = Number(id);
  return Number.isInteger(num) && num > 0;
}

// Cancela automáticamente reservaciones que superaron los 15 minutos de tolerancia y libera su mesa
async function liberarReservasVencidas() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: vencidas } = await client.query(
      `UPDATE reservaciones
       SET estado = 'CANCELADA',
           notas = CASE
             WHEN notas IS NULL OR notas = '' THEN 'Cancelada automáticamente (tolerancia de 15 min vencida)'
             WHEN notas NOT LIKE '%tolerancia de 15 min%' THEN notas || ' | Cancelada automáticamente (tolerancia de 15 min vencida)'
             ELSE notas
           END
       WHERE estado IN ('PENDIENTE', 'CONFIRMADA')
         AND (fecha + hora) + INTERVAL '15 minutes' < (NOW() AT TIME ZONE 'America/Mexico_City')
       RETURNING mesa_id, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha_formato`
    );

    const hoy = obtenerFechaHoyLocal();
    const mesasALiberar = vencidas
      .filter((r) => r.mesa_id && r.fecha_formato === hoy)
      .map((r) => r.mesa_id);

    if (mesasALiberar.length > 0) {
      await client.query(
        "UPDATE mesas SET estado = 'DISPONIBLE' WHERE id = ANY($1::int[]) AND estado = 'RESERVADA'",
        [mesasALiberar]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error liberando reservas vencidas:', err);
  } finally {
    client.release();
  }
}

// 1. Obtener menú y detectar franja horaria activa
router.get('/menu', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM platillos WHERE disponible = TRUE ORDER BY id ASC'
    );

    const horaLocal = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Mexico_City',
        hour: '2-digit',
        hour12: false,
      }).format(new Date())
    );

    let franjaActiva = 'CERRADO';
    if (horaLocal >= 8 && horaLocal < 12) franjaActiva = 'DESAYUNO';
    else if (horaLocal >= 12 && horaLocal < 18) franjaActiva = 'COMIDA';
    else if (horaLocal >= 18 && horaLocal < 23) franjaActiva = 'CENA';

    res.json({ franjaActiva, platillos: rows });
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 2. Obtener todas las mesas y su estado actual
router.get('/mesas', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  try {
    await liberarReservasVencidas();
    const { rows } = await pool.query('SELECT * FROM mesas ORDER BY numero_mesa ASC');
    res.json(rows);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 3. Cambiar estado de una mesa
router.patch('/mesas/:id/estado', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body || {};

  if (!esIdValido(id)) {
    return res.status(400).json({ error: 'ID de mesa inválido.' });
  }
  if (!ESTADOS_MESA.includes(estado)) {
    return res.status(400).json({
      error: `Estado de mesa inválido. Valores permitidos: ${ESTADOS_MESA.join(', ')}.`
    });
  }

  try {
    const { rows } = await pool.query(
      'UPDATE mesas SET estado = $1 WHERE id = $2 RETURNING *',
      [estado, id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Mesa no encontrada.' });
    }

    res.json(rows[0]);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 4. Listar reservaciones con sus platillos pre-ordenados
router.get('/reservaciones', verifyToken, async (req, res) => {
  try {
    await liberarReservasVencidas();

    const isStaff = ['ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'].includes(req.user.rol);
    const { estado, fecha } = req.query;

    const conditions = [];
    const params = [];

    if (!isStaff) {
      params.push(req.user.id);
      conditions.push(`r.cliente_id = $${params.length}`);
    }
    if (estado) {
      params.push(estado);
      conditions.push(`r.estado = $${params.length}`);
    }
    if (fecha) {
      params.push(fecha);
      conditions.push(`r.fecha = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `
      SELECT r.*,
             TO_CHAR(r.fecha, 'YYYY-MM-DD') AS fecha_formato,
             u.nombre AS cliente_nombre,
             u.apellido AS cliente_apellido,
             m.numero_mesa,
             m.ubicacion AS mesa_ubicacion,
             COALESCE(
               JSON_AGG(
                 JSON_BUILD_OBJECT(
                   'platillo_id', p.id,
                   'nombre', p.nombre,
                   'precio', p.precio,
                   'cantidad', rp.cantidad
                 )
               ) FILTER (WHERE rp.id IS NOT NULL),
               '[]'
             ) AS platillos
      FROM reservaciones r
      JOIN usuarios u ON r.cliente_id = u.id
      LEFT JOIN mesas m ON r.mesa_id = m.id
      LEFT JOIN reservacion_platillos rp ON rp.reservacion_id = r.id
      LEFT JOIN platillos p ON p.id = rp.platillo_id
      ${whereClause}
      GROUP BY r.id, u.id, m.id
      ORDER BY r.fecha ASC, r.hora ASC, r.creado_en DESC
    `;

    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 5. Crear nueva reservación (2 horas de anticipación + platillos opcionales)
router.post('/reservaciones', verifyToken, requireRole('CLIENTE'), async (req, res) => {
  const { fecha, hora, num_personas, notas, platillos } = req.body || {};

  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return res.status(400).json({ error: 'Fecha inválida. Usa el formato YYYY-MM-DD.' });
  }
  if (!hora || !/^\d{2}:\d{2}$/.test(hora) || hora < '08:00' || hora > '23:00') {
    return res.status(400).json({
      error: 'Fuera de horario operativo. Solo aceptamos reservaciones de 8:00 a.m. a 11:00 p.m.'
    });
  }

  const personas = parseInt(num_personas, 10);
  if (!Number.isInteger(personas) || personas <= 0) {
    return res.status(400).json({ error: 'El número de personas debe ser mayor a 0.' });
  }

  const client = await pool.connect();
  try {
    // Validar 2 horas de anticipación en horario local de México
    const anticipacionCheck = await client.query(
      `SELECT (($1::date + $2::time) >= (NOW() AT TIME ZONE 'America/Mexico_City') + INTERVAL '2 hours') AS valida`,
      [fecha, hora]
    );
    if (!anticipacionCheck.rows[0].valida) {
      return res.status(400).json({
        error: 'Debes hacer tu reservación con al menos 2 horas de anticipación.'
      });
    }

    const capacidadCheck = await client.query(
      'SELECT 1 FROM mesas WHERE capacidad >= $1 LIMIT 1',
      [personas]
    );
    if (capacidadCheck.rows.length === 0) {
      return res.status(400).json({
        error: `No contamos con mesas individuales con capacidad para ${personas} personas.`
      });
    }

    await client.query('BEGIN');

    const nuevaReserva = await client.query(
      `INSERT INTO reservaciones (cliente_id, fecha, hora, num_personas, notas)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, fecha, hora, personas, notas?.trim() || null]
    );
    const reserva = nuevaReserva.rows[0];

    if (Array.isArray(platillos) && platillos.length > 0) {
      for (const item of platillos) {
        const platilloId = parseInt(item.platillo_id, 10);
        const cantidad = parseInt(item.cantidad, 10);
        if (!Number.isInteger(platilloId) || !Number.isInteger(cantidad) || cantidad <= 0) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Datos de platillos inválidos.' });
        }

        const platilloExiste = await client.query(
          'SELECT id FROM platillos WHERE id = $1 AND disponible = TRUE',
          [platilloId]
        );
        if (platilloExiste.rows.length === 0) {
          await client.query('ROLLBACK');
          return res.status(400).json({ error: 'Uno de los platillos seleccionados no está disponible.' });
        }

        await client.query(
          `INSERT INTO reservacion_platillos (reservacion_id, platillo_id, cantidad)
           VALUES ($1, $2, $3)
           ON CONFLICT (reservacion_id, platillo_id)
           DO UPDATE SET cantidad = reservacion_platillos.cantidad + EXCLUDED.cantidad`,
          [reserva.id, platilloId, cantidad]
        );
      }
    }

    await client.query('COMMIT');
    res.status(201).json(reserva);
  } catch (error) {
    await client.query('ROLLBACK');
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  } finally {
    client.release();
  }
});

// 6. Asignar mesa y confirmar reservación
router.patch('/reservaciones/:id/asignar', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { mesa_id } = req.body || {};

  if (!esIdValido(id) || !esIdValido(mesa_id)) {
    return res.status(400).json({ error: 'ID de reservación o mesa inválido.' });
  }

  await liberarReservasVencidas();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const reservaRes = await client.query(
      `SELECT *, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha_formato
       FROM reservaciones WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (reservaRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservación no encontrada.' });
    }

    const reserva = reservaRes.rows[0];
    if (['CANCELADA', 'RECHAZADA', 'COMPLETADA', 'NO_SHOW'].includes(reserva.estado)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `No se puede asignar mesa a una reservación en estado ${reserva.estado}.`
      });
    }

    const mesaRes = await client.query('SELECT * FROM mesas WHERE id = $1 FOR UPDATE', [mesa_id]);
    if (mesaRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Mesa no encontrada.' });
    }

    const mesa = mesaRes.rows[0];
    if (mesa.capacidad < reserva.num_personas) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `La mesa ${mesa.numero_mesa} tiene capacidad para ${mesa.capacidad} personas y la reserva es para ${reserva.num_personas}.`
      });
    }

    const conflictoRes = await client.query(
      `SELECT id, hora FROM reservaciones
       WHERE mesa_id = $1
         AND fecha = $2
         AND id <> $3
         AND estado = 'CONFIRMADA'
         AND ABS(EXTRACT(EPOCH FROM (hora - $4::time))) < 7200`,
      [mesa_id, reserva.fecha, id, reserva.hora]
    );
    if (conflictoRes.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        error: `La mesa ${mesa.numero_mesa} ya está reservada cerca de ese horario (${conflictoRes.rows[0].hora}).`
      });
    }

    const actualizada = await client.query(
      `UPDATE reservaciones SET mesa_id = $1, estado = 'CONFIRMADA'
       WHERE id = $2 RETURNING *`,
      [mesa_id, id]
    );

    const hoy = obtenerFechaHoyLocal();
    if (reserva.fecha_formato === hoy && mesa.estado === 'DISPONIBLE') {
      await client.query("UPDATE mesas SET estado = 'RESERVADA' WHERE id = $1", [mesa_id]);
    }

    await client.query('COMMIT');
    res.json(actualizada.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  } finally {
    client.release();
  }
});

// 7. Cambiar estado de una reservación (Llegó/Completar, Rechazar, No-Show)
router.patch('/reservaciones/:id/estado', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body || {};

  if (!esIdValido(id)) {
    return res.status(400).json({ error: 'ID de reservación inválido.' });
  }
  if (!ESTADOS_RESERVA_STAFF.includes(estado)) {
    return res.status(400).json({
      error: `Estado inválido. Valores permitidos: ${ESTADOS_RESERVA_STAFF.join(', ')}.`
    });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `UPDATE reservaciones SET estado = $1 WHERE id = $2
       RETURNING *, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha_formato`,
      [estado, id]
    );
    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservación no encontrada.' });
    }

    const reserva = rows[0];
    const hoy = obtenerFechaHoyLocal();

    if (reserva.mesa_id && reserva.fecha_formato === hoy) {
      if (estado === 'COMPLETADA') {
        await client.query("UPDATE mesas SET estado = 'OCUPADA' WHERE id = $1", [reserva.mesa_id]);
      } else if (['CANCELADA', 'RECHAZADA', 'NO_SHOW'].includes(estado)) {
        await client.query(
          "UPDATE mesas SET estado = 'DISPONIBLE' WHERE id = $1 AND estado = 'RESERVADA'",
          [reserva.mesa_id]
        );
      }
    }

    await client.query('COMMIT');
    res.json(reserva);
  } catch (error) {
    await client.query('ROLLBACK');
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  } finally {
    client.release();
  }
});

// 8. Cancelar su propia reservación (Cliente autenticado)
router.patch('/reservaciones/:id/cancelar', verifyToken, requireRole('CLIENTE'), async (req, res) => {
  const { id } = req.params;

  if (!esIdValido(id)) {
    return res.status(400).json({ error: 'ID de reservación inválido.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const actual = await client.query(
      `SELECT *, TO_CHAR(fecha, 'YYYY-MM-DD') AS fecha_formato
       FROM reservaciones WHERE id = $1 AND cliente_id = $2 FOR UPDATE`,
      [id, req.user.id]
    );
    if (actual.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservación no encontrada.' });
    }

    const reserva = actual.rows[0];
    if (!['PENDIENTE', 'CONFIRMADA'].includes(reserva.estado)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: `No se puede cancelar una reservación en estado ${reserva.estado}.`
      });
    }

    const { rows } = await client.query(
      "UPDATE reservaciones SET estado = 'CANCELADA' WHERE id = $1 RETURNING *",
      [id]
    );

    const hoy = obtenerFechaHoyLocal();
    if (reserva.mesa_id && reserva.fecha_formato === hoy) {
      await client.query(
        "UPDATE mesas SET estado = 'DISPONIBLE' WHERE id = $1 AND estado = 'RESERVADA'",
        [reserva.mesa_id]
      );
    }

    await client.query('COMMIT');
    res.json(rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  } finally {
    client.release();
  }
});

module.exports = router;