# AGENTS.md — PoE2 Squad (Conquistadores de Wraeclast 1.0)

Guía operativa obligatoria para todos los chats especialistas e hilos ayudantes que trabajen en este repositorio.

## 1. Protocolo Estricto «Cero PoE1»
- Este proyecto cubre **exclusivamente Path of Exile 2 (Parche 1.0 · Conquistadores de Wraeclast / Conquerors of Wraeclast)**.
- **ANTES de dar cualquier consejo o guardar un informe**, verifica las reglas de PoE2 en `knowledge/poe2-rules.md` y la lista negra en `knowledge/poe1-blacklist.json`.
- **PROHIBIDO** mencionar o recomendar mecánicas/objetos exclusivos de PoE1: *Chaos Recipe*, *Orb of Alteration*, *Orb of Scouring*, *Orb of Fusing*, *Chromatic Orb*, *6-link body armour*, *Sextants*, *Atlas Scarabs*, *Harvest Lifeforce*, *Eldritch Ichor/Ember*, *Eater of Worlds / Searing Exarch*, *Maven's Orb*, *Divination Cards*, *Stacked Decks*, *Heist Blueprints*, *Blight Oils*, *Cluster Jewels*, *Awakened Gems*, *Veiled Chaos / Aisling*, *Regret/Blessed Orbs*, *Cartographer's Chisels*.
- Tras modificar cualquier archivo en `reports/` o `data/`, ejecuta siempre:
  ```powershell
  python scripts/validate_poe2_only.py; python scripts/build_dashboard_data.py
  ```

## 2. Fuente de Verdad del Parche 1.0
- Lee las notas completas locales (solo lectura) en:
  `C:\Users\Javi\.t3\projects\personal\poe2-patch-notes\public\ai\` (capítulos `01` a `13` y `poe2-1.0-completo.md`) y `public\data\patch-notes.json` (incluyendo *El Maestro de Armas*).
- URL pública: `https://poe2-notas.pages.dev/llms.txt`.
- Nombra siempre las entidades en **español con el nombre inglés oficial entre paréntesis** para facilitar búsquedas en `pathofexile.com/trade2`.

## 3. Política de Modelos (Reglas del Usuario)
- **PROHIBIDO `gpt-6.2-astra`** (baneado explícitamente por consumo de cuota y baja calidad).
- **Modelos permitidos en Codex:**
  - Tareas rápidas, radar, síntesis, UI o ayudantes paralelos: `gpt-6-astra` (`reasoningEffort: "medium"`).
  - Análisis cuantitativo profundo, profit-crafting y theorycrafting de builds: `gpt-6.2-sol` (o `gpt-6.1-sol` para rutinas frecuentes más ligeras).
- **Pre-filtro mecánico gratuito (opcional):** `opencode/deepseek-v4.1-flash-free` (`agent: "build"`) para limpiar/etiquetar ruido bruto de RSS/vídeos antes de pasárselo a GPT.
- **No delegar a Claude ni a Antigravity/Gemini** salvo que Javi lo autorice expresamente en el futuro.
- **Lanzar hilos ayudantes:** Cualquier chat especialista puede lanzar `delegate_task` (`codex`/`gpt-6-astra` o `opencode`) si una investigación grande se beneficia de paralelismo, manteniendo cada informe actualizado en `reports/` + validado con `validate_poe2_only.py`.

## 4. Memoria Compartida y Roles de los 3 Chats Especialistas
La memoria persistente vive en archivos del repo (`data/*.json`, `reports/*.md|json`, `knowledge/`), nunca en historiales interminables:
- **`📡 Radar Meta & Mercado` (`gpt-6-astra`):** Lee `data/market_latest.json`, `data/opportunities.json`, `data/community_latest.json`. Actualiza `reports/community-radar-launch.*` y dispara alertas de nichos/spikes. Los barridos programados deben usar `freshSession: true` para no inflar tokens.
- **`⚒️ Crafting & Trade` (`gpt-6.2-sol`):** Asistente rápido de tasación, *Merchant's Tabs*, *Currency Exchange* (midiendo siempre **eficiencia de Oro / Divines por 10k Gold**), *Reforja Fracturada de Castillos*, bases Actos 5–6 y búsquedas en `trade2`. Actualiza `reports/day1-trade-playbook.*` y `data/live_searches.json`.
- **`⚔️ Mi Personaje 1.0` (`gpt-6.2-sol`):** Progresión de campaña, upgrades por presupuesto, mapas seguros (cuidado con mapas *fail-on-death* de 1.0), rotación de **Comandantes del Atlas** y farmeo de Oro con builds de **<= 4-5 botones activos**. Actualiza `reports/starter-1.0-verdict.*` (guía **solo del Liche de Drenar esencia y Contagio**; la web la pinta tal cual, respetando su esquema JSON).

## 5. Web y Avisos (`data/alerts.json`)
La web tiene solo dos vistas: **Mi Liche** (la guía de `reports/starter-1.0-verdict.json` + árbol 1.0) y **Comercio** (avisos, tasas, búsquedas `trade2`, precios). No añadas secciones internas (agentes, modelos, auditorías).
- **Avisos:** cualquier chat que detecte algo explotable *ahora* añade una entrada a `data/alerts.json` → `alerts[]` con: `id` (único, kebab-case), `urgency` (`alta` | `media` | `baja`), `category` (`build`, `crafting`, `mercado`, `liga`…), `title`, `why`, `action` (qué hacer, en una frase), `items` (`[{"es","en"}]`), `tradeUrl` (o `null`), `createdAt` y `expiresAt` (ISO 8601 con zona). Los caducados se ocultan solos; borra los obsoletos al pasar. Sin emojis.
- **Árbol de pasivas:** `python scripts/build_tree_data.py` regenera `web/public/data/tree-1.0.json` y el sprite desde la exportación oficial de GGG (`grindinggear/poe2-skilltree-export`, ref fijada en `EXPORT_REF`). Si cambias notables o etapas, actualiza a la vez `STAGES` del script y `tree.notables` del informe.
- **Fichas al pasar el ratón (PoE2DB):** `python scripts/build_tooltips.py` regenera `web/public/data/tooltips.json` con la ficha en español de PoE2DB de cada gema, único, base y pasiva que nombra la guía, más los cambios 1.0 sacados de las notas. Ejecútalo tras editar la guía. Usa los nombres oficiales en español de PoE2DB.
- **Enlaces trade2:** las búsquedas sin guardar van como `…/trade2/search/poe2/<liga>?q=<JSON>` (`scripts/trade2_links.py`). Nunca metas la consulta comprimida en la ruta: trade2 solo acepta ahí IDs de búsquedas guardadas.
- Tras tocar la web: `npm --prefix web run build`.
