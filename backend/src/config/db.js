const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

function createMemoryPool() {
  console.warn(
    '[DB] DATABASE_URL no configurado. Usando base de datos en memoria con cuentas de prueba.'
  );

  const defaultHash = bcrypt.hashSync('password123', 10);

  const state = {
    roles: [
      { id: 1, nombre: 'CLIENTE' },
      { id: 2, nombre: 'MESERO' },
      { id: 3, nombre: 'ENCARGADO_RESERVACIONES' },
    ],
    usuarios: [
      { id: 1, nombre: 'Ana', apellido: 'López', correo: 'cliente1@restaurante.com', password_hash: defaultHash, rol_id: 1 },
      { id: 2, nombre: 'Carlos', apellido: 'Ruiz', correo: 'cliente2@restaurante.com', password_hash: defaultHash, rol_id: 1 },
      { id: 3, nombre: 'Luis', apellido: 'García', correo: 'mesero1@restaurante.com', password_hash: defaultHash, rol_id: 2 },
      { id: 4, nombre: 'Sofía', apellido: 'Martínez', correo: 'mesero2@restaurante.com', password_hash: defaultHash, rol_id: 2 },
      { id: 5, nombre: 'Laura', apellido: 'Torres', correo: 'encargado1@restaurante.com', password_hash: defaultHash, rol_id: 3 },
      { id: 6, nombre: 'Diego', apellido: 'Hernández', correo: 'encargado2@restaurante.com', password_hash: defaultHash, rol_id: 3 },
    ],
    platillos: [
      { id: 1, nombre: 'Chilaquiles Verdes', descripcion: 'Totopos bañados en salsa verde con crema, queso y pollo.', precio: '135.00', categoria_horario: 'DESAYUNO', disponible: true },
      { id: 2, nombre: 'Hot Cakes con Fruta', descripcion: 'Torre de 3 hot cakes con miel de maple y frutos rojos.', precio: '115.00', categoria_horario: 'DESAYUNO', disponible: true },
      { id: 3, nombre: 'Arrachera a la Parrilla', descripcion: 'Corte de 250g con papas cambray y guacamole.', precio: '285.00', categoria_horario: 'COMIDA', disponible: true },
      { id: 4, nombre: 'Enchiladas Suizas', descripcion: 'Rellenas de pollo, gratinadas con queso manchego.', precio: '165.00', categoria_horario: 'COMIDA', disponible: true },
      { id: 5, nombre: 'Salmón al Limón', descripcion: 'Filete de salmón sellado con espárragos salteados.', precio: '310.00', categoria_horario: 'CENA', disponible: true },
      { id: 6, nombre: 'Pasta Alfredo con Camarones', descripcion: 'Fettuccine en salsa cremosa de parmesano.', precio: '240.00', categoria_horario: 'CENA', disponible: true },
    ],
    mesas: [
      { id: 1, numero_mesa: 1, capacidad: 2, ubicacion: 'Terraza', estado: 'DISPONIBLE' },
      { id: 2, numero_mesa: 2, capacidad: 4, ubicacion: 'Salón Principal', estado: 'DISPONIBLE' },
      { id: 3, numero_mesa: 3, capacidad: 4, ubicacion: 'Salón Principal', estado: 'RESERVADA' },
      { id: 4, numero_mesa: 4, capacidad: 6, ubicacion: 'Terraza', estado: 'OCUPADA' },
      { id: 5, numero_mesa: 5, capacidad: 8, ubicacion: 'VIP', estado: 'DISPONIBLE' },
      { id: 6, numero_mesa: 6, capacidad: 2, ubicacion: 'Ventana', estado: 'DISPONIBLE' },
    ],
    reservaciones: [
      {
        id: 1,
        cliente_id: 1,
        mesa_id: null,
        fecha: new Date().toISOString().split('T')[0],
        hora: '14:30:00',
        num_personas: 4,
        notas: 'Mesa cerca de la ventana',
        estado: 'PENDIENTE',
        creado_en: new Date().toISOString(),
      },
      {
        id: 2,
        cliente_id: 2,
        mesa_id: 3,
        fecha: new Date().toISOString().split('T')[0],
        hora: '19:00:00',
        num_personas: 3,
        notas: 'Aniversario',
        estado: 'CONFIRMADA',
        creado_en: new Date(Date.now() - 60000).toISOString(),
      },
    ],
    nextIds: { usuarios: 7, reservaciones: 3 },
  };

  return {
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, ' ').trim();

      if (normalized.startsWith('SELECT NOW()')) {
        return { rows: [{ hora_bd: new Date().toISOString() }] };
      }

      if (normalized.startsWith('SELECT id FROM usuarios WHERE correo = $1')) {
        const user = state.usuarios.find((u) => u.correo === params[0]);
        return { rows: user ? [{ id: user.id }] : [] };
      }

      if (normalized.startsWith('SELECT id, nombre FROM roles WHERE nombre = $1')) {
        const rol = state.roles.find((r) => r.nombre === params[0]);
        return { rows: rol ? [{ ...rol }] : [] };
      }

      if (normalized.startsWith('INSERT INTO usuarios')) {
        const [nombre, apellido, correo, password_hash, rol_id] = params;
        const created = {
          id: state.nextIds.usuarios++,
          nombre,
          apellido,
          correo,
          password_hash,
          rol_id,
        };
        state.usuarios.push(created);
        return {
          rows: [{ id: created.id, nombre: created.nombre, apellido: created.apellido, correo: created.correo }],
        };
      }

      if (normalized.includes('FROM usuarios u JOIN roles r ON u.rol_id = r.id WHERE u.correo = $1')) {
        const user = state.usuarios.find((u) => u.correo === params[0]);
        if (!user) return { rows: [] };
        const rol = state.roles.find((r) => r.id === user.rol_id);
        return {
          rows: [
            {
              id: user.id,
              nombre: user.nombre,
              apellido: user.apellido,
              correo: user.correo,
              password_hash: user.password_hash,
              rol: rol ? rol.nombre : 'CLIENTE',
            },
          ],
        };
      }

      if (normalized.startsWith('SELECT * FROM platillos')) {
        return { rows: state.platillos.filter((p) => p.disponible).map((p) => ({ ...p })) };
      }

      if (normalized.startsWith('SELECT * FROM mesas')) {
        return {
          rows: [...state.mesas].sort((a, b) => a.numero_mesa - b.numero_mesa).map((m) => ({ ...m })),
        };
      }

      if (normalized.startsWith('UPDATE mesas SET estado = $1 WHERE id = $2')) {
        const mesa = state.mesas.find((m) => m.id === Number(params[1]));
        if (!mesa) return { rows: [] };
        mesa.estado = params[0];
        return { rows: [{ ...mesa }] };
      }

      if (normalized.startsWith("UPDATE mesas SET estado = 'RESERVADA' WHERE id = $1")) {
        const mesa = state.mesas.find((m) => m.id === Number(params[0]));
        if (mesa) mesa.estado = 'RESERVADA';
        return { rows: mesa ? [{ ...mesa }] : [] };
      }

      if (normalized.includes('FROM reservaciones r JOIN usuarios u')) {
        const filterByCliente = normalized.includes('WHERE r.cliente_id = $1');
        const rows = state.reservaciones
          .filter((r) => (!filterByCliente ? true : r.cliente_id === Number(params[0])))
          .map((r) => {
            const cliente = state.usuarios.find((u) => u.id === r.cliente_id);
            const mesa = state.mesas.find((m) => m.id === r.mesa_id);
            return {
              ...r,
              cliente_nombre: cliente ? cliente.nombre : '',
              cliente_apellido: cliente ? cliente.apellido : '',
              numero_mesa: mesa ? mesa.numero_mesa : null,
            };
          })
          .sort((a, b) => new Date(b.creado_en) - new Date(a.creado_en));
        return { rows };
      }

      if (normalized.startsWith('INSERT INTO reservaciones')) {
        const [cliente_id, fecha, hora, num_personas, notas] = params;
        const created = {
          id: state.nextIds.reservaciones++,
          cliente_id: Number(cliente_id),
          mesa_id: null,
          fecha,
          hora: hora.length === 5 ? `${hora}:00` : hora,
          num_personas: Number(num_personas),
          notas,
          estado: 'PENDIENTE',
          creado_en: new Date().toISOString(),
        };
        state.reservaciones.push(created);
        return { rows: [{ ...created }] };
      }

      if (normalized.startsWith('UPDATE reservaciones SET mesa_id = $1')) {
        const [mesa_id, id] = params;
        const reserva = state.reservaciones.find((r) => r.id === Number(id));
        if (!reserva) return { rows: [] };
        reserva.mesa_id = Number(mesa_id);
        reserva.estado = 'CONFIRMADA';
        return { rows: [{ ...reserva }] };
      }

      throw new Error(`Consulta no soportada en modo memoria: ${normalized}`);
    },
  };
}

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: {
        rejectUnauthorized: false,
      },
    })
  : createMemoryPool();

module.exports = pool;
