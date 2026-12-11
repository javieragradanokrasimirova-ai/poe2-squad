# PoE2 Squad — Conquistadores de Wraeclast (1.0)

Guía del Liche de Drenar esencia y Contagio y panel de comercio para **Path of Exile 2 (1.0)**.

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

## Detector de nivel (opcional)
Doble clic en `detector-nivel.cmd` mientras juegas y pulsa «Conectar con el juego» en la web. Lee del registro del juego solo tus subidas de nivel y la zona, y las sirve únicamente a este PC.

## Automatización
- **Datos:** `.github/workflows/update-and-deploy.yml` recoge, valida, guarda los snapshots en `main` y publica en GitHub Pages. Lo dispara el Worker (el horario propio de GitHub se salta casi todas las ejecuciones) y cada push a `main`.
- **Radar:** tarea programada de T3 Code cada 3 horas, que necesita el PC encendido.
- **Token del Worker:** token fino de GitHub limitado a este repositorio (Actions: lectura y escritura). Cuando caduque, crea otro y ejecuta `npx wrangler secret put GH_TOKEN` en `infra/price-cron/`.
