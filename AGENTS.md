# Tracking Site

Lee `docs/diseno.md` (qué es, reglas del motor, dirección visual) y `docs/plan.md` (carriles y contratos) antes de tocar código.

## Código

- Lo más simple que resuelva la tarea completa. Sin capas, opciones ni dependencias "por si acaso".
- Identificadores y comentarios en inglés; todo texto que ve el usuario en español de Honduras (tú, sin voseo).
- Funciones cortas, nombres claros. Comentarios solo para explicar un porqué que el código no muestra.
- `src/modules/<área>/domain.ts` es puro y se puede importar desde el navegador. `queries.ts` lee, `service.ts` escribe, `actions.ts` son Server Actions.
- Las pantallas nunca importan `platform/db`; llaman a `src/modules`.
- Toda Server Action: `runAction` + `requirePermission` + `parseInput` con Zod. Toda página del panel que restrinja contenido usa `requirePermission`.
- Coordenadas siempre `[lng, lat]`. Tiempos hacia el cliente en milisegundos. Días locales con `src/lib/time.ts`.
- Usa los componentes de `src/components/ui` y los colores de `globals.css`; no inventes colores sueltos.

## Interfaz

- Cada pantalla resuelve carga, vacío, error y teléfono (375 px).
- Teclado y lector de pantalla: etiquetas reales, foco visible, estado nunca solo por color.
- Los botones dicen lo que hacen ("Guardar vehículo"). Los errores dicen qué pasó y qué hacer.
- Prohibido: etiquetas en mayúsculas sostenidas, textos unidos con punto medio, guion largo como separador, flechas decorativas en botones, tarjetas idénticas en cuadrícula, degradados.

## Pruebas

- Unitarias junto al archivo (`x.test.ts`). Las de componentes empiezan con `// @vitest-environment jsdom`.
- Integración en `tests/integration`, con PostgreSQL real: `pnpm db:start` y `pnpm test:integration`.
- Prueba comportamiento que pueda romperse, no detalles de implementación.
