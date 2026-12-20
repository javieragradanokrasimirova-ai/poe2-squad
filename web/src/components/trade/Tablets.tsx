import { useCallback, useEffect, useRef, useState } from "react";
import { analyse, comparison, manualFilters, tradeRoll, type Catalog, type Spec } from "../../tablets";
import { local, LOCAL_URL } from "../../route";
import { convert, tradeUrl } from "../../market";
import type { Dashboard, Listing, Quote, Rates } from "../../types";
import { PageHead, TextLink } from "../monk/Common";
import "./tablets.css";

const video="https://youtu.be/QBpjmvO_3sw?t=";
const shopping=[
  ["T15+ · Rareza","110 % de piedras guía y 20 % de rareza de objetos."],
  ["T15+ · Cantidad","120 % de piedras guía, sin mínimo de rareza de objetos."],
  ["Irradiada · 10 usos","Cantidad de piedras guía y efectividad de monstruos. Compra tres."]
];
const tips=[
  [490,"Todas","Modificador aleatorio extra o exiliado renegado adicional."],
  [514,"Ritual","Repeticiones de favores, augurios y ahorro o ganancia de tributo."],
  [557,"Delirio","Compara sin fabricar. Si ya es rara, busca esquirlas, espejos, jefes o efectividad."],
  [603,"Fisura","Dos raros al estabilizar con efectividad. Sangre de colmena o regalos desde 50 %, o ambos juntos."],
  [660,"Templo","Cristal extra del 5 al 10 %. También único de foco con modificador raro adicional."],
  [704,"Abismo","Profundidades, efectividad por foso o cantidad de raros junto a rareza de monstruos."],
  [752,"Expedición","Remanente de verisium adicional con modificador rúnico o efectividad."]
] as const;
type Job=Spec|{buy:number};
type Row=NonNullable<ReturnType<typeof analyse>>&{id:number};
type Result=Quote|{error:string};
async function request(body:unknown){
  const res=await fetch("/tablillas",{method:"POST",headers:{"X-Panel-Local":"1","Content-Type":"application/json"},body:JSON.stringify(body)});
  if(!res.ok) throw Error("Panel no disponible");
  return res.json();
}
const price=(l:Listing)=>l.price+" "+({divine:"div",chaos:"caos",exalted:"ex"}[l.unit]);
function Prices({result,rates,sale=false}:{result?:Result;rates:Rates;sale?:boolean}){
  if(!result) return null;
  if(!("sample" in result)) return <small>{result.error}</small>;
  const amount=(x:Listing)=>convert(x.price,rates,x.unit,"divine");
  const mixed=new Set(result.sample.map(x=>x.unit)).size>1;
  const ok=!mixed||result.sample.every(x=>amount(x)!=null);
  const items=[...result.sample];
  if(ok)items.sort((a,b)=>(mixed?amount(a)!-amount(b)!:a.price-b.price)||((a.gold??Infinity)-(b.gold??Infinity)));
  const old=Date.now()-Date.parse(result.observedAt)>2400000;
  return <div className="tablet-price">
    <strong>{!items.length?"Sin ofertas":!ok||old?"Revisar ofertas":sale?items.length<3?"Pocas referencias":"Publicar a "+price(items[2]):"Desde "+price(items[0])}</strong>
    <small>{items.slice(0,5).map(price).join(" · ")}</small>
    <small>{result.total} anuncios · {new Date(result.observedAt).toLocaleTimeString("es-ES")}{!sale&&items[0]?.gold!=null?" · "+items[0].gold.toLocaleString("es-ES")+" oro":""}</small>
  </div>;
}

function ManualSearch({row,league,catalog}:{row:Row;league:string;catalog:Catalog}){
  const [mods,setMods]=useState(()=>manualFilters(row));
  const [fixes,setFixes]=useState<Record<number,[string,number]>>({});
  const [relaxed,setRelaxed]=useState(true);
  const selected=new Map<string,number>();
  mods.forEach(([id,n])=>{
    const i=row.options.findIndex(option=>option?.[0]===id);
    selected.set(id,tradeRoll(n,row.lines[i].line,relaxed));
  });
  for(const [id,n] of Object.values(fixes))if(id)selected.set(id,n);
  const link=(filters:Spec["mods"])=>tradeUrl(league,"en",comparison({...row.spec,mods:filters}));
  const main=[...selected].slice(0,1);
  const adjustable=row.options.some((m,i)=>m&&tradeRoll(m[1],row.lines[i].line,true)!==m[1]);
  return <>
    {row.spec.unique&&<small>Comparación por {row.spec.unique==="unknown"?"tipo y rareza única":row.spec.unique} y usos disponibles.</small>}
    {!row.spec.uses&&<small>Usos desconocidos. Comprueba los usos en cada anuncio.</small>}
    {!row.spec.unique&&<div className="tablet-row">
      <b>{selected.size} filtros de modificadores · {row.spec.uses ? "mínimo "+row.spec.uses+" usos" : "sin mínimo de usos"}</b>
      {adjustable&&<label><input type="checkbox" checked={relaxed} onChange={e=>setRelaxed(e.target.checked)}/> Dar margen a porcentajes altos</label>}
    </div>}
    {!row.spec.unique&&row.lines.map((m,i)=>{
      const option=row.options[i];
      if(!option){
        const [id,n]=fixes[i]??["",m.value];
        return <details key={i}><summary>Sin reconocer · {m.line}</summary>
          <small>Ajuste solo para el enlace. Elige la propiedad y su mínimo, usa un número negativo para una reducción o cero para cualquier valor.</small>
          <div className="tablet-repair">
            <select aria-label="Propiedad de trade2" value={id} onChange={e=>setFixes({...fixes,[i]:[e.target.value,n]})}>
              <option value="">Ignorar esta línea</option>
              {Object.entries(catalog.mods).sort((a,b)=>a[1][0].localeCompare(b[1][0],"es")).map(([k,[es,en]])=>
                <option key={k} value={k}>{es} · {en}</option>)}
            </select>
            <input type="number" aria-label="Valor del filtro" value={n} onChange={e=>setFixes({...fixes,[i]:[id,Number(e.target.value)]})}/>
          </div>
        </details>;
      }
      const checked=mods.some(([id])=>id===option[0]);
      return <label key={i} className={"tablet-filter"+(checked?" selected-mod":"")}>
        <input type="checkbox" checked={checked} onChange={()=>setMods(checked
          ?mods.filter(([id])=>id!==option[0]):[...mods,option])}/><span>{m.line}</span>
        <b>{!checked?"Fuera":!selected.get(option[0])?"Presente":
          ((selected.get(option[0])!<0?"≤ ":"≥ ")+selected.get(option[0])+(m.line.includes("%")?"%":""))}</b>
      </label>;
    })}
    <div className="tablet-row">
      <a className="tablet-search" href={link([...selected])} target="_blank" rel="noreferrer">
        {selected.size||row.spec.unique?"Ver similares en trade2":"Buscar por tipo y usos"} ↗
      </a>
      {selected.size>1&&<a href={link(main)} target="_blank" rel="noreferrer">Ampliar · solo primer filtro ↗</a>}
      <button onClick={()=>{setMods(manualFilters(row));setFixes({});setRelaxed(true)}}>Restablecer filtros</button>
    </div>
  </>;
}

export function Tablets({market}:{market:Dashboard["market"]}){
  const [catalog,setCatalog]=useState<Catalog>();
  const [rows,setRows]=useState<Row[]>([]);
  const [msg,message]=useState("");
  const [watch,toggle]=useState(false);
  const [auto,setAuto]=useState(false);
  const [results,setResults]=useState<Record<string,Result>>({});
  const [status,setStatus]=useState("");
  const queue=useRef(new Map<string,Job>()), counter=useRef(0), input=useRef<HTMLTextAreaElement>(null);
  const add=useCallback((job:Job)=>{queue.current.set(JSON.stringify(job),job)},[]);
  const refresh=useCallback(()=>[2,0,1].forEach(buy=>add({buy})),[add]);
  useEffect(()=>{
    const abort=new AbortController();
    fetch("./tablets.json",{signal:abort.signal}).then(r=>r.json()).then(data=>{
      if(!abort.signal.aborted)setCatalog(data);
    }).catch(()=>{if(!abort.signal.aborted)message("No se pudo cargar el catálogo. Recarga la página.")});
    return ()=>abort.abort();
  },[]);
  useEffect(()=>{
    if(!local)return;
    let active=true, busy=false, next=0;
    async function tick(){
      if(busy)return;
      const jobs=queue.current;
      if(!jobs.size){setStatus("");return}
      const seconds=Math.ceil((next-Date.now())/1000);
      setStatus(jobs.size+" en cola · "+(seconds>0?"Próxima comprobación en "+seconds+" s":"Consultando trade2…"));
      if(seconds>0)return;
      const [key,job]=jobs.entries().next().value!;
      busy=true;
      try{
        const r=await request(job);
        if(!active)return;
        if(r.wait){next=Date.now()+1000*r.wait;return}
        setResults(prev=>({...prev,[key]:r}));jobs.delete(key);
      }catch{if(active){jobs.delete(key);message("No se pudo tasar. Comprueba que el panel está actualizado.")}}
      finally{busy=false}
    }
    const timer=setInterval(tick,1000);
    return ()=>{active=false;clearInterval(timer)};
  },[]);
  const read=useCallback((raw:string)=>{
    const row=catalog&&analyse(raw,catalog);
    if(!row){message("Copia una sola tablilla en español o inglés con su tipo y rareza.");return}
    message("");
    const id=++counter.current;
    setRows(prev=>[{...row,id},...prev]);
    if(local&&auto&&row.sale)add(row.spec);
    if(input.current)input.current.value="";
  },[catalog,auto,add]);
  useEffect(()=>{
    if(!local||!watch)return;
    let seq:number|null=null, active=true, timer:ReturnType<typeof setTimeout>;
    async function poll(){
      try{
        const data=await request({seq});
        if(!active)return;
        seq=data.seq;
        if(data.text)read(data.text);
        timer=setTimeout(poll,700);
      }catch{if(active){toggle(false);message("No se pudo leer el portapapeles. Usa el cuadro para pegar.")}}
    }
    poll();
    return ()=>{active=false;clearTimeout(timer)};
  },[watch,read]);
  const league=market.targetLaunchLeague;
  return <div className="market-room tablet-desk">
    <PageHead title="Tablillas" eyebrow="Comercio · Conquistadores de Wraeclast"><a href={video+0} target="_blank" rel="noreferrer">Vídeo de Bawloch ↗</a></PageHead>
    {!local&&<div className="plate tablet-row"><span>Pega aquí para clasificar. Para leer Ctrl+C mientras juegas y tasar automáticamente, usa el panel instalado en este PC.</span>
      <TextLink href={LOCAL_URL+"?vista=comercio#tablillas"}>Abrir panel local</TextLink></div>}
    <details className="plate"><summary>Comprar mapas y tablillas irradiadas · Ver filtros de preparación</summary>
    <div className="tablet-row"><h2>Preparar la tanda</h2>{local&&<button onClick={refresh}>Actualizar ofertas</button>}</div>
    <p>Elige una variante de piedra guía. Ambas piden 29 % de efectividad y 10 % de rareza de monstruos.</p>
    <div className="tablet-grid">{catalog&&[2,0,1].map(i=><article className="plate" key={i}>
      <h3>{shopping[i][0]}</h3><p>{shopping[i][1]}</p>
      <Prices result={results[JSON.stringify({buy:i})]} rates={market.rates}/>
      <a target="_blank" rel="noreferrer" href={tradeUrl(league,"en",catalog.buys[i])}>Ver más baratas en trade2 ↗</a>
    </article>)}</div>
    </details>
    <details className="plate"><summary>Ruta, Atlas y mejores combinaciones</summary>
      <p>Usa tres tablillas irradiadas (Irradiated Tablets) en mapas con tres huecos. Prioriza Montaña (Mountain) en zonas 75+ con la maestría de +60 % de tablillas. Con Jado, potencia las tablillas. Misiones inesperadas (Unexpected Missions) añade un modificador a piedras corruptas y puede cambiar el área de los mapas básicos.</p>
      <p>Busca fortalezas de Fisura o barrancos de Abismo. Completa fisuras y colmenas, abre cofres de focos vaal, cubre las banderas rúnicas en Expedición y mata los grupos de altares en Ritual. <a href={video+819} target="_blank" rel="noreferrer">Ver Atlas ↗</a> · <a href="https://maxroll.gg/poe2/currency/tablet-farming-strategy" target="_blank" rel="noreferrer">Guía ↗</a></p>
      {tips.map(([t,k,v])=><p key={t}><a href={video+t} target="_blank" rel="noreferrer">{k} ↗</a> · {v}</p>)}
    </details>
    <div className="tablet-row"><h2>Clasificar y comparar · {rows.length} en la tanda</h2>{local&&<button disabled={!catalog} aria-pressed={watch} onClick={()=>toggle(!watch)}>{watch?"Detener lectura de Ctrl+C":"Activar lectura de Ctrl+C"}</button>}</div>
    <div className="plate">
      <textarea ref={input} rows={3} disabled={!catalog} aria-label="Texto de la tablilla" placeholder="Pega una tablilla con Ctrl+V. Vuelve a copiarla tras cada cambio." onPaste={e=>{const t=e.clipboardData.getData("text");if(t){e.preventDefault();read(t)}}}/>
      <div className="tablet-row"><button disabled={!catalog} onClick={()=>read(input.current?.value??"")}>Analizar texto</button>
        {local&&<label><input type="checkbox" checked={auto} onChange={e=>setAuto(e.target.checked)}/> Tasación automática opcional</label>}
        <button onClick={()=>{setRows([]);queue.current.clear();message("")}}>Vaciar tanda</button></div>
      <small>Alquimia sustituye los dos modificadores. Para conservarlos, usa Regio y después Exaltado. <a href={video+414} target="_blank" rel="noreferrer">Ver fabricación ↗</a></small>
      <small>Marca los mods que quieras comparar. Desde 20 %, el filtro baja hasta 5 puntos sin salir del rango visible. Los usos y las cantidades se mantienen. Trade2 muestra anuncios, no ventas cerradas.</small>
      {local&&<small>Deja un segundo entre copias. Solo las consultas del panel tienen cola de 65 s. La tasación usa los mods principales originales y el tercer anuncio, con caché de 40 min.</small>}
      <strong role="status">{msg||status||(watch?"Lectura activa · Copia una tablilla en el juego":"Pega con Ctrl+V para ver la recomendación y los filtros")}</strong>
    </div>
    {rows.map(r=><article key={r.id} className="plate">
      <div className="tablet-row"><h3>#{r.id} · {r.label} ({r.spec.kind} Tablet) · {r.spec.uses||"?"} usos</h3><strong className="tablet-action">{r.action}</strong></div>
      {catalog&&<ManualSearch row={r} league={league} catalog={catalog}/>}
      <Prices result={results[JSON.stringify(r.spec)]} rates={market.rates} sale/>
      <div className="tablet-row">
        {local&&r.sale&&<button onClick={()=>add(r.spec)}>Tasar en cola</button>}
        <button onClick={()=>setRows(prev=>prev.filter(x=>x.id!==r.id))}>Quitar</button></div>
    </article>)}
  </div>
}
