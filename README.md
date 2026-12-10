# PoE2 Squad — Conquistadores de Wraeclast (1.0)

Sistema automatizado de inteligencia de mercado, arbitraje ajustado por Oro, profit-crafting y radar meta para **Path of Exile 2 (1.0)** con protocolo estricto **Cero PoE1**.

## Arquitectura
- **Capa 0 (`scripts/` · Python stdlib, 0 tokens):** Recolecta en vivo `api.poe2scout.com/poe2` y `poe.ninja/poe2`, calcula oportunidades de arbitraje/spread ponderadas por eficiencia de Oro, recoge feeds de comunidad, genera enlaces `pathofexile.com/trade2` y audita Cero-PoE1.
- **Squads IA (`squads/` · Codex GPT + OpenCode opcional):**
  - **Squad 1 (`gpt-6-astra`):** Radar Meta & Nichos (`reports/community-radar-launch.*`)
  - **Squad 2 (`gpt-6.2-sol`):** Market & Arbitrage Quant (`reports/day1-trade-playbook.*`)
  - **Squad 3 (`gpt-6.2-sol`):** Mechanics & Profit-Crafting (`reports/day1-trade-playbook.*`)
  - **Squad 4 (`gpt-6.2-sol`):** Starter 1.0 & Rutinas Cortas (`reports/starter-1.0-verdict.*`)
  - **Squad 5 (`opencode/deepseek-v4.1-flash-free`):** Pre-filtro mecánico de ruido (opcional)
- **Conocimiento verificado (`knowledge/`):** Reglas 1.0, lista negra PoE1 y enlace a las notas locales de PoE2 1.0.
- **Dashboard Web (`web/` · React 19 + Vite + Tailwind v4):** Panel responsivo para escritorio y móvil alimentado por `web/public/data/dashboard.json`.

## Uso rápido

```powershell
# 1. Ejecutar Capa 0 completa (mercado + comunidad + trade2 + auditoría Cero-PoE1 + JSON web)
python scripts/run_pipeline.py

# 2. Validar estrictamente que no haya contaminación de PoE1
python scripts/validate_poe2_only.py

# 3. Arrancar el dashboard en local
cd web
npm install
npm run dev
```

## Web pública y automatización híbrida 24/7

- Dashboard: https://javieragradanokrasimirova-ai.github.io/poe2-squad/
- Datos JSON: https://javieragradanokrasimirova-ai.github.io/poe2-squad/data/dashboard.json
- Repositorio y ejecuciones: https://github.com/javieragradanokrasimirova-ai/poe2-squad/actions

**GitHub Actions — Capa 0 cada 30 minutos:** el workflow `.github/workflows/update-and-deploy.yml` ejecuta la recolección de mercado y comunidad, actualiza búsquedas, valida Cero-PoE1 y genera el dashboard. En ejecuciones programadas o manuales guarda los snapshots JSON en `main`; después compila y publica GitHub Pages. También despliega al recibir cambios en `main`. Esta capa usa Python y Node, sin llamadas a modelos ni consumo de tokens. GitHub puede retrasar las ejecuciones programadas; la cadencia no es una garantía de puntualidad.

**T3 Code — Radar GPT cada 3 horas:** la segunda capa interpreta nichos y cambios de meta mediante `gpt-6-astra`, con sesión nueva (`freshSession: true`) y memoria compartida en `data/` y `reports/`. Su programación se gestiona por separado en T3 Code, no desde este workflow. GitHub Actions mantiene la web sin depender de que el ordenador local esté encendido; el Radar requiere su ejecutor T3 disponible. No se usa Antigravity.

Para lanzar una actualización manual, abrir **Actions → Update data and deploy Pages → Run workflow**. GitHub Pages debe tener **Source: GitHub Actions** en los ajustes del repositorio.
