const express = require('express');
const cors = require('cors');
require('dotenv').config();
const pool = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const restauranteRoutes = require('./routes/restaurante.routes');

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW() AS hora_bd');
    res.json({ ok: true, hora_bd: result.rows[0].hora_bd });
  } catch (error) {
    const message = error?.message || error?.errors?.[0]?.message || 'Error de conexión con la base de datos.';
    res.status(500).json({ ok: false, error: message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api', restauranteRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});