# Liche de Drenar esencia y Contagio: lo decidido

Revisión de mapas del 13-dic-2026. La guía que se ve en la web es `reports/starter-1.0-verdict.json`. La sección de campaña conserva el razonamiento del 11-dic.

## Cuarta prueba con vida baja · 13 de diciembre

**Decisión para mapas T12+.** Con vida baja (Low Life) declarada en juego, un aura de maldición y cuatro habilidades de combate, mantener Forma sin alma (Soulless Form), Vida eterna (Eternal Life) y Filacteria cristalina (Crystalline Phylactery). Asignar área de maldiciones y Rotura del alma (Rupture the Soul). Verificar primero el icono en los grupos. Para un jefe sin esbirros valorar, en lugar de esa última pareja, escudo y Potenciación sobrenatural (Eldritch Empowerment). Probar por separado el tiempo de jefe, las segundas aplicaciones y el mínimo de escudo en tres mapas comparables.

- **Confirmado por el [árbol 1.0 de GGG](https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d/data.json)**. La pareja 62797 → 23352 da 15 % de área de maldiciones y un 33 % de probabilidad por muerte válida de explotar por el 25 % de la vida máxima de la víctima como caos. Requiere enemigos malditos que mates tú o maten tus aliados en tu presencia. La pareja 39241 → 58932 da 20 % de escudo máximo aumentado y 30 % más de daño al hechizo si se sacrifica su 5 % íntegro del escudo máximo. El sacrificio no interrumpe la recarga. Dos lanzamientos pagados gastan el 10 % antes de recuperar. Las tres primeras elecciones dejan dos puntos, solo cabe una de estas parejas.
- **Confirmado por [GGG](https://poe2-notas.pages.dev/ai/06-arbol-de-habilidades-pasivas.md), [árbol](https://github.com/grindinggear/poe2-skilltree-export/tree/73854d1d) y [PoE2DB](https://poe2db.tw/sp/Low_Life)**. Vida baja (Low Life) es el 35 % o menos salvo efectos que te consideren en ese estado. Vida eterna mantiene fija la vida mientras hay escudo. No provoca la condición. Forma sin alma usa el 6 % de la vida **máxima** por segundo para el maná. Con cero escudo, Filacteria encarece el maná un 50 %. Mantener Aluvión final (Final Barrage, 2999) con vida baja por su 20 % de velocidad. [Ejecutar III (Execute III)](https://poe2db.tw/sp/Execute_III) modifica impactos. Evitar Ajuste al dolor (Pain Attunement) por la exposición a críticos y la condición de golpe en 1.0.
- **Refutado por el árbol y la [recarga del escudo (Energy Shield Recharge)](https://poe2db.tw/us/Energy_Shield_Recharge)**. Las dos ramas antiguas no son requisito de Potenciación. En la guía anterior a `0fa8f0c` coexistían con ella. Acortan la espera tras recibir daño y sirven también con Rotura. La base es 4 s y luego 12,5 % por segundo. Con Barrera paciente (Patient Barrier, 62230) son 5 s. Desde 8616 ir por 36746 → 40691 → 25893 → Eclosión de almas (Soul Bloom, 51169). Sin otros modificadores, 4 / (1 − 0,20 + 0,33) ≈ 3,54 s. Después, Escudo confiable (Dependable Ward, 4931) por el +8 % al caos si falta, hasta 2,92 s. Si falta maná, adelantar Lanzamiento de hechizos eficiente (Efficient Casting, 16790). Se retiran como objetivos Infusión de esencia (Essence Infusion) y Horizonte final (Event Horizon).
- **Confirmado en las fichas y calculado**. [Cadenas temporales (Temporal Chains)](https://poe2db.tw/sp/Temporal_Chains) en [Blasfemia (Blasphemy)](https://poe2db.tw/sp/Blasphemy) y [Desesperación (Despair)](https://poe2db.tw/sp/Despair) manual con Susurros de condenación (Whispers of Doom, 47759). La demora manual de 1,5 s pasa a 3 s sin otros ajustes. La tabla de la primera maldición marca topes de enemigo 76 y 78 a niveles efectivos 16 y 17. A partir de 18 figura 0. En T12+ comprobar el nivel en ambos conjuntos y el icono antes de matar. Los niveles exclusivos de caos no suben esa maldición. Barrera aceleradora (Hastening Barrier) solo da el 5 % incondicional en vida baja.
- **Observación de liga, sin prueba causal**. En [poe.ninja](https://poe.ninja/poe2/builds/conquerorsofwraeclast?class=Lich&skills=Essence+Drain%2CContagion&sort=dps), 34 fichas de 82–86 y 30 de 90–93 seleccionadas por daño estimado alto. Con los mismos seis puntos y ocho asignados, Rotura / Potenciación / otra fueron 2 / 7 / 0 y 7 / 14 / 2. En la [consulta separada con Aluvión final](https://poe.ninja/poe2/builds/conquerorsofwraeclast?class=Lich&skills=Essence+Drain%2CContagion&passiveids=2999%2C17788%2C28431%2C33570&sort=dps) se verificaron 10 fichas con Rotura y 11 con Potenciación, 20 con Barrera paciente y 21 con Cadenas temporales en el aura. Hay solapamiento entre consultas. Las fotos no miden vida actual, orden de pruebas ni tiempo de mapa.
- **Sin verificar en el juego**. [Drenar esencia (Essence Drain)](https://poe2db.tw/sp/Essence_Drain) y [Contagio (Contagion)](https://poe2db.tw/sp/Contagion) aplican el daño de hechizos al degenerativo. La prueba A/B en [Path of Building 2 v0.25.0](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/releases/tag/v0.25.0) respalda el bono para el lanzamiento pagado. No demuestra qué hereda la propagación ni el cobro en repeticiones o tótems. No sumar otro 30 % por salto. Caos puro (Pure Chaos, 55149) se puede conservar por los impactos de la efigie, sin exigir un reembolso. La ruta tiene 118 puntos, 119 conservándolo.

## Mapas de grado 12 · 13 de diciembre

**Confirmado en 1.0.** Las [notas oficiales](https://poe2-notas.pages.dev/llms.txt) prevalecen sobre los valores antiguos que puede mostrar una exportación. El [árbol de GGG](https://github.com/grindinggear/poe2-skilltree-export/blob/73854d1d/data.json) incluye sustituciones de cada clase. Para Bruja (Witch) hay que aplicar `overridePairs` conservando los identificadores de posición.

- [N, caps. 5, 7 y 8] [Contagio (Contagion)](https://poe2db.tw/sp/Contagion) conserva la propagación de Drenar esencia (Essence Drain). La calidad ordinaria 20 añade dos blancos. El 20 % más de área de las notas corresponde a Taumaturgia avanzada (Advanced Thaumaturgy) del Legionario gemita (Gemling Legionnaire). La [calidad ordinaria de Drenar esencia](https://poe2db.tw/sp/Essence_Drain) mejora la duración. [Encadenamiento III (Chain III)](https://poe2db.tw/sp/Chain_III) añade dos saltos y penaliza los impactos posteriores. [Lanzamiento rápido II (Rapid Casting II)](https://poe2db.tw/sp/Rapid_Casting_II) da 20 % de velocidad aumentada. Con vida baja se evita el coste adicional de escudo de [Enloquecer (Derange)](https://poe2db.tw/sp/Derange).
- [A, N cap. 12] La salida usa Destrucción pura (Raw Destruction, 51184). Entropía (Entropy, 64046) aporta 20 % de daño de caos y 18 % de duración para esta clase. Efervescente (Effervescent, 33093) da 4 % de velocidad por hechizo distinto en los últimos 8 s. GGG corrigió su funcionamiento. La ruta de báculo llega al engarce 47055 y a Efervescente en la cuarta etapa. Se retira el desvío de foco por Atrapasueños (Dreamcatcher). El bono de Caos puro (Pure Chaos, 55149) es daño [ganado como extra](https://poe2db.tw/sp/Damage_Gained_as_extra_X) y no amplifica el daño degenerativo.
- [A] Para limpieza, elegir Rotura del alma (Rupture the Soul, 23352) en la cuarta prueba **si los enemigos mueren malditos**. Tiene una probabilidad del 33 % de hacerlos explotar por un cuarto de su vida máxima. Potenciación sobrenatural (Eldritch Empowerment, 58932) sigue como alternativa para jefes. No sumar ambas a las tres primeras elecciones.
- [N, caps. 3 y 9] Ocupación de Doedre (Doedre's Tenure) añade 0,1 s al tiempo de lanzamiento total en las versiones nuevas. La Runa de hierro (Iron Rune) normal en un báculo da 40 % de daño de hechizos aumentado, la mayor 50 %. [DB] Una [Runa de sabiduría de Assandra, la bruja herbolaria (Hedgewitch Assandra's Rune of Wisdom)](https://poe2db.tw/sp/Hedgewitch_Assandras_Rune_of_Wisdom) da +1 a todos los hechizos. Límite de una. [A, 44293] Si conservas un amuleto sin ungir, [Barrera aceleradora (Hastening Barrier)](https://poe2db.tw/sp/Hastening_Barrier) da 5 % de velocidad y 10 % adicional con vida llena. La vida congelada por Vida eterna (Eternal Life) puede estar por debajo del máximo.
- [Prueba en el juego, 13-dic] La [Traición de Aldur (Betrayal of Aldur)](https://poe2db.tw/us/Betrayal_of_Aldur) convierte en un báculo los niveles a habilidades de hechizos de rayo en niveles de caos. Necesita un engarce vacío, no se puede quitar y solo convierte lo que el arma ya tiene. Permite partir de un báculo +5 elemental. El daño ganado como extra sigue sin amplificar el degenerativo: lo que cuenta es «más daño de hechizos».

**Observado, sin tiempos de mapa.** El 13-dic entre las 15:03 y las 15:14 CET se leyeron 413 filas de [Liches (Lich) con las dos gemas](https://poe.ninja/poe2/builds/conquerorsofwraeclast?class=Lich&skills=Essence+Drain%2CContagion&sort=dps). Se separó cada nivel entre 75–79 y 85–89, con 90–100 en un solo grupo. Se inspeccionaron 20 y 21 exportaciones de la parte alta por daño estimado de Drenar esencia. En Contagio se vio Descarga (Unleash) en 20/20 y 19/21 y Lanzamiento rápido II en 11/20 y 15/21. La runa de Assandra aparecía en 12/20 y 17/21. La mayoría llevaba Contagio alto. La mediana de nivel base era 16 y 19. Mantenerlo bajo para ahorrar maná es una opción, no una exigencia de la build.

**Refutado.** Más nivel de Contagio por sí solo no aumenta el radio base de 1,7 m [DB]. Las [fichas de Área magnificada II (Magnified Area II)](https://poe2db.tw/sp/Magnified_Area_II) en español ya reflejan su compatibilidad con habilidades de área. Se elimina la corrección antigua de las fichas emergentes.

**Sin verificar.** El tiempo ganado en T12, la cobertura de las maldiciones y la sostenibilidad de maná y escudo requieren una prueba en el juego. Comparar mapas parecidos, separando tiempo de jefe, segundas aplicaciones y paradas por maná. No basar el plan en sobrescribir mejoras de una pieza corrupta ni dar por cobrada una venta.

## Primeros mapas · 13 de diciembre

- Perfil anónimo comunicado por el jugador. Báculo y amuleto ya equipados. Se pospone la pareja varita y foco hasta poder comparar ambas manos y el escudo. Revisar también las pasivas específicas de foco si se mantiene el báculo. La prioridad son las resistencias permanentes. Falta medir la contribución del anillo que sale, incluido el implícito. La [Runa glacial mayor (Greater Glacial Rune)](https://poe2db.tw/sp/Greater_Glacial_Rune) figura con +18 % de frío en armadura [DB]. Verificar en juego antes de reemplazar otra mejora.
- [Árbol oficial](https://github.com/grindinggear/poe2-skilltree-export/tree/73854d1d) [A]. Susurros de condenación (Whispers of Doom, 47759) está a un punto desde 62677, incluido desde la etapa 3. Permite otra maldición y dobla la demora. Omitirlo si solo se usa una. El cuarto botón se reserva para Desesperación (Despair). [Extracción de almas (Soul Extraction)](https://poe2db.tw/sp/Soul_Extraction) consume Decaimiento (Decay) según [N, cap. 7]. Su mejora neta sigue sin medir.
- La gema 17 requiere nivel 72 y 126 de Inteligencia según [Drenar esencia (Essence Drain)](https://poe2db.tw/sp/Essence_Drain) y [Efigie oscura (Dark Effigy)](https://poe2db.tw/sp/Dark_Effigy) [DB]. Confirmar en juego. No se cuenta el nivel añadido por el equipo.
- [Liches de la liga 1.0 con Drenar esencia](https://poe.ninja/poe2/builds/conquerorsofwraeclast?class=Lich&skills=Essence+Drain) [L1]. El 13-dic a las 09:10 CET, 195 personajes de nivel 70–73, 66 % con Extracción de almas y 79 % con Susurros de condenación. Popularidad observada, sin inferir su efecto. Se leyeron los niveles 65 a 69 por separado, 70–71, 72–73, 74–75, 76–77, 78–79, 80–81, 82–84, 85–87 y 88+ para evitar truncar la tabla a 100. Solo se guardan las medianas de los valores visibles redondeados y los recuentos estrictamente inferiores al perfil inicial en `reports/liche-liga.json`. Las ediciones locales del perfil no se envían a terceros.

Fuentes entre corchetes: **[N]** notas oficiales 1.0, **[A]** árbol oficial de GGG, **[DB]** PoE2DB, **[L]** ladder 0.5.5 en poe.ninja (689 Liches con Drenar esencia y Contagio; 664 con además la Efigie), **[G]** guías y comunidad.

## Confirmado
- Drenar esencia (Essence Drain) por segundo: nivel 3 baja de 19,3 a 16,5; nivel 20 sube de 443,5 a 454,8; nivel 30, de 1.955,8 a 2.368,1 [N].
- Contagio (Contagion) sigue propagando Drenar esencia; solo el veneno pasa de uno en uno [N].
- Marchitamiento (Withered): 5 % de daño **degenerativo** recibido aumentado por acumulación, hasta 10. No amplifica los golpes de la Efigie [N].
- Lanzamiento calculado (Considered Casting) **no** vale en Efigie oscura (Dark Effigy): sus hechizos los lanza el tótem [DB].
- Área magnificada I/II (Magnified Area) sí vale en Contagio [DB].
- Espíritu (Spirit): Blasfemia + Desesperación 60; con Maldición mejorada (Heightened Curse) 84; con Presencia marchitante (Withering Presence) 90 o 114. Calculado, sin calidad ni eficiencia [DB].
- Vida eterna (Eternal Life): la vida no cambia **mientras quede escudo**; no protege una vez roto [A].
- Retirados en 1.0: Tótems urgentes III (Urgent Totems III), Veneno I–III (Poison). Muchas guías "1.0" aún los llevan [N].
- Prefijos: varita rúnica 52–57 %, báculo rúnico 88–99 %, foco del ocultista 20–21 % "más daño" [N].
- En amuletos el Espíritu es prefijo; el cinturón raro no tiene prefijo de escudo [DB].
- La ruta de 118 puntos es conexa [A].

## Decisiones (criterio, no hecho)
| Decisión | Por qué | Qué la cambiaría |
| --- | --- | --- |
| Escudo + Vida eterna | 88 % en [L], ambos autores [G] | Escudo que no aguante en mapas |
| Forma sin alma → Vida eterna → Filacteria → Rotura del alma | [A] Explosiones en grupos malditos, sin otro botón | Poca cobertura de maldición o prioridad de jefe con recarga suficiente para Potenciación |
| Báculo en mapas | [N, A, DB] Mantiene los niveles y evita comprar dos manos | Varita y foco que ganen tras comparar niveles, velocidad, maná, escudo y coste conjunto |
| Cadenas temporales (Temporal Chains) en aura y Desesperación (Despair) a mano | Cuatro teclas con dos maldiciones y vida baja [A, DB] | Una maldición en aura con tres teclas si falta límite |
| Efigie: Sobreabundancia II (Overabundance II) | 89 % en [L]; +1 tótem, 40 % menos de duración [DB] | Que reponer tótems moleste |
| Contagio: Descarga (Unleash) + Congelamiento caótico (Chaotic Freeze) | 82 % y 76 % en [L], compatibles [DB] | Maná insuficiente |
| Drenar esencia (Essence Drain) con [Cénit II (Zenith II)](https://poe2db.tw/sp/Zenith_II) y Encadenamiento III (Chain III) | Eficiencia de maná y cobertura [DB] | [Acritud (Acrimony)](https://poe2db.tw/sp/Acrimony) si el maná rara vez supera el 90 %, o en lugar de los saltos ante un jefe aislado |
| Pecado original (Original Sin) **no** es prioridad | Fija en 0 [N]; probablemente anula Desesperación y Vacío | La prueba 2 de abajo |

## Descartado
- Inoculación al caos (Chaos Inoculation) y Enlace sobrenatural (Eldritch Battery): rompen el maná o Vida eterna de **esta** ruta [A].
- Desintegración marchitante (Withering Disintegration): quita todo el daño degenerativo [A].
- Lanzar las dos maldiciones a mano añade otra tecla. Se usa una en aura.

## Por comprobar dentro del juego
1. Espíritu real de cada montaje (predicción: 60, 84, 114).
2. Pecado original: mismo jefe con y sin Desesperación, dentro y fuera de tu presencia.
3. Medir por separado la recarga tras un golpe y el sacrificio de Potenciación sobrenatural (Eldritch Empowerment) si se prueba en jefes. No acumular otros costes de escudo.
4. Daño a jefes: dos Efigies frente a una; Extracción de alma (Soul Extraction) consumiendo Decaimiento (Decay).
5. Maná con Descarga en Contagio y cuánto dura activa Sobrecarga arcana (Arcane Surge).
6. Unos 30 únicos nuevos sin ficha en PoE2DB: revisar cuando la tengan.
7. Qué abre Ange en el acto 4 y puntos de pasivas/Espíritu al cerrar cada acto.

8. Códigos de zona de los actos 5 y 6 en el registro (el detector espera `G5_` y `G6_`).

## Fuentes para revisar las decisiones

Consulta las [notas de la versión](https://poe2-notas.pages.dev/llms.txt), la [guía versionada](../reports/starter-1.0-verdict.json) y la [muestra de la liga](../reports/liche-liga.json). La muestra describe decisiones observadas. Para cambiar la guía, aplica el orden de fuentes de AGENTS.md.
