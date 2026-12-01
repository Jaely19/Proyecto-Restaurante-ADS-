const express = require('express');
const router = express.Router();
const pool = require('../config/db');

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
    res.status(500).json({ error: error.message });
  }
});

// 2. Obtener todas las mesas y su estado actual
router.get('/mesas', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT * FROM mesas ORDER BY numero_mesa ASC'
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Cambiar estado de una mesa (Mesero / Encargado)
router.patch('/mesas/:id/estado', async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;
  try {
    const { rows } = await pool.query(
      'UPDATE mesas SET estado = $1 WHERE id = $2 RETURNING *',
      [estado, id]
    );
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 4. Listar reservaciones con datos de cliente y mesa asignada
router.get('/reservaciones', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT r.*, u.nombre AS cliente_nombre, u.apellido AS cliente_apellido, m.numero_mesa
      FROM reservaciones r
      JOIN usuarios u ON r.cliente_id = u.id
      LEFT JOIN mesas m ON r.mesa_id = m.id
      ORDER BY r.creado_en DESC
    `);
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 5. Crear nueva reservación (Cliente) validando horario 08:00 a 23:00
router.post('/reservaciones', async (req, res) => {
  const { nombre_cliente, fecha, hora, num_personas, notas } = req.body;

  if (!hora || hora < '08:00' || hora > '23:00') {
    return res.status(400).json({
      error: 'Fuera de horario operativo. Solo aceptamos reservaciones de 8:00 a.m. a 11:00 p.m.'
    });
  }

  try {
    // Busca o crea un cliente invitado si aún no se usa el login
    const correoTemp = `${nombre_cliente.trim().toLowerCase().replace(/\s+/g, '.')}@cliente.com`;
    let cliente = await pool.query('SELECT id FROM usuarios WHERE correo = $1', [correoTemp]);

    if (cliente.rows.length === 0) {
      const rolCliente = await pool.query("SELECT id FROM roles WHERE nombre = 'CLIENTE'");
      cliente = await pool.query(
        `INSERT INTO usuarios (nombre, apellido, correo, password_hash, rol_id)
         VALUES ($1, 'Invitado', $2, 'hash_temporal', $3) RETURNING id`,
        [nombre_cliente.trim(), correoTemp, rolCliente.rows[0].id]
      );
    }

    const clienteId = cliente.rows[0].id;
    const nuevaReserva = await pool.query(
      `INSERT INTO reservaciones (cliente_id, fecha, hora, num_personas, notas)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [clienteId, fecha, hora, num_personas, notas || null]
    );

    res.status(201).json(nuevaReserva.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 6. Asignar mesa y confirmar reservación (Encargado de Reservaciones)
router.patch('/reservaciones/:id/asignar', async (req, res) => {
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
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;