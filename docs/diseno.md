# Tracking Site: diseño v2

Fecha: 2026-12-21. Reemplaza al diseño de agosto (`docs/historial/`), que cubría solo el frontend con datos simulados.

## Qué es

Panel web para que una empresa vea dónde están sus vehículos, revise qué recorrido hizo cada uno y se entere cuando algo sale de lo normal. Lo usa una persona que despacha desde una oficina, en monitor, durante toda la jornada. El conductor solo abre una página en su teléfono.

La idea original se conserva: mapa en vivo, lista de flota, reproducción de recorridos, geocercas y telemetría. Lo que antes era "fase futura" (backend, login, dispositivos reales) ahora es parte del producto.

## Alcance

| Área       | Qué hace                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------- |
| En vivo    | Mapa con toda la flota moviéndose, lista con búsqueda y filtro por estado, detalle del vehículo      |
| Recorridos | Por vehículo y día: viajes, paradas, reproducción sobre el mapa                                      |
| Geocercas  | Círculos y polígonos dibujados en el mapa, para toda la flota o algunos vehículos                    |
| Alertas    | Entrada y salida de geocerca, exceso de velocidad, sin señal, batería baja; se marcan como atendidas |
| Reportes   | Distancia, tiempo en marcha, velocidad máxima y alertas por vehículo y rango; descarga CSV           |
| Flota      | Vehículos, conductores y dispositivos                                                                |
| Rastreador | Página para el teléfono: se vincula con un código y envía su GPS; guarda y reenvía si pierde señal   |
| Usuarios   | Administrador y operador                                                                             |

Fuera de esta versión: varias empresas en una misma instalación, enlaces públicos de seguimiento, mantenimiento y combustible, aplicación nativa (el teléfono debe tener la página abierta), avisos por correo o WhatsApp.

## Decisiones técnicas

| Decisión                                                                        | Motivo                                                                                                  |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Next.js 16, React 19, TypeScript, Tailwind 4, Prisma 7, PostgreSQL, Zod, Vitest | Mismo stack que el portal Guerrero                                                                      |
| Un solo proceso, sin Redis ni cola                                              | `LISTEN/NOTIFY` de PostgreSQL reparte el tiempo real; alcanza para cientos de vehículos                 |
| Server-Sent Events en vez de WebSocket                                          | El navegador solo recibe; reconecta solo y no necesita servidor aparte                                  |
| MapLibre + OpenFreeMap en vez de Leaflet                                        | Mapa vectorial sin llave de API; dibuja la flota en GPU en vez de un nodo HTML por vehículo             |
| Zustand en vez de Redux                                                         | Solo la vista en vivo necesita estado en el cliente; lo demás viene del servidor                        |
| Motor de rastreo como función pura                                              | Viajes, geocercas y alertas se prueban sin base de datos; semilla, API y simulador usan el mismo código |
| PostgreSQL local en `.data/`, puerto 5544                                       | Usa el PostgreSQL 18 ya instalado, sin Docker y sin tocar el servicio existente                         |

## Reglas del motor

- **En marcha**: velocidad de 5 km/h o más. **Detenido**: menos de eso.
- **Viaje**: empieza al ponerse en marcha. Termina tras 3 minutos detenido (su fin es el momento en que se detuvo) o tras 10 minutos sin datos.
- **Sin señal**: más de 5 minutos sin recibir nada. Se calcula al leer; una tarea cada 30 segundos genera la alerta.
- **Exceso de velocidad**: se abre al superar el límite del vehículo por más de 5 km/h y se cierra al volver al límite. Una alerta por episodio.
- **Geocerca**: la primera posición conocida solo anota si está dentro o fuera; no alerta. Mientras el vehículo sigue detenido no se evalúan cruces, para que el temblor del GPS en el borde no genere avisos.
- **Batería baja**: una alerta al bajar de 15 %; se rearma al superar 25 %.
- **Posiciones repetidas** (mismo vehículo y hora) se ignoran. Las **atrasadas** se guardan en el recorrido pero no cambian el estado en vivo.
- Se descartan posiciones con más de 5 minutos en el futuro, de más de 7 días o con precisión peor que 200 m.
- El historial se conserva 180 días (configurable).

## Seguridad

- Sesión en cookie `HttpOnly` con token opaco; en la base solo queda el hash. Argon2id para contraseñas.
- Límite de intentos en ingreso y vinculación.
- Cada dispositivo tiene su propio token, visible una sola vez, revocable, guardado como hash. Solo puede escribir posiciones de su vehículo.
- Toda acción del servidor comprueba sesión y rol; la interfaz oculta lo que no aplica, pero no es la barrera.

| Permiso                                     | Administrador | Operador |
| ------------------------------------------- | ------------- | -------- |
| Ver flota, recorridos, reportes             | sí            | sí       |
| Atender alertas, editar geocercas           | sí            | sí       |
| Editar vehículos, conductores, dispositivos | sí            | no       |
| Usuarios                                    | sí            | no       |

## Dirección visual

El tema sale de la carretera hondureña: placa, señal y asfalto.

- **Elemento memorable: la franja de carretera.** El día de un vehículo se dibuja como una cinta de asfalto de 00:00 a 24:00: tramos en marcha pavimentados con línea central amarilla, paradas como hueco, alertas como marcas rojas. En Recorridos es también el control para reproducir. En Reportes hay una por vehículo, y se comparan de un vistazo.
- **Placa**: cada vehículo se identifica con su placa dibujada como placa (blanca, banda azul). Igual en lista, mapa y tablas.
- Todo lo demás es callado: superficies planas, sin sombras decorativas ni tarjetas idénticas.

| Color         | Valor     | Uso                          |
| ------------- | --------- | ---------------------------- |
| Concreto      | `#EDEFF1` | Fondo                        |
| Señal         | `#FFFFFF` | Superficies                  |
| Asfalto       | `#2A3036` | Texto, barra lateral, franja |
| Azul placa    | `#1B4F9C` | Selección y acción principal |
| Verde ruta    | `#137A46` | En marcha                    |
| Amarillo vial | `#F5B800` | Línea central, detenido      |
| Rojo alto     | `#C4162A` | Alertas y borrado            |

Tipografía: **Barlow** (dibujada a partir de placas y señales viales) para la interfaz; **Barlow Condensed** para placas, velocidades y títulos de página. Números tabulares.

El estado nunca depende solo del color: flecha en marcha, cuadro detenido, círculo hueco sin señal.

Tema claro únicamente: oficina de día y mapa claro. En teléfono, la barra lateral pasa abajo y la lista se vuelve un panel sobre el mapa.
