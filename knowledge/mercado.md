# Mercado de Conquistadores de Wraeclast (1.0): lo aprendido

Notas del 15-dic-2026 (liga empezada el 11-dic ~20:00 UTC, día ~4). Son datos de mercado y método, no patrimonio: nada personal va aquí (ver `AGENTS.md`). Confianza general: baja a media. Solo hay 3–4 ligas pasadas con datos y ninguna es la 1.0.

## Fuentes y trampas de los datos
- **poe2scout** (`api.poe2scout.com/poe2`). Usar el `User-Agent` genérico `PoE2-Squad/1.0 (personal non-commercial dashboard)`.
  - `.../Leagues/<liga>/Items/<ItemId>/History?logCount=500&endTime=...` es la foto horaria real. Hay que paginar hacia atrás con `HasMore`.
  - `CurrentPrice` del listado por categoría y poe.ninja **van retrasados** en objetos que se mueven rápido. El 15-dic la Runa de Aldur marcaba 3.202 ex (≈15 div) y la foto real era 5.822 ex (≈27,5 div).
  - Las etiquetas `Time` del History son cubos sintéticos relativos al `endTime` de la consulta, no la hora real. Para unir páginas, alinear con el `Epoch` de `ExchangeSnapshot`.
  - A veces da 500 o se agota a los 30 s: reintentar con 60 s de margen. Para listar objetos de una liga: `/Items/Categories` y luego `/Currencies/ByCategory?category=<ApiId>&page=N&perPage=100`.
  - Ids útiles: Divino (Divine Orb) 291, Exaltado (Exalted Orb) 290, Aldur's Legacy 13607, Rigwald's Ferocity 4649. Los ids de objeto se repiten entre ligas.
- **poe.ninja** (`valueExalted`, `valueDivine`, `sparklineChange7d` en `data/market_latest.json`). Sirve para tendencia, no para el último precio.
- La pila de comercio en divisas (exchange) cobra **4.000 de oro por orden**. En una orden, el icono de la izquierda es lo que se quiere (Compra) y el de la derecha lo que se da (Venta).

## El Divino sube y lo mueve todo
- Divino (Divine Orb) en exaltados: ~50 ex el 12-dic, 170 ex el 15-dic (14:20 CET), 212 ex en la última lectura.
- En ligas pasadas siguió subiendo hasta el día ~14 (mediana ×1,6 del día 3,5 al 10). Por eso conviene comparar siempre en **divinos**, no en exaltados.

## Ritmo de precios por objeto (en divinos, día 10 frente a día 3,5)
Ligas usadas: Dawn of the Hunt (4-abr-2025), Rise of the Abyssal (29-ago-2025), Fate of the Vaal (12-dic-2025), Runes of Aldur (29-may-2026). Algunos objetos no existían en todas.

| Objeto | Ratio día 10 / día 3,5 |
| --- | --- |
| Clavícula antigua (Ancient Collarbone) | ×2,0 / ×2,0 / ×2,9 |
| Augurio de tallado (Omen of Whittling) | ×1,7 / ×1,2 / ×2,0 / ×2,0 |
| Costilla antigua (Ancient Rib) | ×1,6 / ×1,5 / ×2,1 |
| Mandíbula antigua (Ancient Jawbone) | ×1,4 / ×1,9 / ×2,0 |
| Augurio de anulación siniestra (Omen of Sinistral Annulment) | 0,95–2,2 |
| Augurio de ecos abisales (Omen of Abyssal Echoes) | 1,15 / 0,96 / 0,77 (pico día 5–7, luego baja) |
| Augurio de luz (Omen of Light) | ×2,2–2,7, pero ya estaba en 5,8 div el 15-dic (antes 0,9–2,5): descontado |
| Ídolo de Sirrius (Idol of Sirrius) | ×12 / ×2,9 / ×0,4 (lotería) |
| Orbe de fractura (Fracturing Orb) | ×0,35 la liga pasada |

**Suelen caer hacia el día 10:** Exaltado superior (Greater Exalted) ×0,31, Runa de hierro superior ×0,23, Joyero superior ×0,16, Orbe del tallador de gemas ×0,31, catalizadores, Gema de apoyo sin tallar nivel 5 ×0,38, Costilla conservada ×0,37, Gema de habilidad sin tallar nivel 19 ×0,36.

**Ventanas de venta usadas:** día ~10 (20–21 dic) y día ~14 (24–25 dic). Vender lo que cae antes del viernes 18 dic.

Precios del 15-dic en div: Clavícula 0,89 (+27 % en 24 h), Augurio de tallado 1,8, Costilla 1,2, Mandíbula 2,3 (+44 %), Anulación siniestra 1,75, Ecos abisales 2,7, Augurio de luz 5,8, Doedre's Undoing ~2,3–2,5 (suele caer).

## Gemas de linaje (Lineage Support Gems)
- Rigwald's Ferocity (4649): 17 div el 15-dic, −22 % en 7 días. Día 3,5 de ligas pasadas: Vaal 2,3 div (día 10 4,5; día 21 13); Aldur 43 div (día 10 68; día 21 103). Esta liga abrió en 20 div (día 1), 25,5 (día 2), 18 (día 3,5) y 17 hoy. Solo 53 unidades cambiaron de manos: poca liquidez. Conclusión: sube históricamente, pero parte alta y ahora baja; capital parado hasta ~1 de enero.
- La Runa de Aldur (Aldur's Legacy, categoría `runes`) pasó de ~16–23 div a 27,5 div en 48 h, con saltos de ~4,5 div en una hora (23 a 27,5 entre las 14:00 y las 15:00 UTC). Mucha volatilidad: no perseguirla y no concentrar el patrimonio en ella.

## Reglas de gestión de riesgo recomendadas
- Fijar una salida de pérdida al 25 % desde la compra. Una posición no debería pasar de ~40 % del patrimonio líquido.
- Preferir objetos que se venden rápido (Clavícula, Costilla, Augurio de tallado) a apuestas lentas de gemas.
- Una orden de venta muy lejos del precio actual no se llena: bajarla si el objetivo es salir.

## Objetos nuevos de la 1.0 vistos
- **Hierro soberano (Sovereign Iron), Piel imperecedera (Undying Hide), Oro eterno (Eternal Gold)** ([poe2db](https://poe2db.tw/us/Sovereign_Iron)): moneda apilable (hasta 20) que aplica una marca de forja perfecta (Perfect Forgemark) en lugar de un modificador a tu elección. Arma/carcaj, armadura/cinturón y amuleto/anillo respectivamente. Aparecen como recompensa a elegir una de tres. En el juego pone nivel mínimo de modificador 50. poe2db no da precio de mercado, mecánica de la marca ni origen. **Sin verificar**: mirar el precio en el Mercado de divisas antes de elegir.
- **Diamante (Diamond) sin identificar, nivel de objeto 82**, de Sevira. [poe2db](https://poe2db.tw/us/Diamond) lista 6 únicos: Controlled Metamorphosis, Prism of Belief, The Adorned, Heart of the Well, Flesh Crucible y Pale Sovereign's Demand. No indica qué suelta Sevira. La pista de Pale Sovereign's Demand es solo el nombre del icono (`ConquerorsDemand`). **Sin verificar**.
- Sevira suelta las gemas de linaje Devoción de Sevira (Sevira's Devotion, 2,45 div) y Malicia de Sevira (Sevira's Malice, 0,26 div).

## Reproducir el análisis disponible

[Historial horario](../scripts/market_history.py) reconstruye las lecturas desde Git. [Señales](../scripts/market_signals.py) contrasta los movimientos y [sus pruebas](../scripts/test_market_signals.py) documentan los descartes. Las comparaciones entre ligas de estas notas son históricas. Para repetirlas hace falta volver a obtener las series de esas ligas.
