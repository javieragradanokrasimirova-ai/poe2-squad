# PoE2 Squad — Conquistadores de Wraeclast (1.0)

Guías del Monje de ballesta a Palma fragmentadora y del Liche de Drenar esencia y Contagio, con panel de comercio para **Path of Exile 2 (1.0)**.

Para comprobar la copia local sin actualizar datos, ejecuta `python -B scripts/ops_check.py --solo diagnostico`. La antigüedad de un informe no acredita que una tarea haya fallado.

- Web: https://javieragradanokrasimirova-ai.github.io/poe2-squad/
- Datos JSON: https://javieragradanokrasimirova-ai.github.io/poe2-squad/data/dashboard.json
- Reglas de trabajo: [AGENTS.md](AGENTS.md)

## Piezas
- `scripts/` (Python, sin modelos): mercado (`poe2scout`, `poe.ninja`), comunidad, enlaces `trade2`, auditoría Cero-PoE1 y datos de la web.
- `reports/`: la guía (`starter-1.0-verdict.json`), las etapas y sus compras (`liche-etapas.json`), el radar y el plan de comercio.
- `knowledge/`: lo verificado sobre la build, reglas 1.0 y lista negra de PoE1.
- `web/`: React + Vite.
- `infra/price-cron/`: Worker de Cloudflare que lanza la actualización cada 20 min.

## Uso
```powershell
python scripts/run_pipeline.py        # datos + auditoría + JSON de la web
python scripts/validate_poe2_only.py  # solo la auditoría
npm --prefix web run dev              # web en local
```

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
- **Radar:** tarea programada de T3 Code cada 3 horas, que necesita el PC encendido.
- **Token del Worker:** token fino de GitHub limitado a este repositorio (Actions: lectura y escritura). Cuando caduque, crea otro y ejecuta `npx wrangler secret put GH_TOKEN` en `infra/price-cron/`.
