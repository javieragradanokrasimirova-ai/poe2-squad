import { ArrowRight, Gem, Shield } from "lucide-react";
import type { Character, GearItem, Guide, Plan } from "../../types";
import { elements, elementName } from "../../market";
import { Hover, useTooltipCards } from "../shared/ItemTooltip";
import { ago, GameIcon } from "../shared/ui";

// Additional Spanish names for common bases, supports and flasks from PoE2DB /sp/.
// Unrecognised items keep the English export label under the Spanish slot.
const names: Record<string, string> = {
  "Consecrate": "Consagrar", "Concentrated Area": "Área concentrada", "Chain III": "Encadenamiento III",
  "Deliberation": "Deliberación", "Slow Potency": "Potencia lenta", "Clarity I": "Claridad I",
  "Prolonged Duration II": "Duración prolongada II", "Sapphire Ring": "Anillo de zafiro",
  "Topaz Ring": "Anillo de topacio", "Ruby Ring": "Anillo de rubí", "Gold Amulet": "Amuleto de oro",
  "Skycrown Tiara": "Tiara de los cielos", "Flax Sandals": "Sandalias de lino", "Vile Robe": "Túnica vil",
  "Sanctified Staff": "Báculo santificado", "Stitched Gloves": "Guantes cosidos", "Linen Belt": "Cinturón de lino",
  "Doedre's Tenure": "Ocupación de Doedre", "Breath of the Mountains": "Aire de las montañas",
  "Sapphire Charm": "Vial de zafiro", "Ruby Charm": "Vial de rubí", "Topaz Charm": "Vial de topacio",
  "Thawing Charm": "Vial de deshielo", "Amethyst Charm": "Vial de amatista", "Iron Rune": "Runa de hierro",
  "Greater Iron Rune": "Runa de hierro mayor", "Farrul's Rune of the Chase": "Runa de la persecución de Farrul",
  "Fenumus' Rune of Draining": "Runa de agotamiento de Fenumus",
  "Life Flask": "Frasco de vida", "Mana Flask": "Frasco de maná",
};
const slots: Record<string, [string,string]> = {
  main:["Arma","staff"], off:["Mano secundaria","focus"], helmet:["Casco","helmet"], chest:["Pechera","body"],
  boots:["Botas","boots"], gloves:["Guantes","gloves"], belt:["Cinturón","belt"], amulet:["Amuleto","amulet"],
  ring:["Anillo","ring"], charm:["Vial",""], flask:["Frasco",""], jewel:["Joya","sapphire"],
};

export function ItemName({ en }: { en: string }) {
  const cards = useTooltipCards();
  const base = Object.keys(names).find(name => en.includes(name));
  const es = names[en] ?? cards[en.toLowerCase()]?.nameEs ?? (base && names[base]);
  return <Hover en={en}>{es && es !== en ? <>{es} <span className="en">({en})</span></> : en}</Hover>;
}

function Piece({ item, buy }: { item: GearItem; buy: boolean }) {
  const slot = item.slot.replace(/-?\d+$/, "");
  const [label, icon] = slots[slot] ?? [item.slot, ""];
  const index = ["ring", "charm", "flask"].includes(slot) ? " " + item.slot.slice(-1) : "";
  return <article className="piece">
    <div className="piece-title">
      {icon && <GameIcon slug={item.base.includes("Wand") ? "wand" : icon} size={34}/>}
      <div>
        <p className="kicker">{label}{index}</p>
        <strong className={item.unique ? "unique-name" : ""}><ItemName en={item.unique ?? item.base}/></strong>
      </div>
    </div>
    <div className="piece-stats">
      {item.es > 0 && <span className="es">{item.es} escudo</span>}
      {item.speed > 0 && <span>+{item.speed} % movimiento</span>}
      {item.spells > 0 && <span>+{item.spells} niveles de hechizo para caos</span>}
      {elements.filter(k => item.resists[k]).map(k => <span className={k} key={k}>{item.resists[k] > 0 ? "+" : ""}{item.resists[k]} % {elementName[k].toLowerCase()}</span>)}
    </div>
    {item.uncertain && <p className="warn small">Hay resistencias condicionales o sin identificar. Esta pieza queda fuera de las búsquedas automáticas.</p>}
    <details>
      <summary>Ver modificadores</summary>
      {item.unique && <p><ItemName en={item.base}/></p>}
      {item.runes.map((r,i) => <p key={i}><ItemName en={r}/></p>)}
      <ul>{item.mods.map((mod,i) => <li key={i}>{mod}</li>)}</ul>
    </details>
    {buy && <a className="link" href={"?vista=comercio#" + item.slot}>Comparar en trade2 <ArrowRight size={14}/></a>}
  </article>;
}

export function Equipped({ profile, plan }: { profile: Character; plan: Plan | null }) {
  return <section className="plate loadout">
    <div className="plate-head"><h2><Shield/>Equipo de la foto</h2><span className="small muted">{profile.items.length} piezas · {profile.snapshotAt ? ago(profile.snapshotAt) : "fecha sin confirmar"}</span></div>
    <div className="pieces">
      {profile.items.map(item => <Piece key={item.slot} item={item} buy={!!plan?.buys.some(b => b.slot === item.slot)}/>)}
    </div>
    <p className="subtext">Los totales por pieza suman implícitos y runas visibles. Los efectos condicionales pueden variar. Los modificadores se conservan en el idioma de la exportación.</p>
  </section>;
}

export function EquippedGems({ profile, guide }: { profile: Character; guide: Guide }) {
  const known = guide.gems.stages.flatMap(stage => stage.setups);
  const supports = new Map(known.flatMap(group => group.supports.map(g => [g.en, g.es] as const)));
  return <section className="plate loadout">
    <div className="plate-head"><h2><Gem/>Gemas de la foto</h2><span className="small muted">Nivel base · sin equipo</span></div>
    <div className="pieces gems-real">
      {profile.skills.map((skill,i) => {
        const ref = known.find(k => k.skillEn.split(" + ")[0] === skill.name);
        return <article className="piece" key={i}>
          <div className="piece-title">
            {ref?.icon && <GameIcon slug={ref.icon} size={38}/>}
            <div><p className="kicker">{skill.granted ? "Del equipo" : "Nivel " + skill.level + " · Calidad " + skill.quality + " %"}</p>
              <strong><ItemName en={skill.name}/></strong>
            </div>
          </div>
          {skill.supports.length > 0 && <ul className="socket-list">{skill.supports.map((gem,j) =>
            <li key={j}>{supports.has(gem.name) ? <Hover en={gem.name}>{supports.get(gem.name)} <span className="en">({gem.name})</span></Hover> :
              <ItemName en={gem.name}/>}</li>)}</ul>}
        </article>;
      })}
    </div>
    <p className="subtext">La foto muestra las gemas activas en la exportación y sus enlaces. Los niveles añadidos por el equipo y las asistencias no cuentan para decidir qué gema subir.</p>
  </section>;
}
