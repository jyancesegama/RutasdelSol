# Guion de demostración del producto V2

Duración recomendada: 10 a 12 minutos.

## 1. Presentación del problema

Explicar que reservas, pagos, consultas, confirmaciones, check-in y fidelización estaban dispersos. La plataforma centraliza el flujo y registra cada operación.

## 2. Descubrimiento y campañas

1. Abrir Inicio.
2. Mostrar que el buscador ya no queda cortado.
3. Explicar el flujo visual de cinco etapas.
4. Abrir Promociones.
5. Buscar una campaña y copiar `VIVAELPERU`.
6. Abrir un destino participante.

## 3. Compra del viaje

Ingresar con:

```text
cliente@rutasdelsol.pe
Cliente123!
```

1. Abrir Cusco.
2. Seleccionar “Reservar ahora”.
3. Elegir fecha, horario y dos pasajeros.
4. Completar documento del pasajero principal.
5. Aplicar `VIVAELPERU`.
6. Mostrar el nuevo total y los puntos estimados.
7. Crear la reserva.

## 4. Pago y puntos

1. Elegir tarjeta demo.
2. Usar `4242 4242 4242 4242`, vencimiento `12/30` y CVV `123`.
3. Confirmar el pago.
4. Abrir Travel Wallet.
5. Mostrar la línea Reserva → Pago → Check-in → Embarque.
6. Abrir Club Sol y mostrar el movimiento de puntos.

## 5. Check-in y pase de abordar

La reserva demo confirmada tiene una fecha dinámica a 21 días.

1. Abrir “Mis viajes”.
2. Seleccionar “Hacer check-in”.
3. Completar los pasajeros.
4. Elegir asientos en el mapa.
5. Confirmar el check-in.
6. Mostrar los pases de abordar.
7. Usar “Imprimir / guardar PDF”.

## 6. Fidelización

1. Abrir Club Sol.
2. Mostrar nivel, progreso y saldo.
3. Canjear un vale de S/25.
4. Copiar el código generado.
5. Explicar que el vale puede aplicarse en una nueva compra.

## 7. Panel administrativo

Cerrar sesión e ingresar con:

```text
admin@rutasdelsol.pe
Admin123!
```

Mostrar:

- Indicadores e ingresos.
- Check-ins y asientos.
- Campañas activas y posibilidad de pausarlas.
- Reservas y cambio de estado.
- Pagos pendientes y aprobación.
- CRUD de destinos.
- Mensajes y usuarios.

## 8. Herramientas de desarrollo

En GitHub mostrar:

- Rama `feature/producto-final-integracion`.
- Commits descriptivos.
- Issues.
- Pull request.
- Acción de CI aprobada.
- Dockerfile.
- Release final.

Ejecutar:

```bash
npm test
```

Mensaje de cierre sugerido:

> El resultado no es solo una página turística. Es un producto full stack con compra, pago, check-in, pases de abordar, fidelización, administración, pruebas, contenedor y trazabilidad mediante Git y GitHub.
