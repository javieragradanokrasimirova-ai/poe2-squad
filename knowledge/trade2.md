# Mercado trade2: cómo funciona y cómo filtramos

Comprobado el 11-dic-2026, antes de abrir la liga, contra `https://www.pathofexile.com/api/trade2/`. Lo que no se pudo comprobar está marcado **sin verificar**.

## Dónde está
- Web: `pathofexile.com/trade2` (inglés) o `es.pathofexile.com/trade2` (nombres y modificadores en español). La web exige iniciar sesión.
- Dentro del juego hay un mercado propio con búsqueda rápida (notas 1.0, capítulo 11).
- Liga: `Conquerors of Wraeclast`. La web abre `Standard` si no se indica otra.

## Enlaces
- Búsqueda guardada: `…/trade2/search/poe2/<liga>/<id>` (el id pertenece a esa liga).
- Búsqueda sin guardar: `…/trade2/search/poe2/<liga>?q=<JSON codificado>` con `{"query": …, "sort": {"price": "asc"}}`.
- `?q=` rellena todos los filtros (comprobado con sesión el 11-dic). **Si no tenías sesión, al iniciarla se pierde la consulta:** vuelve a pulsar el enlace.

## Forma de una consulta
```json
{
  "status": {"option": "securable"},
  "stats": [
    {"type": "and", "filters": [{"id": "pseudo.pseudo_increased_movement_speed", "value": {"min": 20}}]},
    {"type": "count", "value": {"min": 1}, "filters": [
      {"id": "pseudo.pseudo_total_elemental_resistance", "value": {"min": 20}},
      {"id": "pseudo.pseudo_total_life", "value": {"min": 25}}
    ]}
  ],
  "filters": {
    "type_filters": {"filters": {"category": {"option": "armour.boots"}, "rarity": {"option": "nonunique"}}},
    "req_filters": {"filters": {"lvl": {"max": 42}}},
    "equipment_filters": {"filters": {"es": {"min": 30}}}
  }
}
```
Un único se busca con `"name": "Wanderlust"` (en la web en español, con su nombre en español).

## Estado del vendedor
| Valor | Significado |
| --- | --- |
| `securable` | Solo compra instantánea. **Es el que usamos.** |
| `available` | Compra instantánea y en persona |
| `online` / `onlineleague` | Vendedor conectado / conectado en la liga |
| `any` | Todo, incluidos desconectados |

## Grupos de modificadores
- `and`: todos. `not`: ninguno. `count`: al menos N de la lista. `if`: si lo tiene, que cumpla el mínimo.
- `weight2` (suma ponderada): sin sesión da `Query is too complex`; **con sesión funciona**. Se ordena con `"sort": {"statgroup.N": "desc"}`, donde N es la posición del grupo en `stats` (empieza en 0). Como la web del mercado exige sesión, sirve en enlaces, pero la API anónima no puede validarlos.
- La web ofrece búsqueda en vivo («Activate Live Search»).
- La complejidad sube con cada filtro; las consultas anónimas tienen un límite menor.

## Filtros útiles
| Grupo | Campos | Para qué |
| --- | --- | --- |
| `type_filters` | `category`, `rarity`, `ilvl`, `quality` | Tipo de objeto. `nonunique` evita únicos |
| `req_filters` | `lvl`, `str`, `dex`, `int` | `lvl.max` = tu nivel: solo lo que puedes ponerte |
| `equipment_filters` | `es`, `ar`, `ev`, `spirit`, `rune_sockets`, `dps`… | `es.min` = escudo total de la pieza |
| `trade_filters` | `price`, `fee`, `indexed`, `collapse`, `sale_type`, `account` | `fee` = Oro que cuesta la compra; `indexed` = antigüedad |
| `misc_filters` | `corrupted`, `gem_level`, `gem_sockets`, `sanctified`… | Gemas y objetos especiales |

Precio: sin `option`, `price.max` se lee en equivalente de Orbes exaltados; con `option` se limita a una divisa (`exalted`, `divine`, `exalted_divine`, `chaos`…).

Categorías habituales: `weapon.wand`, `weapon.staff`, `armour.focus|helmet|chest|gloves|boots`, `accessory.amulet|belt|ring`, `jewel`.

## Modificadores que usa el Liche
Los «pseudo» suman todas las fuentes del objeto: son mejores que pedir un modificador concreto.

| Qué | Id |
| --- | --- |
| Vida total | `pseudo.pseudo_total_life` |
| Escudo plano total (joyería) | `pseudo.pseudo_total_energy_shield` |
| Resistencias elementales sumadas | `pseudo.pseudo_total_elemental_resistance` |
| Resistencia al caos | `pseudo.pseudo_total_chaos_resistance` |
| Inteligencia | `pseudo.pseudo_total_intelligence` |
| Velocidad de movimiento | `pseudo.pseudo_increased_movement_speed` |
| Huecos libres de prefijo / sufijo | `pseudo.pseudo_number_of_empty_prefix_mods` / `…suffix_mods` |
| + niveles a todos los hechizos / a hechizos de caos | `explicit.stat_124131830` / `explicit.stat_4226189338` (el de caos solo en varita y báculo) |
| Daño de hechizos % / de caos % | `explicit.stat_2974417149` / `explicit.stat_736967255` |
| Velocidad de lanzamiento % | `explicit.stat_2891184298` |
| Escudo máximo aumentado % | `explicit.stat_2482852589` |
| Magnitud de Marchitamiento | `explicit.stat_3973629633` |
| Espíritu (dos variantes) | `explicit.stat_3981240776` / `explicit.stat_2704225257` |

La lista completa sale de `/api/trade2/data/stats` (también `filters`, `items`, `leagues`, `static`). El prefijo 1.0 de «más daño de hechizos» **aún no estaba** en la lista: volver a mirarlo con la liga abierta y añadirlo a varita y foco. Mientras tanto no filtramos «daño aumentado» en armas: en 1.0 ya no es ese modificador (en joyas sí).

## Cómo comprar barato y suficiente
1. Ordena por precio ascendente y pon **mínimos**, no un tope de precio (el primer día nadie sabe qué vale cada cosa).
2. Un requisito obligatorio y un grupo `count` con alternativas. Pedir tres cosas buenas a la vez deja la búsqueda vacía.
3. Filtra siempre por `req_filters.lvl.max`.
4. Sin resultados: baja los mínimos (la web tiene el enlace «si no sale nada»). Cientos baratos: súbelos.
5. En compra instantánea pagas también Oro: si te falta, usa `fee.max`.

## Límites de la API
Por IP: 5 peticiones/10 s, 15/60 s, 30/300 s, 600/6 h. Pasarse bloquea varios minutos. La API valida la consulta: rechaza modificadores, filtros, categorías y órdenes que no existen.

## Grados que marcan los mínimos
Nivel requerido aproximado (80 % del nivel de objeto del modificador; fórmula **sin verificar** en 1.0). Detalle en `work/research/04-umbrales.md`.

| Modificador | Grados (nivel requerido) |
| --- | --- |
| Varita, niveles de caos | +1 (1), +2 (19), +3 (38), +4 (60) |
| Varita, todos los hechizos | +1 (4), +2 (28), +3 (48) |
| Báculo, niveles de caos | +2 (14), +3 (28), +4 (44), +5 (62) |
| Foco, todos los hechizos | +1 (26) |
| Velocidad de movimiento | 15 % (12), 20 % (26), 25 % (36), 30 % (52), 35 % (65) |
| Espíritu en amuleto | +30 (12) hasta +50 (43) |

## En el proyecto
- Etapas y mínimos: `reports/liche-etapas.json`. Consultas: `scripts/stage_searches.py` (`--validar` las prueba todas; tarda ~10 min).
- Búsquedas de la vista Comercio: `scripts/trade2_links.py`.

## Sin verificar
- Desde qué punto de la campaña deja el juego comprar con compra instantánea.
- Si `es.min` cuenta la pieza con la calidad al máximo.
- Si `lvl.max` deja fuera objetos sin requisito de nivel.
