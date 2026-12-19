import { useState } from "react";
import { defenses, type Sheet } from "./monkProfile";
import "./personal.css";

const format=new Intl.NumberFormat("es-ES",{maximumFractionDigits:2});
export function Upgrade({sheet}:{sheet?:Sheet|null}) {
  const [values,set]=useState<Record<string,string>>({});
  function field(key:string,label:string,min=0,placeholder=""){
    return <label key={key}>{label}
      <input type="number" step="any" min={min} placeholder={placeholder}
        value={values[key]??""} onChange={e=>set({...values,[key]:e.target.value})}/>
    </label>;
  }
  const before=Number(values.before),after=Number(values.after),cost=Number(values.cost);
  const ready=[before,after,cost].every(v=>Number.isFinite(v)&&v>0);
  const difference=after-before;
  return <details className="squad-personal sq-portfolio">
    <summary>¿Compensa la mejora?</summary>
    <p>En PoB2 cambia solo la pieza. Usa el mismo ataque, enemigo y configuración en ambas mediciones.</p>
    <div className="sq-fields">
      {field("before","DPS actual")}{field("after","DPS con la mejora")}{field("cost","Coste en divinos")}
    </div>
    <p aria-live="polite">{ready?
      <strong>{difference>0?"+":""}{format.format(difference*100/before)} % · {format.format(difference/cost)} DPS por divino</strong>
      :"Introduce los dos valores de daño y el coste para comparar."}</p>
    <div className="sq-fields">{defenses.map(([k,label])=>{
      const actual=sheet?.stats[k];
      const next=Number(values[k]);
      return <div key={k}>{field(k,label+" tras el cambio (%)",-1000,actual==null?"":"Actual "+actual+" %")}
        {values[k]&&Number.isFinite(next)&&<small>{actual!=null&&"Cambio "+format.format(next-actual)+" puntos · "}
          {next<75?"Faltan "+format.format(75-next)+" para 75 %":"75 % cubierto"}</small>}</div>;
    })}</div>
    <button type="button" onClick={()=>set({})}>Limpiar comparación</button>
  </details>;
}