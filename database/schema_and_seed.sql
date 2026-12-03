-- Esquema y datos de prueba para La Casa del Sabor — ADS
-- Contraseña para todas las cuentas de prueba: password123

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  apellido VARCHAR(100) NOT NULL,
  correo VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  rol_id INT NOT NULL REFERENCES roles(id),
  creado_en TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platillos (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  descripcion TEXT,
  precio NUMERIC(10, 2) NOT NULL,
  categoria_horario VARCHAR(30) NOT NULL,
  disponible BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS mesas (
  id SERIAL PRIMARY KEY,
  numero_mesa INT UNIQUE NOT NULL,
  capacidad INT NOT NULL,
  ubicacion VARCHAR(80),
  estado VARCHAR(30) NOT NULL DEFAULT 'DISPONIBLE'
);

CREATE TABLE IF NOT EXISTS reservaciones (
  id SERIAL PRIMARY KEY,
  cliente_id INT NOT NULL REFERENCES usuarios(id),
  mesa_id INT REFERENCES mesas(id),
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  num_personas INT NOT NULL,
  notas TEXT,
  estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE',
  creado_en TIMESTAMP DEFAULT NOW()
);

-- Roles base
INSERT INTO roles (nombre) VALUES
  ('CLIENTE'),
  ('MESERO'),
  ('ENCARGADO_RESERVACIONES')
ON CONFLICT (nombre) DO NOTHING;

-- 2 cuentas de cada rol (contraseña: password123)
INSERT INTO usuarios (nombre, apellido, correo, password_hash, rol_id)
VALUES
  ('Ana', 'López', 'cliente1@restaurante.com', '$2b$10$WwJtdCSZUveG3LwEsqAh/OZa3cOZhSrcTWUV.W89mRi5D604xVuy.', (SELECT id FROM roles WHERE nombre = 'CLIENTE')),
  ('Carlos', 'Ruiz', 'cliente2@restaurante.com', '$2b$10$WwJtdCSZUveG3LwEsqAh/OZa3cOZhSrcTWUV.W89mRi5D604xVuy.', (SELECT id FROM roles WHERE nombre = 'CLIENTE')),
  ('Luis', 'García', 'mesero1@restaurante.com', '$2b$10$WwJtdCSZUveG3LwEsqAh/OZa3cOZhSrcTWUV.W89mRi5D604xVuy.', (SELECT id FROM roles WHERE nombre = 'MESERO')),
  ('Sofía', 'Martínez', 'mesero2@restaurante.com', '$2b$10$WwJtdCSZUveG3LwEsqAh/OZa3cOZhSrcTWUV.W89mRi5D604xVuy.', (SELECT id FROM roles WHERE nombre = 'MESERO')),
  ('Laura', 'Torres', 'encargado1@restaurante.com', '$2b$10$WwJtdCSZUveG3LwEsqAh/OZa3cOZhSrcTWUV.W89mRi5D604xVuy.', (SELECT id FROM roles WHERE nombre = 'ENCARGADO_RESERVACIONES')),
  ('Diego', 'Hernández', 'encargado2@restaurante.com', '$2b$10$WwJtdCSZUveG3LwEsqAh/OZa3cOZhSrcTWUV.W89mRi5D604xVuy.', (SELECT id FROM roles WHERE nombre = 'ENCARGADO_RESERVACIONES'))
ON CONFLICT (correo) DO NOTHING;
