# Producto para empresas de logística

Fecha: 2026-12-23. Parte de Tracking Site v2. No incluye GPS físico: todo funciona con teléfonos.

## Qué se vende

La empresa carga sus entregas del día, las reparte entre sus conductores y ve en el mapa cómo van. El cliente final recibe un WhatsApp con un enlace para seguir su pedido. Cada entrega queda probada con foto, firma y hora.

Para quién: distribuidoras, paqueterías y negocios con reparto propio, de 3 a 30 conductores.

## La decisión que manda: pantalla apagada

Un navegador deja de recibir la ubicación cuando la página se oculta o el teléfono se bloquea. Por eso el rastreo lo hace una app, pero se entra por el navegador:

1. La oficina manda al conductor un enlace o un QR.
2. El enlace abre en el navegador. Si el teléfono ya tiene la app, la abre; si no, ofrece instalarla.
3. La app se vincula sola con el código del enlace y pide permiso de ubicación.
4. El conductor toca **Iniciar jornada** y puede bloquear el teléfono. Una notificación fija avisa que se está compartiendo la ubicación, como exige Android.
5. Al tocar **Terminar jornada** se deja de rastrear. Fuera de la jornada nunca se rastrea.

La página `/rastreador` se conserva para quien no pueda instalar nada, con la pantalla encendida.

App: Expo (React Native) en `movil/`, con ubicación en segundo plano y servicio visible. Android primero; iPhone después del piloto. Usa la API que ya existe (`/api/v1/pair` y `/api/v1/positions`).

## Etapas

Cada etapa termina solo si cumple su prueba. Ninguna empieza si la anterior no pasó.

### 0. Pantalla apagada (define si hay producto)

App mínima: vincular, iniciar y terminar jornada, cola en el teléfono sin internet, estado visible y ayuda para quitar el ahorro de batería según la marca.

**Pasa si**, en tres teléfonos reales (Samsung, Xiaomi y otro), con la pantalla bloqueada 4 horas:

- llega al menos el 95 % de los minutos en movimiento;
- 20 minutos sin internet no pierden puntos;
- la batería baja menos de 25 % por el rastreo en una jornada de 8 horas, medida contra el mismo teléfono sin la app;
- si el sistema cierra la app, la oficina ve "Sin señal" y el conductor recibe un aviso para volver a abrirla.

### 1. Varias empresas

`Company` y `companyId` en todas las tablas, con seguridad por fila en PostgreSQL como segunda barrera. Se hace antes de crear tablas nuevas porque después cuesta el doble. Los canales en vivo, el simulador y la demo también se separan por empresa.

**Pasa si** una prueba automática recorre todas las consultas, acciones y el flujo en vivo con dos empresas y ninguna ve datos de la otra.

### 2. Entregas y rutas

- Clientes con teléfono, dirección y punto en el mapa.
- Entregas: qué, a quién, para cuándo, conductor y estado (pendiente, en camino, entregada, no entregada).
- Importar desde Excel con vista previa y errores por fila.
- Ruta del día por conductor, ordenada a mano y con una sugerencia por cercanía.

**Pasa si** un Excel de 100 entregas queda repartido entre 5 conductores en menos de 10 minutos.

### 3. App del conductor

Lista de paradas, abrir la dirección en Google Maps o Waze, llamar al cliente, marcar entregada con foto, firma y nombre de quien recibe, o no entregada con motivo. Todo funciona sin internet y se envía después sin duplicar.

**Pasa si** una jornada completa hecha en modo avión aparece igual en la oficina al volver la señal.

### 4. WhatsApp y enlace del cliente

| Mensaje                                          | A quién | Cuándo                              |
| ------------------------------------------------ | ------- | ----------------------------------- |
| Tu pedido va en camino, con enlace               | Cliente | Al iniciar esa parada               |
| Está cerca                                       | Cliente | A unos 15 minutos                   |
| Entregado, o no se pudo entregar                 | Cliente | Al cerrar la parada                 |
| Sin señal, exceso de velocidad, entrega atrasada | Oficina | Al ocurrir, máximo uno por episodio |

- API oficial de WhatsApp (Meta). Nunca librerías no oficiales: Meta puede bloquear el número del cliente.
- Los mensajes salen de una cola con reintentos y nunca se duplican. Cada empresa tiene un tope mensual visible, porque Meta cobra por mensaje.
- El cliente final debe haber aceptado recibirlos y puede pedir que paren.
- Mientras Meta aprueba, un botón **Enviar por WhatsApp** abre el mensaje ya escrito.
- El enlace muestra solo ese pedido y ese vehículo, solo mientras va hacia allá. Usa un código imposible de adivinar y vence 24 horas después.

**Pasa si** repetir o cortar un envío a medias entrega un solo mensaje, y un enlace vencido o ajeno no muestra ninguna ubicación.

### 5. Listo para cobrar

- Alta de empresas, planes por número de conductores y suspensión por falta de pago. El cobro empieza siendo manual.
- Recuperar contraseña por correo.
- Reporte de cumplimiento: a tiempo, tarde, no entregadas y motivos, por conductor.
- Aceptación del conductor guardada con fecha, y borrado de datos al terminar el contrato.
- Servidor propio, respaldo fuera de él y aviso si el sitio se cae.
- Contrato, política de privacidad y condiciones revisadas por un abogado hondureño.

### 6. Piloto

Una empresa, 3 a 5 conductores, 4 semanas. La app se instala por enlace directo.

**Se vende si** los conductores la usan al menos 9 de cada 10 días laborales, la oficina deja de llamar para preguntar dónde van y la empresa acepta pagar.

### 7. Tiendas

Google Play y App Store. Ambas revisan con lupa las apps que rastrean en segundo plano, así que se prepara la explicación, el video y la política de privacidad desde la etapa 0.

## Fuera de esta versión

GPS físico, combustible, mantenimiento, facturación, optimización avanzada de rutas y chat propio.

## Riesgos

| Riesgo                                                 | Qué se hace                                                 |
| ------------------------------------------------------ | ----------------------------------------------------------- |
| Xiaomi, Huawei y otros matan apps para ahorrar batería | Es la prueba de la etapa 0. Guía por marca dentro de la app |
| Una tienda rechaza la app                              | El piloto no depende de ellas                               |
| Meta tarda o rechaza plantillas                        | Botón manual desde el primer día                            |
| Cambian las tarifas de WhatsApp                        | Tope por empresa y costo visible                            |
| El conductor se siente vigilado                        | Rastreo solo en jornada, visible y con su aceptación        |

## Lo que necesita Angel

1. Tres teléfonos Android para la etapa 0, idealmente uno Xiaomi y uno Samsung.
2. Decidir si el producto va en un repositorio privado. El actual es público y cualquiera puede copiarlo.
3. Antes de la etapa 4: cuenta de Meta Business verificada y un número que no use WhatsApp.
4. Antes de la etapa 6: una empresa para el piloto. Antes de la 7: cuentas de Google Play y Apple.
