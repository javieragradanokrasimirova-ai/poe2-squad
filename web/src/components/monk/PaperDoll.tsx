import { Check, Minus } from "lucide-react";
import { Picture } from "./Common";
import { Hover } from "../shared/ItemTooltip";
import type { Outfit } from "./loadout";
import { sectionLink } from "./journey";
import "./armory.css";

/** Each slot shows a goal. A check is always the player's own mark. */
export function PaperDoll({ rows, palm, selected, pick }: {
  rows: Outfit; palm: boolean; selected?: string; pick?: (key: string) => void;
}) {
  return <div className={"paper-doll" + (pick ? " wide" : " small-doll")} role="group" aria-label="Huecos del equipo objetivo">
    <div className="doll-portrait" aria-hidden="true"/>
    {rows.map(slot => {
      const current = selected === slot.key;
      const label = slot.label + " · " + slot.name + (slot.english ? " (" + slot.english + ")" : "");
      const content = <>
        <span className="doll-frame">{slot.icon ? <Picture name={slot.icon} size={pick ? 62 : 46} slot/> : <Minus size={19}/>}
          {slot.marked && <i><Check size={13} aria-label="Marcado"/></i>}</span>
        {pick && <b>{slot.label}</b>}
      </>;
      return <Hover key={slot.key} className="doll-slot" en={slot.english ?? ""} childFocusable>
        {pick ? <button type="button" aria-pressed={current} aria-label={label} onClick={() => pick(slot.key)}>{content}</button>
          : <a href={sectionLink(palm, "equipo", slot.key.replaceAll(" ", "-").toLowerCase())} aria-label={label} title={slot.english ? undefined : label}>{content}</a>}
      </Hover>;
    })}
  </div>;
}
