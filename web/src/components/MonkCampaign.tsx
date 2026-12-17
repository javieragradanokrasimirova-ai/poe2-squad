import { ExternalLink, Snowflake } from "lucide-react";
import { tradeUrl, useStored } from "../route";
import "./monk.css";

const guide = "https://mobalytics.gg/poe-2/profile/redviles-imzuh6/builds/1-0-new-fastest-twink-campaign-setup";
const tree = "https://poe.ninja/poe2/pob/2e322";
const gear: [number, string, string, string, string?][] = [
  [1, "Paso de siete leguas", "Seven-League Step", "40 % de velocidad de movimiento. Si se dispara el precio, usa las botas más rápidas que puedas llevar."],
  [1, "El errante", "The Wanderer", "Experiencia extra y sin penalización de movimiento por armadura. Activa los transportadores de paso para ganar defensas."],
  [1, "Corazón negro ×2", "Blackheart", "Compra dos. Daño añadido a los ataques y regeneración desde el primer pueblo."],
  [1, "Trenza de medianoche", "Midnight Braid", "Prioriza recuperación de maná y resistencias. Actualiza el frasco de maná en cada acto."],
  [1, "Sirviente del pintor", "Painter's Servant", "Opcional. Si tardas más en congelar por la conversión, usa guantes con daño de hielo añadido."],
  [5, "Rompemurallas", "Rampart Raptor", "Normal · 9 Fue / 9 Des. Busca cerca del 40 % de velocidad de ataque.", "Tense Crossbow"],
  [5, "Marca gris", "Greymake", "7 Fue / 7 Des. Elige atributos altos. Pierde un punto de cada atributo por nivel."],
  [8, "Sello firme", "Surefooted Sigil", "Vida, destreza y un metro más al rodar. Opcional si ya cubres atributos."],
  [27, "Emoción de acero", "Thrillsteel", "40 Fue sin Marca gris. Aporta ímpetu (Onslaught). Retrasa el cambio si desactiva gemas."],
  [38, "Rompemurallas", "Rampart Raptor", "Forjada · 39 Fue / 39 Des. Comprueba la base antes de pagar.", "Runeforged Tense Crossbow"],
  [55, "Rompemurallas", "Rampart Raptor", "Perfeccionada · 54 Fue / 54 Des. Para acabar la campaña con ballesta.", "Runemastered Tense Crossbow"],
  [55, "Pétalos del anochecer", "Eventide Petals", "Solo para el cambio a palma. Busca crítico alto. La versión normal ya concede Cénit de medianoche (Midnight Zenith)."],
];

const stages = [
  [1, "Del río al primer pueblo", "Usa el arma inicial hasta abrir el alijo. Equipa una ballesta de nivel 1 preparada con daño añadido y talla las dos municiones de grado 1. Pon ambas en la barra y deja accesible el disparo de ballesta."],
  [5, "Dispara en movimiento", "Equipa Rompemurallas y Marca gris. Tras recargar tienes una ventana sin consumo de munición. Barre los grupos hacia la salida y sigue corriendo. Reserva la detonación para enemigos que sobrevivan."],
  [10, "Encadena explosiones", "Activa Heraldo de hielo cuando tengas 30 de espíritu y una gema de espíritu de grado 4 o superior. Requiere 13 Des y 13 Int al inicio. Mata enemigos congelados para hacerlos añicos."],
  [22, "Acelera los jefes", "Añade Señal congelante (Freezing Mark), grado 7, con 24 Des y 24 Int. Úsala antes de congelar. Espera a que termine el beneficio antes de volver a marcar. Revisa los anillos por daño de hielo y rayo añadido a ataques."],
  [27, "Cambia el casco", "Comprueba tus atributos sin Marca gris antes de equipar Emoción de acero. Si falta fuerza, corrige primero los nodos de atributo. Mantén las gemas a un nivel que puedas usar."],
  [38, "Segunda ballesta", "Equipa la versión forjada de Rompemurallas. Comprueba resistencias y renueva los frascos. Al nivel 41 ya puedes probar Palma fragmentadora (Shattering Palm) con bastón, pero aún falta el amuleto."],
  [55, "Último tramo y transición", "Equipa la ballesta perfeccionada si vas a terminar a distancia. Para probar palma reúne antes el amuleto, un bastón con buen daño físico y crítico, y Campana de tempestad (Tempest Bell). Prueba un grupo y un jefe antes de devolver los puntos de proyectiles. Conserva el heraldo."],
] as const;

const gems = [
  ["Saetas de escarcha permanente", "Permafrost Bolts", "Congelar", [
    "Ataques rápidos II (Rapid Attacks II)", "Armamento elemental II (Elemental Armament II)", "Congelamiento (Freeze)", "Rebote II (Ricochet II)", "Mordida de hielo II (Ice Bite II)"]],
  ["Saetas de fragmentación", "Fragmentation Rounds", "Detonar", [
    "Armamento elemental II (Elemental Armament II)", "Concentración elemental (Elemental Focus)", "Área concentrada (Concentrated Area)", "Combate cercano II (Close Combat II)", "Ataques rápidos II (Rapid Attacks II)"]],
  ["Heraldo de hielo", "Herald of Ice", "30 de espíritu", [
    "Área magnificada II (Magnified Area II)", "Armamento elemental II (Elemental Armament II)"]],
] as const;

export function MonkBanner() {
  return <section className="monk-banner">
    <Snowflake size={68} strokeWidth={1.15} aria-hidden="true" />
    <div><small>MONJE · ACTOS 1–6 · PARCHE 1.0</small>
      <h1>Campaña con ballesta de hielo</h1>
      <p>Congela al avanzar, detona en jefes y prepara el salto al Artista marcial (Martial Artist).</p>
    </div>
  </section>;
}

export function MonkCampaign({ league }: { league: string }) {
  const [level, setLevel] = useStored("monk-level", 1);
  const [owned, setOwned] = useStored<string[]>("monk-gear", []);
  const index = stages.filter(([min]) => min <= level).length - 1;
  const [, title, description] = stages[index];
  const next = stages[index + 1];
  return <div className="monk columns">
    <div className="side">
      <section className="plate">
        <div className="monk-heading"><h2>Tu siguiente paso</h2><strong>Nivel {level}</strong></div>
        <input aria-label="Nivel del monje" type="range" min="1" max="70" value={level}
          onChange={event => setLevel(Number(event.target.value))} />
        <div className="monk-stages">{stages.map(([min], i) =>
          <button key={min} aria-pressed={i === index} onClick={() => setLevel(min)}>Nv. {min}</button>)}</div>
        <h3>{title}</h3><p>{description}</p>
        {next && <p className="monk-next">Después · Nv. {next[0]} · {next[1]}</p>}
        <div className="monk-links"><a className="btn" href={tree} target="_blank" rel="noreferrer">Árbol del monje · PoB <ExternalLink size={14}/></a>
          <a href="https://youtu.be/5dKsjYox07U" target="_blank" rel="noreferrer">Ver la ruta en vídeo</a></div>
      </section>
      <section className="plate">
        <h2>Cómo avanzar</h2>
        <h3>Grupos · Escarcha permanente</h3>
        <p>Dispara hacia delante mientras avanzas. Busca grupos densos, transportadores y recompensas permanentes. Deja los enemigos sueltos atrás.</p>
        <h3>Jefes · Señal → Escarcha → Fragmentación</h3>
        <p>Desde el 22, marca primero. Dispara escarcha hasta ver la congelación y cambia a fragmentación a corta distancia si es seguro. Puedes consumir el congelamiento hasta tres veces en únicos y dos en raros. Vuelve a escarcha cuando se descongelen.</p>
        <h3>Pasivas y pruebas</h3>
        <p>Usa el árbol de monje enlazado, aunque la guía general muestre un mercenario. Asegura los atributos de la próxima ballesta y después prioriza velocidad de ataque, daño elemental de ataques y proyectiles. Reserva oro para sustituir los nodos exclusivos de ballesta al cambiar a bastón.</p>
        <p>Elige Artista marcial si vas a terminar con palma. Guarda la ruta de crítico para el cambio de arma. Si el daño cae, revisa el nivel de ambas municiones y el daño añadido de los anillos antes de desviarte a ganar niveles.</p>
      </section>
      <section className="plate">
        <h2>Gemas por orden de prioridad</h2>
        <p>Deja en el alijo dos gemas de habilidad de nivel 1, una de nivel 7 para la señal, una de espíritu de nivel 4 y 12 gemas de asistencia sin tallar de nivel 5 para cubrir la lista completa. Puedes empezar con dos asistencias por ataque. Usa las versiones I si te faltan grados.</p>
        <p>Usa un orbe de joyero superior (Greater Jeweller’s Orb) en cada munición para tener cuatro huecos de asistencia. La quinta es opcional. Si el maná se agota, retira primero la última asistencia de coste alto.</p>
        {gems.map(([es, en, role, links]) => <div key={en} className="monk-gem">
          <small>{role}</small><h3>{es} <span>({en})</span></h3>
          <ol>{links.map(link => <li key={link}>{link}</li>)}</ol>
        </div>)}
        <p>Deja Concentración elemental fuera de la munición de escarcha para que pueda congelar. Si peleas a distancia, cambia Combate cercano por Ataques rápidos.</p>
      </section>
    </div>
    <aside className="side">
      <section className="plate">
        <div className="monk-heading"><h2>Alijo de campaña</h2><strong>{owned.length} / {gear.length}</strong></div>
        <progress aria-label="Compras preparadas" max={gear.length} value={owned.length}/>
        <p>Compra con el personaje principal. Separa el equipo por nivel y deja también una ballesta de nivel 1 en el alijo. Prioriza botas, peto y armas. Comprueba el nivel requerido después de añadir runas. Las marcas se guardan en este navegador.</p>
        {gear.map(([min, es, en, note, type]) => {
          const key = type ?? en;
          const done = owned.includes(key);
          const url = tradeUrl(league, "en", {status:{option:"securable"}, name:en, type, stats:[]}, min);
          return <div className="monk-item" key={key}>
            <label><input type="checkbox" checked={done} onChange={() => setOwned(done ? owned.filter(k => k !== key) : [...owned, key])}/>
              <span><small>Nv. {min}</small> {es}<br/><span>{en}{type && " · " + type}</span></span>
            </label>
            <a href={url} target="_blank" rel="noreferrer" aria-label={`Buscar ${es} nivel ${min} en comercio`}>Trade <ExternalLink size={13}/></a>
            <p>{note}</p>
          </div>;
        })}
      </section>
      <section className="plate"><h2>Referencias</h2>
        <p>Ruta adaptada de <a href={guide} target="_blank" rel="noreferrer">Redviles · campaña 1.0</a>. Los tiempos del vídeo dependen del equipo y de conocer las zonas.</p>
        <div className="monk-links"><a href="https://poe2db.tw/sp/Rampart_Raptor">Rompemurallas</a>
          <a href="https://poe2db.tw/us/The_Wanderer">El errante</a>
          <a href="https://poe2-notas.pages.dev/ai/04-cambios-al-jugador.md">Congelamiento en 1.0</a></div>
      </section>
    </aside>
  </div>;
}
