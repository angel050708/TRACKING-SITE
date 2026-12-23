# Tracking Site

Tracking Site es una página web para saber dónde están los vehículos de una empresa, por dónde anduvieron y si pasó algo fuera de lo normal. La persona que coordina la flota la abre en su computadora y ve todo en un mapa que se actualiza solo.

**[Ver la demo en vivo](https://tracking.207-244-239-52.sslip.io)**. Toca **Ver la demo** y entras sin registro. Los vehículos son simulados y no se puede modificar nada.

Para enviar la ubicación no hace falta comprar equipo. El teléfono del conductor puede servir como GPS. También se puede conectar un aparato GPS que envíe datos por internet.

![Mapa en vivo con la lista de vehículos](docs/capturas/en-vivo.jpg)

## Qué puedes hacer

### Ver la flota en vivo

El mapa muestra cada vehículo con su placa. Una flecha verde significa que va en marcha, un cuadro amarillo que está detenido y un círculo vacío que se perdió la señal. Puedes buscar por placa, nombre o conductor, y seguir a un vehículo mientras se mueve.

### Repasar el recorrido de un día

Eliges un vehículo y una fecha, y la página dibuja por dónde pasó. La franja de abajo representa el día completo. Las partes oscuras son los ratos en que iba manejando y las marcas rojas son alertas. Puedes reproducir el viaje como si fuera un video. Si el vehículo pasó el límite de velocidad, ese tramo se pinta de rojo.

![Recorrido de un camión durante el día](docs/capturas/recorridos.jpg)

### Marcar zonas en el mapa

Una geocerca es una zona que tú dibujas, por ejemplo el plantel o el aeropuerto. La página avisa cuando un vehículo entra o sale de ella. Puede aplicar a toda la flota o solo a los vehículos que elijas.

![Zonas dibujadas en el mapa](docs/capturas/geocercas.jpg)

### Recibir alertas

Además de las zonas, hay avisos por exceso de velocidad, pérdida de señal y batería baja. Cada alerta se marca como atendida y queda guardado quién la atendió.

### Sacar reportes

Muestran la distancia, el tiempo en marcha, la velocidad máxima y las alertas de cada vehículo en las fechas que elijas. Se descargan en un archivo que abre en Excel.

![Reporte de un día de toda la flota](docs/capturas/reportes.jpg)

## Quién puede entrar

Hay tres tipos de cuenta. El administrador puede hacer todo, incluso agregar vehículos, vincular teléfonos y crear usuarios. El operador puede ver la flota, atender alertas y dibujar zonas. La cuenta de solo lectura mira todo y no cambia nada, y es la que usan los visitantes de la demo.

## Cómo funciona por dentro

1. El teléfono o el GPS envía su ubicación cada pocos segundos.
2. El servidor revisa que el dispositivo tenga permiso y guarda la posición en la base de datos.
3. Un motor de reglas decide si empezó o terminó un viaje, si cruzó una zona o si va muy rápido.
4. El resultado llega al instante a las pantallas abiertas, sin recargar la página.

Si el teléfono se queda sin internet, guarda los puntos y los envía cuando vuelve la conexión.

Está hecho con Next.js, React y TypeScript. Los datos se guardan en PostgreSQL y el mapa usa MapLibre con datos de OpenStreetMap.

## Probarlo en tu computadora

Los comandos son para PowerShell en Windows. Necesitas [Node.js](https://nodejs.org) 22.12 o más nuevo, [pnpm](https://pnpm.io) y [PostgreSQL](https://www.postgresql.org) 18.

**1. Descarga el proyecto y entra a la carpeta.**

```powershell
git clone -b v2 https://github.com/angel050708/TRACKING-SITE.git
cd TRACKING-SITE
```

**2. Crea el archivo de configuración.** Es una copia del ejemplo que ya viene incluido.

```powershell
Copy-Item .env.example .env
```

**3. Instala las piezas que usa el proyecto.**

```powershell
pnpm install
```

**4. Enciende la base de datos.** El proyecto crea la suya propia y no toca otras que tengas.

```powershell
pnpm db:start
```

**5. Prepara las tablas y carga datos de prueba.** Los vehículos y conductores son inventados.

```powershell
pnpm db:migrate
pnpm db:seed
```

**6. Enciende la página.**

```powershell
pnpm dev
```

Abre <http://localhost:3320> en el navegador. Los correos y contraseñas de prueba están en el archivo [.env.example](.env.example).

**7. Pon los vehículos a moverse.** Abre otra ventana de PowerShell en la misma carpeta y deja esto corriendo.

```powershell
pnpm sim
```

Sin este paso los vehículos aparecen sin señal después de 5 minutos, porque nadie está enviando ubicaciones.

Cuando termines, apaga la base de datos con `pnpm db:stop`.

## Usar un teléfono como GPS

1. Entra como administrador, abre **Flota** y toca el estado del dispositivo del vehículo.
2. Elige **Vincular teléfono**. Aparece un código QR que dura 15 minutos.
3. Escanéalo con el teléfono del conductor y toca **Vincular teléfono**.
4. Toca **Iniciar recorrido** y acepta el permiso de ubicación.

La página debe quedar abierta con la pantalla encendida. Los navegadores solo comparten la ubicación en sitios seguros, así que para usar teléfonos reales hay que publicar la página con HTTPS.

## Antes de publicarlo

Cambia las contraseñas de prueba, porque están a la vista en este repositorio. Pon la dirección real del sitio en `APP_URL` y la base de datos en `DATABASE_URL`. No cargues los datos de prueba en el servidor real.

El primer administrador se crea con `pnpm admin correo@ejemplo.com "Nombre"`. La contraseña aparece una sola vez en la pantalla. Si es una demo pública, pon `DEMO_MODE=1` y todos los que entren verán la flota completa, así que no conectes ahí vehículos reales.

Para encenderlo en un servidor se usa `pnpm build` y después `pnpm start`. La carpeta `deploy` trae la publicación con Docker que usa la demo, con límites de memoria, base de datos sin salida a internet y respaldo diario.

## Para quien quiera ver más

El [diseño](docs/diseno.md) explica las reglas y las decisiones. El [plan](docs/plan.md) muestra cómo se dividió el trabajo y el formato que debe enviar un GPS físico. Las pruebas automáticas se corren con `pnpm test`.
