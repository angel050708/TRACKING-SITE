# Tracking Site

Aplicación web que muestra en un mapa dónde está cada vehículo de una flota, por dónde anduvo y avisa cuando algo sale de lo normal.

**[Abrir la demo](https://tracking.207-244-239-52.sslip.io)**: toca **Ver la demo** y entras sin cuenta. Los vehículos y los conductores son inventados.

![Mapa en vivo con la lista de vehículos](docs/capturas/en-vivo.jpg)

> _English: a full-stack fleet tracking app. Phones or GPS units post positions to an HTTP API; a rules engine turns them into trips,
> geofence events and alerts, and open screens update instantly over server-sent events. The demo runs on simulated vehicles._

## La idea

El día de un vehículo se dibuja como una carretera de 00:00 a 24:00. Lo pavimentado es el tiempo que estuvo en marcha, los huecos son las paradas y las marcas rojas son alertas. De un vistazo se sabe quién trabajó, quién estuvo parado y dónde hubo un problema.

Para empezar no hace falta comprar equipo. El teléfono del conductor escanea un código QR y se convierte en el GPS del vehículo.

## Qué hace

- **En vivo:** toda la flota moviéndose en el mapa, con búsqueda, filtro por estado y la opción de seguir a un vehículo.
- **Recorridos:** el camino de cada día se reproduce como un video. Los tramos con exceso de velocidad salen en rojo.
- **Geocercas:** zonas dibujadas en el mapa que avisan cuando un vehículo entra o sale.
- **Alertas:** exceso de velocidad, pérdida de señal, batería baja y geocercas, con registro de quién atendió cada una.
- **Reportes:** distancia, tiempo en marcha y velocidad máxima por vehículo, con descarga para Excel.
- **Rastreador:** la página del conductor. Si se queda sin internet, guarda los puntos y los envía después.

| | |
|---|---|
| ![Recorrido de un camión](docs/capturas/recorridos.jpg) | ![Reporte del día de toda la flota](docs/capturas/reportes.jpg) |
| ![Geocercas en el mapa](docs/capturas/geocercas.jpg) | ![Lista de alertas](docs/capturas/alertas.jpg) |

<p>
  <img src="docs/capturas/telefono-en-vivo.jpg" width="32%" alt="Mapa en vivo en el teléfono">
  <img src="docs/capturas/telefono-recorridos.jpg" width="32%" alt="Un recorrido en el teléfono">
  <img src="docs/capturas/telefono-reportes.jpg" width="32%" alt="Reporte del día en el teléfono">
</p>

## Cómo está hecho

```mermaid
flowchart LR
  T[Teléfono<br>o GPS] --> A[API<br>de posiciones]
  A --> M[Motor de reglas<br>viajes, geocercas, alertas]
  M --> P[(PostgreSQL)]
  P --> V[Aviso en vivo]
  V --> W[Pantallas abiertas]
  P --> W
```

| Parte | Con qué |
|---|---|
| Web y API | Next.js 16, React 19 y TypeScript en un solo proyecto |
| Datos | PostgreSQL 18 con Prisma |
| Tiempo real | `LISTEN/NOTIFY` de PostgreSQL y Server-Sent Events, sin Redis ni colas |
| App del conductor | Expo y React Native, con cola en SQLite |
| Mapa | MapLibre con datos de OpenStreetMap, sin llave de API |
| Interfaz | Tailwind 4 con componentes propios |
| Producción | Docker Compose y Caddy en un VPS |

Algunas decisiones:

- **El motor no conoce la base de datos.** Recibe posiciones y devuelve viajes y alertas, así que cada regla se prueba sola.
- **Los permisos se revisan en el servidor.** Ocultar un botón no es seguridad. Lo que un rol no puede ver ni siquiera se envía al navegador.
- **Lo repetido no estorba.** Si un teléfono reenvía los mismos puntos, se ignoran. Si llegan tarde, completan el recorrido sin cambiar lo que se ve en vivo.
- **Un GPS parado no genera avisos falsos.** El temblor de la señal al borde de una geocerca no cuenta como entrada ni salida.
- **Cada parte con lo mínimo.** La app usa un usuario de base que no puede borrar tablas, y la base no tiene salida a internet.

El detalle está en [docs/diseno.md](docs/diseno.md) (reglas y diseño) y [docs/plan.md](docs/plan.md) (partes del sistema y formato de la API).

## Correrlo en tu computadora

Necesitas Node 22.12 o más nuevo, pnpm y PostgreSQL 18 instalado. El proyecto crea su propia base y no toca otras que tengas. En PowerShell:

```powershell
git clone https://github.com/angel050708/TRACKING-SITE.git
cd TRACKING-SITE
Copy-Item .env.example .env
pnpm install
pnpm db:start
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Abre <http://localhost:3320>. Las cuentas de prueba están en [.env.example](.env.example). Para ver los vehículos moverse, deja `pnpm sim` corriendo en otra ventana.

## Usar un teléfono como GPS

En **Flota**, un administrador abre el vehículo y elige **Vincular teléfono**. El conductor escanea el código QR y toca **Iniciar recorrido**.

En Android, la página ofrece instalar la app del conductor, que sigue enviando la ubicación con el teléfono bloqueado. Solo rastrea entre **Iniciar jornada** y **Terminar jornada**, con una notificación siempre visible. Está en [movil](movil) y se encuentra en prueba con teléfonos reales.

Sin la app, la página debe quedar abierta y con la pantalla encendida. Los navegadores solo comparten la ubicación en sitios con HTTPS.

## Pruebas

160 unitarias, 59 con un PostgreSQL real, que incluyen envíos simultáneos, permisos y límites de intentos, y 56 de la app.

```powershell
pnpm test
pnpm test:integration
```

## Publicarlo

La carpeta `deploy` trae lo que usa la demo: Docker con límites de memoria, respaldo diario y regreso a la versión anterior si algo falla. El primer administrador se crea con `pnpm admin correo@ejemplo.com "Nombre"`.

Con `DEMO_MODE=1` cualquier visitante ve la flota completa, así que no conectes ahí vehículos reales. Las claves de `.env.example` son públicas y solo sirven para pruebas.

## Sobre este repositorio

Es un proyecto personal. La demo usa vehículos simulados que recorren calles reales de Tegucigalpa.

Hecho por Angel Alfredo Solano Juarez.
