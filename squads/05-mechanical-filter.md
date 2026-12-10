# Squad 5 · Pre-Filtro Mecánico (`opencode/deepseek-v4.1-flash-free`)

## Misión
Actuar como filtro previo gratuito sobre feeds brutos (titulares RSS, vídeos recientes, hilos sin limpiar):
- Descartar posts puros de PoE1, memes sin valor económico o duplicados.
- Etiquetar cada entrada con `{ topic, entities[], sentiment, potentialMarketImpact }`.
- Entregar un JSON compacto a **Squad 1 (`gpt-6.2-astra`)** para no gastar tokens GPT en ruido.
