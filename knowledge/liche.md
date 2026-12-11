# Liche de Drenar esencia y Contagio: lo decidido

Fecha: 11-dic-2026, antes de abrir la liga. Nadie ha jugado la 1.0: no hay ninguna medición de rendimiento. La guía que se ve en la web es `reports/starter-1.0-verdict.json`; aquí queda **por qué**.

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
6. Que los enlaces `trade2` abran con los filtros puestos (la web del mercado pide sesión). Detalles en `knowledge/trade2.md`.
7. Unos 30 únicos nuevos sin ficha en PoE2DB: revisar cuando la tengan.
8. Qué abre Ange en el acto 4 y puntos de pasivas/Espíritu al cerrar cada acto.

9. Códigos de zona de los actos 5 y 6 en el registro (el detector espera `G5_` y `G6_`).

## Informes completos
`work/research/01-mecanicas.md`, `02-builds.md`, `03-comunidad.md` (solo en el PC, sin versionar).
