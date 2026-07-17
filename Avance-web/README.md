# Rutas del Sol Perú — Producto final V2

Plataforma turística full stack que integra descubrimiento de campañas, compra de paquetes, pago académico, check-in digital, selección de asientos, pases de abordar, programa de fidelización y administración operativa.

## Funcionalidades implementadas

### Cliente
- Catálogo de 12 destinos con búsqueda, filtros y ordenamiento.
- Campañas promocionales con códigos, destinos aplicables y multiplicadores de puntos.
- Registro e inicio de sesión con 250 Puntos Sol de bienvenida.
- Compra con fecha, horario, pasajeros, documento, transporte y cálculo en servidor.
- Códigos promocionales y vales Club Sol aplicables al precio final.
- Pago referencial mediante tarjeta demo, Yape o transferencia.
- Acumulación automática de puntos después de aprobar el pago.
- Travel Wallet con línea de progreso: reserva, pago, check-in y embarque.
- Check-in digital para reservas confirmadas dentro de los 90 días previos.
- Selección visual de asientos con control de disponibilidad.
- Generación de pases de abordar imprimibles por pasajero.
- Club Sol con niveles, movimientos, canjes y vales de descuento.
- Consulta y cancelación de reservas desde “Mi cuenta”.
- Formulario de contacto con trazabilidad.

### Administrador
- Indicadores de ingresos, reservas, pagos y mensajes.
- Gráficos de destinos y estados.
- Gestión del estado de reservas.
- Aprobación o rechazo de pagos.
- Visualización de comprobantes.
- CRUD de destinos.
- Gestión de mensajes.
- Consulta de usuarios.
- Seguimiento de check-ins, pasajeros y asientos.
- Activación y pausa de campañas promocionales.
- Métricas de check-ins, campañas y puntos emitidos.

### Herramientas de desarrollo
- API REST con Node.js sin dependencias externas.
- Persistencia local automática en JSON.
- Hash de contraseñas con `scrypt`.
- Tokens firmados con HMAC SHA-256.
- Pruebas automatizadas con `node:test`.
- GitHub Actions.
- Dockerfile y Docker Compose.
- Service Worker y manifiesto PWA.
- Plantillas para issues y pull requests.
- Esquema relacional MySQL de referencia.

> El pago es una simulación académica. No se procesa dinero real ni se almacenan números completos de tarjeta.

## Flujo demostrable de extremo a extremo

```text
Campaña
→ Destino
→ Crear cuenta
→ Comprar paquete
→ Aplicar código
→ Pagar
→ Acumular puntos
→ Check-in
→ Elegir asientos
→ Generar pase
→ Canjear puntos
→ Administrar operación
```

La reserva demo confirmada está programada dinámicamente 21 días después de iniciar una base nueva, por lo que permite mostrar el check-in sin modificar fechas manualmente.

## Requisitos

- Node.js 18 o superior.
- Git.
- Docker Desktop es opcional.

No es necesario ejecutar `npm install`, porque el proyecto usa únicamente módulos nativos de Node.js.

## Ejecución local

```bash
cd /c/Proyectos/RutasdelSol/Avance-web
node server.js
```

Abrir:

```text
http://localhost:3000
```

Comprobar la API:

```text
http://localhost:3000/api/health
```

## Credenciales de demostración

### Administrador

```text
Correo: admin@rutasdelsol.pe
Contraseña: Admin123!
```

### Cliente

```text
Correo: cliente@rutasdelsol.pe
Contraseña: Cliente123!
```

## Actualización desde la versión anterior

La aplicación migra automáticamente un archivo `data/db.json` anterior al esquema V2. Para una demostración completamente limpia se recomienda restablecer los datos.

## Restablecer los datos iniciales

Detener el servidor y ejecutar:

```bash
npm run reset
npm start
```

La base se genera en:

```text
data/db.json
```

El archivo se excluye de Git para evitar subir datos de ejecución.

## Ejecutar pruebas

```bash
npm test
```

## Ejecutar con Docker

```bash
docker compose up --build
```

Abrir:

```text
http://localhost:3000
```

Detener:

```bash
docker compose down
```

Eliminar también los datos persistidos:

```bash
docker compose down -v
```

## Variables de entorno

Copiar `.env.example` como referencia. Node no carga archivos `.env` automáticamente en esta versión sin dependencias; las variables pueden establecerse desde la terminal o Docker Compose.

Git Bash:

```bash
export PORT=3000
export TOKEN_SECRET="replace-with-a-long-random-secret"
node server.js
```

## Estructura

```text
Avance-web/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/ci.yml
│   └── pull_request_template.md
├── database/
│   └── mysql-schema.sql
├── data/
│   └── .gitkeep
├── docs/
│   ├── API.md
│   ├── DEMO.md
│   ├── RELEASE_CHECKLIST.md
│   └── TRACEABILITY.md
├── public/
│   ├── assets/images/
│   ├── css/styles.css
│   ├── js/app.js
│   ├── index.html
│   ├── manifest.webmanifest
│   └── sw.js
├── scripts/reset-db.js
├── src/
│   ├── app.js
│   ├── auth.js
│   ├── config.js
│   ├── database.js
│   ├── seed.js
│   └── utils.js
├── tests/utils.test.js
├── Dockerfile
├── docker-compose.yml
├── package.json
└── server.js
```

## Arquitectura

```text
Browser SPA
    │
    │ HTTP + JSON
    ▼
Node.js API
    │
    ├── Authentication and roles
    ├── Campaign and pricing rules
    ├── Payments and loyalty
    ├── Check-in and seat control
    ├── Audit trail
    └── JSON persistence
```

El esquema `database/mysql-schema.sql` representa la migración relacional prevista para MySQL. La versión ejecutable utiliza persistencia JSON para ofrecer una demostración local y en contenedor sin instalar servicios adicionales.

## Flujo de Git recomendado

```bash
git status
git add Avance-web
git commit -m "feat: deliver full-stack tourism platform"
git push
```

Luego crear un pull request desde:

```text
feature/producto-final-integracion
```

hacia la rama estable definida por el equipo.

## Seguridad de la demostración

- Las contraseñas no se almacenan en texto plano.
- Los roles se validan en el servidor.
- Las rutas administrativas requieren autenticación.
- La tarjeta demo se valida en el navegador y solo se envían los últimos cuatro dígitos.
- Los comprobantes tienen límite de tamaño y tipo.
- Se aplican encabezados de seguridad y límite básico de solicitudes.

Antes de publicar en Internet, cambiar `TOKEN_SECRET`, usar HTTPS y conectar un servicio de base de datos administrado.
