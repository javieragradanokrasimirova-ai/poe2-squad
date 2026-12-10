# Base Operativa PoE2 1.0 — Protocolo «Cero PoE1»

> **Regla de oro:** Este repositorio trabaja exclusivamente con **Path of Exile 2 (Parche 1.0 — Conquistadores de Wraeclast / Conquerors of Wraeclast)**. Cualquier estrategia, moneda, receta o mecánica de PoE1 queda **estrictamente prohibida**.

---

## 1. Novedades Críticas de PoE2 1.0 (Conquistadores de Wraeclast)

- **Campaña completa de 6 actos:** Se añaden los **Actos 5 y 6** (24 zonas nuevas, 18 jefes únicos nuevos, >120 tipos de objeto base nuevos) y se **eliminan los interludios**.
- **Nuevas clases jugables:** **El Duelista (The Duelist)** (con ascendencias incluyendo *El Maestro de Armas / Master-at-Arms*) y **La Sombra (The Shadow)**. Entran en mercado armas específicas como **Espadas (Swords)**, **Dagas (Daggers)** y **Trampas (Traps)**.
- **Liga Conquistadores de Wraeclast (Endgame & Mercado):**
  - **Reforja Fracturada de Castillos:** Material de fabricación nuevo obtenido en cámaras del tesoro de castillos que sustituye modificadores no deseados por **modificadores fracturados aleatorios** fijados al objeto.
  - **Comandantes del Atlas en tiempo real:** Sistema que permite asignar tropas y **Piedras guía (Waystones)** a un comandante para que complete mapas de forma pasiva y recoja recompensas y **Oro (Gold)** mientras estás offline o en sesiones cortas.
  - **Conquista de facciones (>100 castillos):** Otorga bonificaciones como rareza de objetos aumentada y acceso a mapas especiales.
- **Reestructuración del Atlas (75 puntos):** Árbol principal rediseñado a 75 puntos; los jefes finales de liga ahora otorgan 3 puntos para su árbol de pasivas (excepto Expedición). Además, mapas concretos (`The Jade Isles`, `Sacred Reservoir`, `Derelict Mansion`, `Sealed Vault`, `The Patriarch Halls`, `The Matriarch Halls`) ahora son de **intento único por muerte (fail-on-death)**.
- **Cambios de economía y crafteo 1.0:**
  - **Hechiceros (Báculos / Varitas / Focos):** Los modificadores de `+nivel a gemas de hechizo` pasan de **sufijo a prefijo** (máx. +4/+5 en báculos, +3/+4 en varitas, +1 en focos) y los prefijos de daño aumentado pasan a **más daño (More damage)** con nuevos sufijos.
  - **Runas y Núcleos de alma:** Mejora enorme a Runas de hierro, desierto, glaciales y tormenta en varitas/báculos; Runas del cuerpo y mente mejoradas en armas marciales y armaduras; `Soul Core of Quipolatl` limitado a 1; `Soul Core of Vizoma` añadido; `Idol of Thruldana` permite +1 veneno simultáneo.
  - **Esencia de la fisura (Essence of the Breach):** Aplica `+20% a la Calidad máxima` como modificador fracturado.
  - **Augurios de Ritual (Omens):** Se eliminaron `Omen of Chaotic Rarity`, `Omen of Chaotic Quantity`, `Omen of Chaotic Monsters` y `Omen of Chaotic Effectiveness`. Los augurios abisales de Amanamu ya no son 100% garantizados y escalan con cantidad.
  - **Modificadores profanados (Desecrated Modifiers):** No se pueden fracturar.
  - **Orbes de fractura:** Requieren un objeto raro con al menos 4 modificadores fracturables.

---

## 2. Reglas Económicas Propias de PoE2 (Diferencias Vitales)

### A. Currency Exchange (Mercado de Divisas y Apilables)
- Funciona mediante órdenes límite o compra instantánea dentro del juego para divisas, fragmentos, runas, esencias, augurios, huesos abisales, gemas sin tallar, catalizadores y tabletas.
- **Factor limitante = ORO (Gold):** Toda orden cobra una comisión en **Oro no comerciable** que escala con el volumen, rareza y volatilidad.
- **Anti-trampa de micro-flipping:** Comprar/vender márgenes minúsculos en grandes cantidades te vacía el oro sin apenas beneficio neto en Divinos.
- **Métrica obligatoria de nuestras squads:** Evaluar siempre **Divinos/hora** Y **Eficiencia de Oro (Divinos por cada 10k de Oro)**.

### B. Merchant's Tabs (Mercado Asíncrono de Equipo y Únicos)
- Permiten vender equipo, joyas, gemas y únicos **offline** desde tu alijo.
- **Impuesto al comprador:** El comprador paga un coste en Oro al instante de la compra según rareza, nivel y número de modificadores.
- Al hacer *sniping* o comprar bases/únicos para *profit-crafting*, el coste real incluye **Precio en Exalted/Divine + Coste de Oro de la compra**.

### C. Sistema de Gemas, Sockets y Mecánicas Únicas de PoE2
- **Gemas de habilidad y asistencia:** Los engarces viven en la gema (no en armaduras ni armas) y se amplían con **Orbe de joyero menor / mayor / perfecto (Lesser / Greater / Perfect Jeweller's Orb)**.
- **Espíritu (Spirit):** Recurso específico para habilidades persistentes, auras, heraldos y esbirros.
- **Mapas del Atlas:** Se abren con **Piedras guía (Waystones)** y se potencian con **Tablillas (Tablets)** y el árbol del Atlas.

---

## 3. Protocolo Estricto «Cero PoE1»

Todas las squads y scripts deben verificar antes de publicar que **NO** aparecen mecánicas exclusivas de PoE1 como:
- *Chaos Recipe* (receta de sets raros sin identificar en vendedor)
- *Orb of Alteration*, *Orb of Scouring*, *Orb of Fusing*, *Chromatic Orb*, *Orb of Regret*, *Blessed Orb*, *Cartographer's Chisel*, *Glassblower's Bauble*
- *6-link body armour / chest*, enlaces de colores en armaduras
- *Sextants*, *Atlas Scarabs*, *Harvest Lifeforce*, *Horticrafting*, *Eldritch Ichor/Ember*, *Eater of Worlds / Searing Exarch*, *Maven's Orb / Orb of Conflict*
- *Divination Cards*, *Stacked Decks*, *Heist Blueprints*, *Blight Oils*, *Cluster Jewels*, *Timeless Emblems*, *Awakened Gems*, *Veiled Chaos / Aisling*, *Synthesised implicits*

*(Sí son válidos en PoE2: `Jeweller's Orb`, `Chaos Orb`, `Vaal Orb`, `Divine Orb`, `Exalted Orb`, `Breach`, `Delirium`, `Expedition`, `Ritual`, `Abyss`, `Essence`, `Incursion`, `Waystones`, `Tablets`, `Omens`, `Runes`, `Soul Cores`, `Idols`.)*
