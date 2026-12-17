import { useState } from "react";
import { campaignXp, combatArea } from "../../campaignXp";
import { campaignArea } from "../../monk";
import { useNow } from "../../clock";
import type { LocalState } from "../../types";
import "./campaignXp.css";

type Props = { level: number; area?: LocalState["detector"]["area"] };

export function CampaignXp({ level, area }: Props) {
  const now = useNow();
  const zone = combatArea(area?.code) ? campaignArea(area, now) : null;
  // Discard a manual comparison when the next campaign area is detected.
  return level > 65 ? null : <Estimate key={area?.at ?? "manual"} level={level} zone={zone}/>;
}

function Estimate({ level, zone }: { level: number; zone: ReturnType<typeof campaignArea> }) {
  const [manual, setManual] = useState<string | null>(null);
  const input = manual ?? zone?.level ?? "";
  const xp = campaignXp(level, Number(input));
  const range = campaignXp(level, level)!;
  const percent = xp && (xp.ratio < 0.001 ? "< 0,1" :
    (xp.ratio * 100).toLocaleString("es-ES", { maximumFractionDigits: 1 }));
  return <div className="xp-check" data-state={xp?.direction}>
    <div className="xp-line">
      <label>Nivel de zona <input type="number" min={1} max={65} inputMode="numeric"
        placeholder="—" value={input} onChange={e => setManual(e.target.value)}/></label>
      {zone && (manual === null ? <span>Última zona · Acto {zone.act}</span> :
        <button type="button" className="link" onClick={() => setManual(null)}>Volver a la zona {zone.level}</button>)}
      <strong aria-live="polite">{xp ? "≈ " + percent + " % de XP" : "Zonas " + range.low + "–" + range.high}</strong>
    </div>
    {xp && <div className="xp-track" aria-hidden="true"><div style={{width: xp.ratio * 100 + "%"}}/></div>}
    <p>{!xp ? input === "" ? "Introduce el nivel que ves en el mapa para estimar la penalización." :
      "La estimación solo cubre zonas de nivel 1 a 65." :
      xp.direction === "ok" ? "Sin penalización estimada por diferencia de nivel." :
      xp.direction === "high" ? "La zona es demasiado alta. Vuelve a una zona de nivel " + xp.high + " o similar." :
      "La zona se te queda pequeña. Avanza a una de nivel " + xp.low + " o superior."}</p>
    {xp && <p>Rango sin penalización estimada · {xp.low}–{xp.high}</p>}
    <details><summary>Cómo se calcula</summary>
      <p>Usa tu nivel de Monje indicado arriba y la última zona de campaña que detectó el panel en este PC, que puede ser de otro personaje. Puedes cambiar ambos niveles por separado.</p>
      <p>Es la fracción de experiencia de los monstruos que conservarías por diferencia de nivel. No mide XP por hora. La <a href="https://urgametips.com/poe-2-leveling-xp-penalty/" target="_blank" rel="noreferrer">fórmula comunitaria</a> sigue sin confirmación para la versión 1.0.</p>
    </details>
  </div>;
}
