const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { verifyToken, JWT_SECRET } = require('../middleware/auth.middleware');

const router = express.Router();

const ALLOWED_ROLES = ['CLIENTE', 'MESERO', 'ENCARGADO_RESERVACIONES', 'ADMIN'];

function signUserToken(user) {
  return jwt.sign(
    {
      id: user.id,
      nombre: user.nombre,
      apellido: user.apellido,
      correo: user.correo,
      rol: user.rol,
    },
    JWT_SECRET,
    { expiresIn: '8h' }
  );
}

// POST /api/auth/register — Registro de usuario
router.post('/register', async (req, res) => {
  const { nombre, apellido, correo, password, rol } = req.body;

  if (!nombre || !apellido || !correo || !password) {
    return res.status(400).json({
      error: 'Todos los campos son obligatorios (nombre, apellido, correo, password).',
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      error: 'La contraseña debe tener al menos 6 caracteres.',
    });
  }

  const targetRol = (rol || 'CLIENTE').toUpperCase();
  if (!ALLOWED_ROLES.includes(targetRol)) {
    return res.status(400).json({
      error: `Rol inválido. Roles permitidos: ${ALLOWED_ROLES.join(', ')}.`,
    });
  }

  const normalizedEmail = correo.trim().toLowerCase();

  try {
    const existing = await pool.query('SELECT id FROM usuarios WHERE correo = $1', [normalizedEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Este correo ya está registrado.' });
    }

    const rolResult = await pool.query('SELECT id, nombre FROM roles WHERE nombre = $1', [targetRol]);
    if (rolResult.rows.length === 0) {
      return res.status(400).json({
        error: `El rol '${targetRol}' no existe en la base de datos.`,
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const inserted = await pool.query(
      `INSERT INTO usuarios (nombre, apellido, correo, password_hash, rol_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, nombre, apellido, correo`,
      [nombre.trim(), apellido.trim(), normalizedEmail, passwordHash, rolResult.rows[0].id]
    );

    const user = {
      ...inserted.rows[0],
      rol: rolResult.rows[0].nombre,
    };

    const token = signUserToken(user);
    return res.status(201).json({ token, user });
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en el servidor de autenticación.';
    return res.status(500).json({ error: message });
  }
});

// POST /api/auth/login — Inicio de sesión
router.post('/login', async (req, res) => {
  const { correo, password } = req.body;

  if (!correo || !password) {
    return res.status(400).json({ error: 'Ingresa tu correo y contraseña.' });
  }

  const normalizedEmail = correo.trim().toLowerCase();

  try {
    const result = await pool.query(
      `SELECT u.id, u.nombre, u.apellido, u.correo, u.password_hash, r.nombre AS rol
       FROM usuarios u
       JOIN roles r ON u.rol_id = r.id
       WHERE u.correo = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const dbUser = result.rows[0];
    const isMatch = await bcrypt.compare(password, dbUser.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    const user = {
      id: dbUser.id,
      nombre: dbUser.nombre,
      apellido: dbUser.apellido,
      correo: dbUser.correo,
      rol: dbUser.rol,
    };

    const token = signUserToken(user);
    return res.json({ token, user });
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error en el servidor de autenticación.';
    return res.status(500).json({ error: message });
  }
});

// GET /api/auth/me — Obtener perfil autenticado
router.get('/me', verifyToken, (req, res) => {
  res.json({ user: req.user });
});

module.exports = router;
