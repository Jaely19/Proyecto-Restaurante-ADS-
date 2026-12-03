const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/auth.middleware');

// 1. Obtener menú y detectar franja horaria activa (Regla Sec. 4 del SRS)
router.get('/menu', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM platillos WHERE disponible = TRUE ORDER BY id ASC'
    );

    const horaActual = new Date().getHours();
    let franjaActiva = 'CERRADO';
    if (horaActual >= 8 && horaActual < 12) franjaActiva = 'DESAYUNO';
    else if (horaActual >= 12 && horaActual < 18) franjaActiva = 'COMIDA';
    else if (horaActual >= 18 && horaActual < 23) franjaActiva = 'CENA';

    res.json({ franjaActiva, platillos: rows });
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 2. Obtener todas las mesas y su estado actual (Solo Encargado / Mesero)
router.get('/mesas', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM mesas ORDER BY numero_mesa ASC'
    );
    res.json(rows);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 3. Cambiar estado de una mesa (Mesero / Encargado)
router.patch('/mesas/:id/estado', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;
  try {
    const { rows } = await pool.query(
      'UPDATE mesas SET estado = $1 WHERE id = $2 RETURNING *',
      [estado, id]
    );
    res.json(rows[0]);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 4. Listar reservaciones (Encargado/Mesero ven todas; Cliente solo las suyas)
router.get('/reservaciones', verifyToken, async (req, res) => {
  try {
    const isStaff = ['ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'].includes(req.user.rol);
    const query = `
      SELECT r.*, u.nombre AS cliente_nombre, u.apellido AS cliente_apellido, m.numero_mesa
      FROM reservaciones r
      JOIN usuarios u ON r.cliente_id = u.id
      LEFT JOIN mesas m ON r.mesa_id = m.id
      ${isStaff ? '' : 'WHERE r.cliente_id = $1'}
      ORDER BY r.creado_en DESC
    `;
    const params = isStaff ? [] : [req.user.id];
    const { rows } = await pool.query(query, params);
    res.json(rows);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 5. Crear nueva reservación (Cliente autenticado) validando horario 08:00 a 23:00
router.post('/reservaciones', verifyToken, requireRole('CLIENTE'), async (req, res) => {
  const { fecha, hora, num_personas, notas } = req.body;

  if (!hora || hora < '08:00' || hora > '23:00') {
    return res.status(400).json({
      error: 'Fuera de horario operativo. Solo aceptamos reservaciones de 8:00 a.m. a 11:00 p.m.'
    });
  }

  try {
    const nuevaReserva = await pool.query(
      `INSERT INTO reservaciones (cliente_id, fecha, hora, num_personas, notas)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, fecha, hora, num_personas, notas || null]
    );

    res.status(201).json(nuevaReserva.rows[0]);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

// 6. Asignar mesa y confirmar reservación (Encargado / Mesero)
router.patch('/reservaciones/:id/asignar', verifyToken, requireRole('ENCARGADO_RESERVACIONES', 'MESERO', 'ADMIN'), async (req, res) => {
  const { id } = req.params;
  const { mesa_id } = req.body;

  try {
    const reserva = await pool.query(
      `UPDATE reservaciones SET mesa_id = $1, estado = 'CONFIRMADA'
       WHERE id = $2 RETURNING *`,
      [mesa_id, id]
    );

    await pool.query(
      "UPDATE mesas SET estado = 'RESERVADA' WHERE id = $1",
      [mesa_id]
    );

    res.json(reserva.rows[0]);
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en la base de datos.';
    res.status(500).json({ error: message });
  }
});

module.exports = router;