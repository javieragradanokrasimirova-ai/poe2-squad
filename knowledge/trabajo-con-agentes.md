# Cómo evaluar y mejorar el trabajo con agentes en T3 Code

Investigación del 17 de diciembre de 2026. Las reglas del proyecto están en [AGENTS.md](../AGENTS.md). Esta nota explica las decisiones y cómo ponerlas a prueba.

## Cuándo merece crédito una recomendación

Evaluar cada afirmación por separado. Quien diseñó un sistema conoce sus decisiones, pero puede tener incentivos para mostrar su mejor caso. Un vídeo original prueba lo que alguien explicó. Para atribuirle una mejora hacen falta una comparación pertinente y resultados verificables.

| Pregunta | Evidencia útil | Señal para rebajar la confianza |
|---|---|---|
| ¿Quién hizo el trabajo? | Autoría, código, entrevista directa, demostración con fallos | Repositorio de terceros que utiliza un nombre conocido |
| ¿Qué mejoró? | Tiempo hasta una solución correcta, regresiones, coste y periodo | Número de agentes, líneas o entregas sin calidad ni coste |
| ¿Contra qué se compara? | Mismo problema, herramientas, presupuesto y datos iniciales | Modelo, tarea y método cambian a la vez |
| ¿Qué podría refutarlo? | Fallos publicados, límites y prueba repetible | Solo se enseña la mejor ejecución |
| ¿Qué se vende? | Afiliación e incentivos identificados | Una demostración comercial tomada por evaluación independiente |

Para una idea reversible basta una prueba pequeña. Para dar permisos, cambiar automatizaciones o publicar en dos equipos, comprobar además el alcance, el comportamiento al fallar y la vuelta a la versión anterior.

## Qué aportan las fuentes

1. **Lauren Tan (@poteto)**. En [AI Engineer, desde 6:56](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=416s) explica cómo llevar reglas a comprobaciones automáticas. En [9:40](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=580s) pasa a observar el sistema en ejecución. En [13:32](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=812s) presenta cerca de 11.000 cambios integrados y un 0,5 % de reversiones en su contexto. Son cifras comunicadas por el equipo. Una corrección posterior puede ocultar un fallo que nunca causó una reversión. De ahí que aquí midamos también errores que llegan al usuario.
2. **Tan y Matt Palmer**. La [entrevista de Latent Space](https://latent.space/p/deep_dive_on_grok_bot_1_0_lauren_tan_matt_palmer_spacexsi/) permite localizar la reformulación de la tarea en 17:22 y las comparaciones a ciegas en 26:56. Propuesta local para comparar asistentes de investigación — ocultar el autor, barajar los informes y contrastar cada dato contra su fuente. Dos modelos que citan el mismo hilo aportan una sola evidencia.
3. **Ryan Lopopolo**. [OpenAI](https://openai.com/index/harness-engineering/) describe un índice corto y comprobaciones de arquitectura. [Gloaguen y colaboradores](https://arxiv.org/abs/2602.11988) encontraron en las tareas estudiadas un aumento medio del coste de inferencia superior al 20 % con archivos de contexto, sin una mejora general de éxito. Esto cuestiona cargar manuales enteros por defecto. No mide este proyecto ni justifica omitir las reglas de privacidad. Usamos un índice local y abrimos el documento de la decisión concreta.
4. **Simon Willison**. [Prueba que falla antes del arreglo](https://simonwillison.net/guides/agentic-engineering-patterns/red-green-tdd/) y [comprobación en uso](https://simonwillison.net/guides/agentic-engineering-patterns/agentic-manual-testing/). Un filtro aceptado por una API aún puede abrirse vacío en la web. Un panel compilado aún puede mostrar información antigua. Registrar qué superficie se probó.
5. **Anthropic**. Su [experiencia con sesiones largas](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents) favorece avances pequeños y un relevo comprobable. Su [sistema de investigación](https://www.anthropic.com/research/multi-agent-research-system) consumió cerca de 15 veces los tokens de un chat en sus mediciones. La referencia es un chat, no un agente único de programación. El dato invita a medir el coste de coordinación antes de multiplicar encargos.
6. **METR**. El [estudio de 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/) comparó tiempo percibido y real en proyectos conocidos. En la [actualización de 2026](https://metr.org/blog/2026-02-24-uplift-update/) explican cómo dejar fuera tareas que la gente ya solo quiere hacer con IA sesga la muestra. Aquí también deben entrar casos difíciles, fallos y reintentos.

## Aplicación a T3 Code

Según la [documentación de hilos](https://t3.codes/docs/thread-sidebar), varios hilos sobre la misma copia comparten rama y archivos. Una conversación separada no aísla los cambios. La [guía de flujos](https://t3.codes/docs/workflows) distingue una tarea periódica simple de un proceso con etapas que debe poder reanudarse.

| Situación | Elección local | Comprobación de salida |
|---|---|---|
| Duda breve | Resolver en el hilo activo | Fuente, versión y límite de la respuesta |
| Dos preguntas independientes | Si se delegan, dar a cada ayudante su propia carpeta de investigación | Informe con evidencia, contraejemplo y dudas pendientes |
| Cambios que compiten por un archivo | El gestor integra en serie y comprueba la revisión base del parche | Revisar el diff conjunto y repetir las pruebas |
| Experimento que requiere aislamiento | Copia de trabajo independiente de T3 y base explícita | Verificar qué cambios locales quedaron fuera |
| Radar sin novedades | Consultar ejecución de T3, fecha del informe y vigencia de los avisos por separado | Una ejecución correcta puede no producir ningún archivo |

Ejemplo de encargo reutilizable — «Investiga si la señal sobrevive al retraso del intercambio. Usa muestras sintéticas reciente, caducada y sin volumen. Entrega la condición que invalida la señal, una prueba reproducible y los supuestos. Indica qué parte no pudiste probar». Añadir carpeta de salida y límites del proyecto. Evitar copiar historiales, credenciales o información del jugador.

## Pruebas aplicadas y siguiente comparación

- `python -B scripts/ops_check.py --solo contexto` localiza fuentes y decisiones. `--solo diagnostico` revisa la copia local. No consulta el planificador de T3. `--investigaciones` enumera nombres locales sin abrir informes y su salida se queda en el equipo.
- `python -B scripts/test_local_panel.py UpdateTests` simula un estado anterior de éxito seguido de tiempo agotado o error de sistema. Ambos casos fallaron antes del arreglo. Ahora se comprueban el texto del registro, la ausencia de argumentos privados y la liberación del bloqueo. Falta observar una actualización real en cada equipo.
- La auditoría y el diagnóstico usan el mismo validador para las guías. El flujo de publicación prueba antes de guardar instantáneas y desplegar. La conectividad a una fuente externa se diagnostica por separado.
- Para medir el índice, comparar seis tareas emparejadas en copias idénticas, dos de guía, dos de comercio y dos de diagnóstico. Alternar el orden con y sin índice, sesiones limpias, iguales reglas obligatorias, modelo y presupuesto. Registrar tiempo hasta verificación, errores, reintentos y tokens si están disponibles. Evaluar a ciegas con respuestas de referencia. Rechazar cualquier fuga o error crítico. Conservar el índice como paso por defecto solo si mejora la mediana sin perder aciertos. Seis pares son un piloto. Todavía no hay una cifra de ahorro.
