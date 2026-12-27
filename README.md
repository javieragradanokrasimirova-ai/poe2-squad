# PoE2 Squad — Conquistadores de Wraeclast (1.0)

Guía del Monje de ballesta a Palma fragmentadora, con panel de comercio para **Path of Exile 2 (1.0)**.

Para comprobar la copia local sin actualizar datos, ejecuta `python -B scripts/ops_check.py --solo diagnostico`. La antigüedad de un informe no acredita que una tarea haya fallado.

- Web: https://javieragradanokrasimirova-ai.github.io/poe2-squad/
- Datos JSON: https://javieragradanokrasimirova-ai.github.io/poe2-squad/data/dashboard.json
- Reglas de trabajo: [AGENTS.md](AGENTS.md)

## Arranque en otro equipo

Python 3.12 usa solo la biblioteca estándar. La web usa Node.js 22, npm, React y Vite. Desde la raíz, instala las dependencias una vez y verifica la copia sin descargar precios ni acceder al perfil.

```powershell
npm --prefix web ci
python -B scripts/check.py
```

El mismo comando de comprobación se ejecuta en GitHub antes de publicar. Descubre las pruebas de Python, ejecuta las de la web y compila en `web/dist/`. Para trabajar en la interfaz usa `npm --prefix web run dev`.

## Dónde cambiar cada cosa

| Tarea | Fuente que se edita | Interfaz o resultado |
|---|---|---|
| Monje | [Decisiones](knowledge/monje.md), [campaña](web/src/monk.ts) y [mapas](web/src/monkEndgame.ts) | [Componentes del Monje](web/src/components/monk/) |
| Liche (archivo) | [Decisiones](knowledge/liche.md), [guía](reports/starter-1.0-verdict.json) y [etapas](reports/liche-etapas.json) | [Componentes del Liche](web/src/components/lich/) |
| Comercio | [Método](knowledge/mercado.md), [filtros](knowledge/trade2.md), [señales](scripts/market_signals.py) y [fabricación](web/src/craft.ts) | [Componentes de comercio](web/src/components/trade/) |
| Navegación y recursos comunes | [Rutas](web/src/nav.ts), [estado](web/src/store.ts) y [entrada](web/src/App.tsx) | [Componentes compartidos](web/src/components/shared/) |
| Avisos | [Avisos vigentes](data/alerts.json) e [informe del radar](reports/community-radar-launch.md) | El [generador](scripts/build_dashboard_data.py) omite los caducados |
| Panel de Windows | [Instalador](scripts/panel_windows.py), [servidor](scripts/level_server.py) y [actualizador](scripts/local_update.py) | Instalación privada por equipo |

## Datos y regeneración

Los archivos de [datos públicos](web/public/data/) son resultados generados. Para cambiar el contenido, edita su fuente. Los comandos de los árboles y fichas solo hacen falta si cambia la guía correspondiente.

| Resultado | Comando |
|---|---|
| Precios, comunidad y web con descarga nueva | `python scripts/run_pipeline.py` |
| Auditoría y web a partir de la copia local | `python scripts/validate_poe2_only.py` y después `python scripts/build_dashboard_data.py` |
| Árbol base y ruta del Liche | `python scripts/build_tree_data.py` |
| Ruta del Monje | `python scripts/build_monk_tree.py` |
| Fichas de ambas guías | `python scripts/build_tooltips.py` |

Para regenerar las fichas, el [catálogo de fuentes](knowledge/patch-1.0-sources.json) apunta al proyecto vecino de notas. Si está en otro lugar, define `POE2_NOTES_ROOT` con su carpeta raíz. La compilación normal usa las fichas versionadas.

## Continuar en T3 Code

- `python -B scripts/ops_check.py --solo contexto` resume rutas, fuentes y decisiones. [AGENTS.md](AGENTS.md) reúne las reglas y [Trabajo con agentes](knowledge/trabajo-con-agentes.md) explica el método.
- Las investigaciones provisionales de los ayudantes permanecen en la carpeta local ignorada `work/`. Las decisiones verificadas se conservan en [knowledge](knowledge/) con su fuente y sus límites.
- El perfil, el relevo personal y los registros se quedan en la carpeta privada del panel. Los datos publicados deben poder leerse en una copia limpia del proyecto.

## Panel local (automático)
Doble clic en `activar-panel.cmd` una vez: instala el panel en `%LOCALAPPDATA%\poe2-squad`, lo arranca y lo deja iniciándose con la sesión de Windows. Se abre en http://127.0.0.1:47811/. `apagar-panel.cmd` lo detiene y quita el inicio automático.

- Necesita `%LOCALAPPDATA%\poe2-squad\perfil.json` con `poeNinjaAccount`, `character`, `leagueSlug` y `tradeLeague` (no va al repo).
- Consulta mientras la página está abierta (en un PC siempre encendido, `python scripts/panel_windows.py activar --siempre`, también sin ella): datos de mercado cada 5 min, personaje y comparación cada 30 min, búsquedas de `trade2` de una en una.
- El personaje se lee de su página pública de poe.ninja, que lo actualiza cada varias horas. Del registro del juego solo lee subidas de nivel y zona.
- La web pública no lleva ningún dato personal.
- **Se actualiza solo:** cada 30 min trae `main` a `%LOCALAPPDATA%\poe2-squad\fuente`, y si cambió el panel lo compila, pasa las pruebas e instala. Si algo falla, sigue la versión anterior y queda en `actualizacion.log`.
- **Dos PCs:** los avisos ocultos, los únicos vistos, el idioma del mercado y los precios recientes se comparten por el repositorio privado `poe2-squad-estado`. Nada del personaje sale del PC. Necesita `gh auth login` con la cuenta del repositorio.

## Automatización
- **Datos:** `.github/workflows/update-and-deploy.yml` recoge, valida, guarda los snapshots en `main` y publica en GitHub Pages. Lo dispara el Worker (el horario propio de GitHub se salta casi todas las ejecuciones) y cada push a `main`.
- **Radar y refresco de precios:** apagados desde el 27-12-2026. El radar era una tarea programada de T3 Code cada 3 horas.
- **Token del Worker:** token fino de GitHub limitado a este repositorio (Actions: lectura y escritura). Cuando caduque, crea otro y ejecuta `npx wrangler secret put GH_TOKEN` en `infra/price-cron/`.
