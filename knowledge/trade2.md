# Mercado trade2: cómo funciona y cómo filtramos

## Limpieza de mapas · 13 de diciembre de 2026

El panel y el validador comparten un máximo de 15 búsquedas cada 20 minutos, separadas al menos 65 segundos. Se respetan las pausas de las cabeceras y los demás clientes del PC. El límite es un máximo, sin obligación de consumirlo.

El mercado anónimo aceptó las consultas de compra instantánea de joyas, cinturones y anillos de la liga y devolvió ofertas. En las joyas se exige velocidad y se usa un grupo `count` para daño y escudo. El cinturón excluye con `not` el implícito de un solo espacio de vial. Revisa el número final en el anuncio. El anillo conserva velocidad y usa resistencias totales con el implícito. El panel descuenta las piezas que salen antes de repartir los mínimos entre ambas compras. Una redistribución manual invalida las cotizaciones originales.

«Mejor calidad» añade la suma ponderada al final de los grupos. «Menor precio» conserva los mínimos y quita la ponderación. Las búsquedas nuevas con sesión siguen sin comprobar. Las muestras por moneda pueden solaparse y caducan por separado a los 40 minutos.

## Observación en mapas · 13-dic-2026, 09:33–09:37 CET

Se comprobaron en el mercado inglés con sesión los filtros de compra instantánea a nivel máximo 71 para las seis piezas de «Objetivo» y el anillo «Flexible». Se abrieron las tres monedas por separado y se revisaron las restricciones visibles. El anillo personalizado de prueba también rellenó cuatro mínimos, tope de 48,1 orbes de caos (Chaos Orbs) y 60.000 de Oro. Las demás variantes e idiomas requieren comprobación.

Los precios en `reports/liche-liga.json` siguen el orden exaltado, caos y divino. Cada pareja recoge el precio y el Oro del primer anuncio de esa búsqueda en esa lectura. Un valor nulo indica cero ofertas. La hora por pieza es la del cierre de la consulta, con precisión de minutos. Las referencias caducan a las 24 horas y se ocultan si cambia el nivel o los filtros. No se conserva ningún anuncio ni identidad.

Los filtros `pseudo.pseudo_total_cold_resistance`, `pseudo.pseudo_total_fire_resistance` y `pseudo.pseudo_total_chaos_resistance` suman el implícito. Restar el anillo antiguo antes de calcular el cambio. Las búsquedas modificadas por el usuario requieren comprobar los valores en pantalla.

## Referencia de la API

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
- Aceptadas con sesión (11-dic, antes de abrir): pseudo dentro de `weight2`, pesos decimales, 8 filtros en un grupo y un grupo `weight2` junto a otro `count`.
- La web ofrece búsqueda en vivo («Activate Live Search»). No la usamos: pide la pestaña abierta y reaccionar rápido.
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
Los «pseudo» suman las fuentes del objeto, **runas engarzadas incluidas**: son mejores que pedir un modificador concreto, pero una runa puede ser la que hace cumplir el filtro.

| Qué | Id |
| --- | --- |
| Vida total | `pseudo.pseudo_total_life` |
| Escudo plano global (joyería) | `pseudo.pseudo_total_energy_shield`. El de una armadura es local (`explicit.stat_4052037485`): en armaduras pide `es.min` |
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
| Espíritu (dos variantes) | `explicit.stat_3981240776` / `explicit.stat_2704225257`; el implícito del amuleto es `implicit.stat_3981240776` y solo una suma ponderada los junta |
| Daño degenerativo % / magnitud de maldiciones | `explicit.stat_967627487` (también `desecrated.`) / `explicit.stat_2353576063` |
| Niveles de una gema concreta | `explicit.stat_448592698|139` (Drenar esencia) |
| Espíritu por notable en el radio (Contra la oscuridad) | `explicit.stat_3991877392` |

La lista completa sale de `/api/trade2/data/stats` (también `filters`, `items`, `leagues`, `static`). El prefijo 1.0 de «más daño de hechizos» ya se puede filtrar (visto el 12-dic): báculo `explicit.stat_2886964002`, varita `explicit.stat_586295982`, foco `explicit.stat_3217704906`. No filtres «daño aumentado» en armas: en 1.0 ya no es ese modificador (en joyas sí).

## Elegir varias piezas a la vez
1. Por hueco, varias búsquedas `weight2`: ordenadas por precio con distintos mínimos de puntuación, y por puntuación con tope de precio.
2. Combinar los candidatos con un cálculo que respete el tope del 75 % por elemento, las runas (+18 % cada runa superior en armadura), el precio y la comisión en Oro.
3. Lo barato se vende en minutos: entregar búsquedas con mínimos, no anuncios concretos, y comprobar que devuelven resultados.

## Búsquedas ponderadas del proyecto
En piezas defensivas la búsqueda principal pide «puntos de defensa»: resistencia elemental 1, caos 1,5, vida 0,3, Inteligencia 0,2 (en joyería, además, escudo y Espíritu 0,5). El enlace «si no sale nada» no pondera y funciona sin sesión.
- Defecto conocido: puntúa igual una resistencia que ya tienes al máximo. Si te falta una concreta, pídela a mano.
- En armas no ponderamos daño: los pesos dependerían de cosas que no hemos medido.

## Gema de Drenar esencia
Cada nivel de gema es la mejora de daño más barata (≈ +18 % por nivel). La tabla nivel de gema → nivel de personaje e Inteligencia está en `reports/liche-etapas.json` (`gem`, de PoE2DB) y la web la aplica a tu nivel. Su precio en el Mercado de Divisas está **sin verificar**.

## Vender
Precio al nivel del tercero al quinto anuncio comparable; si no se vende, bajar un 10–15 %. Dejarlo puesto en la pestaña de mercader antes de desconectar.

## Cómo comprar barato y suficiente
1. Ordena por precio ascendente y pon **mínimos**, no un tope de precio (el primer día nadie sabe qué vale cada cosa).
2. Un requisito obligatorio y un grupo `count` con alternativas. Pedir tres cosas buenas a la vez deja la búsqueda vacía.
3. Filtra siempre por `req_filters.lvl.max`.
4. Sin resultados: baja los mínimos (la web tiene el enlace «si no sale nada»). Cientos baratos: súbelos.
5. En compra instantánea pagas también Oro: si te falta, usa `fee.max`.

## Límites de la API
Por IP: 5 peticiones/10 s, 15/60 s, 30/300 s, 600/6 h. Pasarse bloquea varios minutos. La API valida la consulta: rechaza modificadores, filtros, categorías y órdenes que no existen.

## Grados que marcan los mínimos
Nivel requerido aproximado (80 % del nivel de objeto del modificador; fórmula **sin verificar** en 1.0). Usa la tabla como aproximación. Confirma los requisitos del anuncio antes de comprar. Los filtros de campaña están en [stage_searches.py](../scripts/stage_searches.py).

| Modificador | Grados (nivel requerido) |
| --- | --- |
| Varita, niveles de caos | +1 (1), +2 (19), +3 (38), +4 (60) |
| Varita, todos los hechizos | +1 (4), +2 (28), +3 (48) |
| Báculo, niveles de caos | +2 (14), +3 (28), +4 (44), +5 (62) |
| Foco, todos los hechizos | +1 (26) |
| Velocidad de movimiento | 15 % (12), 20 % (26), 25 % (36), 30 % (52), 35 % (65) |
| Espíritu en amuleto | +30 (12) hasta +50 (43) |

## En el proyecto
- `reports/liche-etapas.json` define las etapas y los mínimos. `python scripts/stage_searches.py --validar` prueba las consultas compatibles con la API anónima. Añade `--solo-limpieza` para las cuatro de mapas T12. El tiempo depende de la cuota compartida.
- Búsquedas de la vista Comercio: `scripts/trade2_links.py`.

## Sin verificar
- El orden que devuelve el mercado con las ponderaciones de T12 en una sesión iniciada.
- Que `pseudo_total_energy_shield` no sume el escudo local de las armaduras.
- Que la velocidad de lanzamiento no suba el daño sostenido de Drenar esencia (por eso ya no se exige, pero tampoco se descarta).
- Desde qué punto de la campaña deja el juego comprar con compra instantánea.
- Si `es.min` cuenta la pieza con la calidad al máximo.
- Si `lvl.max` deja fuera objetos sin requisito de nivel.
