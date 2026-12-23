# Cómo se trabaja el producto

La sesión principal orquesta: reparte, integra, hace los commits y habla con Angel. Nunca reparte algo que se resuelve en pocas llamadas.

## Carriles

| Agente      | Modelo | Dueño de                                                             |
| ----------- | ------ | -------------------------------------------------------------------- |
| `backend`   | Sonnet | `prisma/`, `src/modules/`, `src/platform/`, `src/app/api/`, `tests/` |
| `movil`     | Sonnet | `movil/`                                                             |
| `pantallas` | Sonnet | `src/app/` menos `api/`, `src/components/`                           |
| `revisor`   | Opus   | Nada: solo lee y opina                                               |

Nadie edita archivos de otro carril. Si hace falta, lo pide al orquestador.

## Una etapa, paso a paso

1. El orquestador escribe `docs/etapas/N.md`: contratos (tipos, rutas, tablas), reparto por carril y la prueba que cierra la etapa.
2. Crea un worktree por carril desde `producto`: `git worktree add -b etapa-N-backend D:/tracking-site-wt/backend producto`.
3. Los contratos y la migración van primero y solos. Después corren en paralelo hasta tres carriles.
4. Cada agente entrega: qué hizo, resultado real de sus pruebas y qué quedó dudoso.
5. `revisor` lee el cambio completo si toca permisos, empresas, ubicación, enlaces públicos o mensajes. El resto lo revisa el orquestador.
6. El orquestador une a `producto`, corre todo en el VPS con `tools/vps.sh`, prueba en navegador y teléfono, y anota el resultado en `docs/etapas/N.md`.
7. Se quitan los worktrees ya unidos.

## Reglas

- Las pruebas y compilaciones pesadas van en el VPS. En la PC, nunca más de dos procesos de Node a la vez.
- La app se compila en la nube de Expo y se prueba en teléfonos reales. Un emulador no sirve para la pantalla apagada.
- Ninguna etapa se da por hecha sin su prueba de `docs/producto.md`.
- La cuota no frena el trabajo (decisión de Angel, 2026-12-23). Cada tarea usa el modelo y la potencia que necesita, ni más ni menos. Si un límite corta algo, se guarda lo hecho y se retoma ahí.
- La demo pública sigue en `v2` y no se toca. El producto usa otra base y otro dominio.
- Se le pregunta a Angel antes de gastar dinero, publicar, enviar mensajes a personas reales o cambiar el alcance.
