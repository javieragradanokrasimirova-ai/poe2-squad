# AGENTS.md — PoE2 Squad (Conquistadores de Wraeclast 1.0)

Reglas obligatorias para el chat gestor, sus ayudantes y el barrido programado. Este es el único archivo de reglas.

## 1. Protocolo Estricto «Cero PoE1»
- Este proyecto cubre **exclusivamente Path of Exile 2 (Parche 1.0 · Conquistadores de Wraeclast / Conquerors of Wraeclast)**.
- **ANTES de dar cualquier consejo o guardar un informe**, verifica las reglas de PoE2 en `knowledge/poe2-rules.md` y la lista negra en `knowledge/poe1-blacklist.json`.
- **PROHIBIDO** mencionar o recomendar mecánicas/objetos exclusivos de PoE1: *Chaos Recipe*, *Orb of Alteration*, *Orb of Scouring*, *Orb of Fusing*, *Chromatic Orb*, *6-link body armour*, *Sextants*, *Atlas Scarabs*, *Harvest Lifeforce*, *Eldritch Ichor/Ember*, *Eater of Worlds / Searing Exarch*, *Maven's Orb*, *Divination Cards*, *Stacked Decks*, *Heist Blueprints*, *Blight Oils*, *Cluster Jewels*, *Awakened Gems*, *Veiled Chaos / Aisling*, *Regret/Blessed Orbs*, *Cartographer's Chisels*.
- Tras modificar cualquier archivo en `reports/` o `data/`, ejecuta siempre:
  ```powershell
  python scripts/validate_poe2_only.py; python scripts/build_dashboard_data.py
  ```

## 2. Qué se considera verdad
Orden de autoridad. Una fuente de abajo nunca contradice a una de arriba:
1. Notas oficiales 1.0 locales (solo lectura) en `../personal/poe2-patch-notes` o la carpeta indicada por `POE2_NOTES_ROOT`. Lee los capítulos 01 a 13 de `public/ai` y `public/data/patch-notes.json`. URL pública: `https://poe2-notas.pages.dev/llms.txt`.
2. Exportación oficial del árbol de GGG (`grindinggear/poe2-skilltree-export`).
3. PoE2DB. Muchos valores aún pueden ser anteriores a la 1.0.
4. Datos de ladder de ligas anteriores: dicen qué se jugó, no qué funciona en 1.0.
5. Guías de autores y opinión de la comunidad.

- Cada afirmación sobre la build es **confirmada**, **refutada** o **sin verificar**, con su fuente. Lo que no tiene fuente no se presenta como dato.
- `knowledge/liche.md` registra lo ya decidido. Léelo antes de opinar. Para cambiar una decisión hace falta una fuente de igual o mayor autoridad, o una prueba dentro del juego, y se anota allí.
- Nombra siempre las entidades en **español con el nombre inglés oficial entre paréntesis** para facilitar búsquedas en `trade2`.

## 3. Quién hace qué
- **Chat gestor (orquestador):** GPT-6.3 Astra, `reasoningEffort: "medium"` y `serviceTier: "priority"` (modo turbo), desde el 15-dic-2026. Antes lo era Claude Sonnet 5.5. Es el único que edita la guía, la web y las reglas, y el único que hace commit de ellas. Decide los desacuerdos según la sección 2. Al empezar lee `knowledge/mercado.md` y, en local, `%LOCALAPPDATA%\poe2-squad\relevo-gestor.md` (estado personal, sin versionar).
- **Ayudantes:** investigan o revisan y escriben su informe en `work/research/` (sin versionar). No editan nada más ni hacen commit.
- **Barrido programado (cada 3 h, `freshSession: true`):** solo `reports/community-radar-launch.*` y sus avisos (`id` con prefijo `radar-`) en `data/alerts.json`. Usa enlaces públicos de las notas y rutas relativas del repo al citar fuentes. No ejecuta recolectores: de eso se encarga el workflow cada 20 min.
- La memoria vive en el repo (`knowledge/`, `reports/`, `data/`), no en historiales de chat.
- Antes de publicar cambios de código ejecuta `python -B scripts/check.py`. Para orientarte usa `python -B scripts/ops_check.py --solo contexto`. Es un índice complementario. Consulta `knowledge/monje.md` para el Monje y `knowledge/trabajo-con-agentes.md` para evaluar métodos de trabajo. Al adoptar una recomendación externa, busca la fuente original, un contraejemplo y una prueba local. Distingue resultados medidos de estimaciones.

## 4. Modelos (reglas del usuario)
- **PROHIBIDO `gpt-6.2-astra`.**
- **Automatizaciones (tareas programadas): Gemini (`antigravity`), nunca GPT.** Radar: `gemini-4-hydrogen` con `thought_level: "high"`.
- Codex: `gpt-6-astra` (`reasoningEffort: "medium"`) para tareas rápidas y síntesis; `gpt-6.2-sol` (o `gpt-6.1-sol`) para análisis profundo de builds, mercado y crafteo; `gpt-6.3-astra` en `persistent` para encargos grandes cuando el usuario lo pida.
- Opcional: `opencode/deepseek-v4.1-flash-free` (`agent: "build"`) para limpiar ruido.
- Claude: `claude-sonnet-5-5` fue el gestor hasta el 15-dic-2026; `claude-opus-5-5` solo para arquitectura o diseño pesados.
- Gestor actual: `gpt-6.3-astra` en `medium` con `serviceTier: "priority"`. Los ayudantes siguen las reglas de arriba.
## 5. El jugador
- Estándar con comercio. Viernes de estreno largo; entre semana, sesiones cortas.
- Ruta activa: Monje Artista marcial (Martial Artist), de ballesta a Palma fragmentadora (Shattering Palm). El Liche queda archivado. No mezcles sus datos con los del Monje. Prioriza movilidad, limpieza de grupos y daño contra jefes con 4–5 botones activos como máximo.
- En el mercado cuenta la **eficiencia de Oro (Divinos por cada 10k de Oro)**.
- Comunicación: español, corto y claro, con pasos concretos. El jugador dicta por voz y manda capturas. Pronombres neutros. Comprueba los datos reales antes de aconsejar y di qué no está verificado.
- La red de clase puede bloquear `pathofexile.com`. La API de búsqueda valida consultas sin sesión, pero la web del mercado la exige: no des por probado que un enlace rellena los filtros si no lo has visto.

## 6. Web, datos y avisos
La web tiene dos vistas. **Guía** muestra solo el Monje (Ahora, Campaña y Palma y mapas). Los enlaces antiguos del Liche apuntan a su equivalente del Monje. **Comercio** reúne avisos, tasas, búsquedas `trade2` y precios. Conserva los enlaces anteriores, incluido `?vista=liche`. No añadas secciones internas (agentes, modelos, auditorías). Sin emojis.
- **Avisos:** lo explotable *ahora* va a `data/alerts.json` → `alerts[]` con: `id` (único, kebab-case), `urgency` (`alta` | `media` | `baja`), `category` (`build`, `crafting`, `mercado`, `liga`…), `title`, `why`, `action` (qué hacer, en una frase), `items` (`[{"es","en"}]`), `tradeUrl` (o `null`), `createdAt` y `expiresAt` (ISO 8601 con zona). Los caducados se ocultan solos; borra los obsoletos al pasar.
- **Árbol de pasivas:** `python scripts/build_tree_data.py` regenera `web/public/data/tree-1.0.json` y el sprite (ref fijada en `EXPORT_REF`). Si cambias notables o etapas, actualiza a la vez `STAGES` del script y `tree.notables` del informe.
- **Fichas al pasar el ratón (PoE2DB):** `python scripts/build_tooltips.py` regenera `web/public/data/tooltips.json`. Ejecútalo tras editar la guía. Usa los nombres oficiales en español de PoE2DB.
- **Enlaces trade2:** las búsquedas sin guardar van como `…/trade2/search/poe2/<liga>?q=<JSON>` (`scripts/trade2_links.py`). Nunca metas la consulta comprimida en la ruta. Lee `knowledge/trade2.md` antes de crear filtros.
- **Etapas («Tu etapa»):** pasos y compras por acto en `reports/liche-etapas.json`; los únicos y su nivel salen de `uniques` en la guía (`from`, `level`, `buy`). Tras cambiar filtros: `python scripts/stage_searches.py --validar`.
- **Panel local:** `activar-panel.cmd` → `scripts/panel_windows.py` instala y arranca `scripts/level_server.py` (solo `127.0.0.1:47811`). Los datos personales viven en `%LOCALAPPDATA%\poe2-squad` y nunca van al repo ni a la web pública. Del registro del juego solo líneas de subida de nivel y de zona: contiene chat ajeno, no amplíes lo que lee. Nada de eludir protecciones antibots ni usar cookies; `trade2` solo consultas. Tras cambiarlo: `python scripts/test_local_panel.py`. Los paneles instalados se actualizan solos desde `main`: cada push que toque el panel llega a los dos PCs. Entre ellos solo viajan las marcas de la web y las cotizaciones (repo privado `poe2-squad-estado`, `scripts/local_sync.py`).
- **Refresco de precios:** apagado desde el 27-12-2026 a petición del usuario, igual que el radar programado. Los precios de la web solo se actualizan al publicar o al lanzar el workflow a mano. No los reactives sin que lo pida. Haz `git pull --rebase` antes de cada push.
- Tras tocar la web: `npm --prefix web run build`.
