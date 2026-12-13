# Liche de Drenar esencia y Contagio: lo decidido

Revisión de mapas del 13-dic-2026. La guía que se ve en la web es `reports/starter-1.0-verdict.json`. La sección de campaña conserva el razonamiento del 11-dic.

## Primeros mapas · 13 de diciembre

- Perfil anónimo comunicado por el jugador. Báculo y amuleto ya equipados. Se pospone la pareja varita y foco hasta poder comparar ambas manos y el escudo. Revisar también las pasivas específicas de foco si se mantiene el báculo. La prioridad son las resistencias permanentes. Falta medir la contribución del anillo que sale, incluido el implícito. La [Runa glacial mayor (Greater Glacial Rune)](https://poe2db.tw/sp/Greater_Glacial_Rune) figura con +18 % de frío en armadura [DB]. Verificar en juego antes de reemplazar otra mejora.
- [Árbol oficial](https://github.com/grindinggear/poe2-skilltree-export/tree/73854d1d) [A]. Susurros de condenación (Whispers of Doom, 47759) está a un punto desde 62677, incluido desde la etapa 3. Permite otra maldición y dobla la demora. Mantener la ruta base de una maldición. Solo considerar ese punto si se usan dos. Probar [Extracción de almas (Soul Extraction)](https://poe2db.tw/sp/Soul_Extraction) como cuarto botón en una ventana segura, consume Decaimiento (Decay) según [N, cap. 7]. La mejora de daño neta sigue sin medir.
- La gema 17 requiere nivel 72 y 126 de Inteligencia según [Drenar esencia (Essence Drain)](https://poe2db.tw/sp/Essence_Drain) y [Efigie oscura (Dark Effigy)](https://poe2db.tw/sp/Dark_Effigy) [DB]. Confirmar en juego. No se cuenta el nivel añadido por el equipo.
- [Liches de la liga 1.0 con Drenar esencia](https://poe.ninja/poe2/builds/conquerorsofwraeclast?class=Lich&skills=Essence+Drain) [L1]. El 13-dic a las 09:10 CET, 195 personajes de nivel 70–73, 66 % con Extracción de almas y 79 % con Susurros de condenación. Popularidad observada, sin inferir su efecto. Se leyeron los niveles 65 a 69 por separado, 70–71, 72–73, 74–75, 76–77, 78–79, 80–81, 82–84, 85–87 y 88+ para evitar truncar la tabla a 100. Solo se guardan las medianas de los valores visibles redondeados y los recuentos estrictamente inferiores al perfil inicial en `reports/liche-liga.json`. Las ediciones locales del perfil no se envían a terceros.

Fuentes entre corchetes: **[N]** notas oficiales 1.0, **[A]** árbol oficial de GGG, **[DB]** PoE2DB, **[L]** ladder 0.5.5 en poe.ninja (689 Liches con Drenar esencia y Contagio; 664 con además la Efigie), **[G]** guías y comunidad.

## Confirmado
- Drenar esencia (Essence Drain) por segundo: nivel 3 baja de 19,3 a 16,5; nivel 20 sube de 443,5 a 454,8; nivel 30, de 1.955,8 a 2.368,1 [N].
- Contagio (Contagion) sigue propagando Drenar esencia; solo el veneno pasa de uno en uno [N].
- Marchitamiento (Withered): 5 % de daño **degenerativo** recibido aumentado por acumulación, hasta 10. No amplifica los golpes de la Efigie [N].
- Lanzamiento calculado (Considered Casting) **no** vale en Efigie oscura (Dark Effigy): sus hechizos los lanza el tótem [DB].
- Área magnificada I/II (Magnified Area) sí vale en Contagio. La ficha española de PoE2DB ("embates") está mal [DB].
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
| Ascendencia: Forma sin alma → Vida eterna → Filacteria → Potenciación | [L] 93/88/72/36 %; Potenciación cuesta 5 % de escudo por lanzamiento [A]. DEADRABB1T la toma tercera [G] | Recarga que sostenga el coste antes de la 3.ª prueba |
| Varita + foco | 86–88 % en [L]; el foco da escudo | Un báculo claramente mejor al mismo precio |
| Un aura (Desesperación) y 3 botones de combate | Límite de botones del jugador. Los autores usan Cadenas temporales en aura y Desesperación a mano [G] | Querer más defensa a cambio de un botón |
| Efigie: Sobreabundancia II (Overabundance II) | 89 % en [L]; +1 tótem, 40 % menos de duración [DB] | Que reponer tótems moleste |
| Contagio: Descarga (Unleash) + Congelamiento caótico (Chaotic Freeze) | 82 % y 76 % en [L], compatibles [DB] | Maná insuficiente |
| Drenar esencia: Acritud y Enloquecer | Mejorados en 1.0 [N], por eso el ladder antiguo no los refleja | Maná o escudo insuficientes |
| Pecado original (Original Sin) **no** es prioridad | Fija en 0 [N]; probablemente anula Desesperación y Vacío | La prueba 2 de abajo |

## Descartado
- Inoculación al caos (Chaos Inoculation) y Enlace sobrenatural (Eldritch Battery): rompen el maná o Vida eterna de **esta** ruta [A].
- Desintegración marchitante (Withering Disintegration): quita todo el daño degenerativo [A].
- Vida baja y doble maldición manual: más inversión o más botones [G].
- Susurros de condenación (Whispers of Doom): 89 % en [L], pero solo sirve con dos maldiciones.

## Por comprobar dentro del juego
1. Espíritu real de cada montaje (predicción: 60, 84, 114).
2. Pecado original: mismo jefe con y sin Desesperación, dentro y fuera de tu presencia.
3. Escudo: coste combinado de Potenciación, Enloquecer y Horizonte final (Event Horizon); si un golpe que rompe el escudo toca la vida.
4. Daño a jefes: dos Efigies frente a una; Extracción de alma (Soul Extraction) consumiendo Decaimiento (Decay).
5. Maná con Descarga en Contagio y cuánto dura activa Sobrecarga arcana (Arcane Surge).
6. Unos 30 únicos nuevos sin ficha en PoE2DB: revisar cuando la tengan.
7. Qué abre Ange en el acto 4 y puntos de pasivas/Espíritu al cerrar cada acto.

8. Códigos de zona de los actos 5 y 6 en el registro (el detector espera `G5_` y `G6_`).

## Informes completos
`work/research/01-mecanicas.md`, `02-builds.md`, `03-comunidad.md` (solo en el PC, sin versionar).
