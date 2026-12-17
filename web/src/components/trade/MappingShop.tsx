import { useState } from "react";
import { ArrowRight, ExternalLink, ListOrdered, Scale, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { bestObserved, elementName, elements, findItem, isCurrent, priceCaps, recentSearches, stale } from "../../market";
import { materials, splitOffers, type GearLine, type MaterialStep, type Split } from "../../mapping";
import { tradeUrl, type TradeLang } from "../../route";
import type { MapBuy, TradeQuery } from "../../types";
import { BuyLinks, Coin, CopyName, MarketIcon } from "../shared/MarketUI";
import type { PlayerPage } from "../lich/Today";
import { Bilingual, fmt, fmtDate, GameIcon } from "../shared/ui";
import "./mapping.css";

function Material({ data, step }: Pick<PlayerPage, "data"> & { step: MaterialStep }) {
  const items = step.items.map(([id, n]) => ({ id, n, item: findItem(data, id) }));
  const ready = !stale(data.market.generatedAt) && items.every(({ item }) => item?.valueDivine && item.valueDivine > 0);
  const cost = items.reduce((sum, { n, item }) => sum + n * (item?.valueDivine ?? 0), 0);
  return <li className="mapping-step">
    <div className="mapping-heading">
      <h3><Bilingual text={step.title}/></h3>
      <span className="mapping-limit">Máx. <Coin unit="divine" value={step.cap} size={19}/></span>
    </div>
    <p>{step.optional && <strong className="optional">Opcional · </strong>}<Bilingual text={step.why}/></p>
    {items.map(({ n, item, id }) => item ? <div className="mapping-material" key={id}>
      <MarketIcon item={item} size={30}/>
      <div><a href={"#precio-" + item.id}>{n} × {item.nameEs}</a><span className="en"> ({item.name})</span></div>
      <CopyName name={item.name}/>
      {ready && <Coin unit="exalted" value={n * item.valueExalted} size={17}/>}
    </div> : <p className="muted small" key={id}>{n} × {id.replaceAll("-", " ")} · sin lectura de liga</p>)}
    {!ready ? <small className="muted">Comprueba precio y Oro en el juego.</small> : cost > step.cap ?
      <small className="warn">Supera el tope. Espera o usa lo que ya tengas.</small> : null}
  </li>;
}

type EquipmentProps = PlayerPage & GearLine & { adjusted?: { query: TradeQuery; asks: string[] } };

function Equipment({ template, option, adjusted, state, data }: EquipmentProps) {
  const [rank, setRank] = useState(true);
  const [cheap, setCheap] = useState(false);
  const filter = (cheap && template.alternative) || template;
  const variant = adjusted ? undefined : cheap ? option?.wide : option?.goal;
  const base = adjusted?.query ?? variant?.query ?? filter.query;
  const buy: MapBuy = { ...filter, query: base, wide: base, wideAsks: filter.asks };
  const ranking = rank ? filter.ranking : undefined;
  const caps = priceCaps(filter.maxDiv, data.market);
  const league = data.market.targetLaunchLeague;
  const samples = state.lost || state.snapshot?.stale ? [] : recentSearches(variant);
  const best = isCurrent(data.market) && !stale(data.market.generatedAt) ? bestObserved(samples, data.market.rates) : undefined;
  const slot = option?.slot ?? template.slot;
  return <li className="mapping-step gear-step" id={"t12-" + template.slot}>
    <div className="mapping-heading">
      <h3><GameIcon slug={filter.icon} size={32}/><Bilingual text={option?.title ?? filter.title}/></h3>
      <span className="mapping-limit">Máx. <Coin unit="divine" value={filter.maxDiv} size={19}/> + {fmt(filter.fee,0)} Oro</span>
    </div>
    <p><Bilingual text={filter.why}/></p>
    {template.alternative && <div className="segmented" role="group" aria-label="Velocidad mínima">
      <button type="button" aria-pressed={!cheap} onClick={() => setCheap(false)}>4 % de velocidad</button>
      <button type="button" aria-pressed={cheap} onClick={() => setCheap(true)}>3 % con escudo</button>
    </div>}
    <ul className="mapping-asks">{(adjusted?.asks ?? variant?.asks ?? filter.asks).map(ask => <li key={ask}>{ask}</li>)}</ul>
    <div className="mapping-actions">
      <div className="segmented" role="group" aria-label={"Orden de resultados de " + filter.title}>
        <button type="button" aria-pressed={rank} onClick={() => setRank(true)}>Mejor calidad</button>
        <button type="button" aria-pressed={!rank} onClick={() => setRank(false)}>Menor precio</button>
      </div>
      <a className="link" href={tradeUrl(league, state.lang, base, state.level, ranking)} target="_blank" rel="noreferrer">
        Todas sin tope de precio <ExternalLink size={13}/>
      </a>
    </div>
    <BuyLinks {...{ buy, state, caps, league, ranking, samples }} rates={data.market.rates} options={{ wide: false }}/>
    {adjusted ? <small className="warn">Mínimos redistribuidos. Consulta los nuevos precios en trade2.</small> : option && <div className="mapping-offer">
      {best && <span className={best.amount > filter.maxDiv ? "warn" : ""}>
        {best.amount > filter.maxDiv ? "Sobre el tope" : "Menor precio visto"} · <Coin unit={best.unit} value={best.price} size={16}/>
        {best.gold != null && " + " + fmt(best.gold,0) + " Oro"}
      </span>}
      <small className="muted">{samples.length} de {variant?.byCurrency ? 4 : 1} búsquedas recientes · últimos 40 min</small>
    </div>}
    <div className="mapping-more">
      <details><summary>Cómo se ordena</summary>
        <p>{filter.score} La suma ordena las ofertas que cumplen los mínimos. Si falla, pulsa «Menor precio» y abre de nuevo la moneda.</p>
      </details>
      <a className="link" href={"#" + slot}>Ajustar filtros <ArrowRight size={13}/></a>
    </div>
  </li>;
}

export default function MappingShop(props: PlayerPage) {
  const { data, state } = props;
  const plan = state.snapshot?.plan, profile = state.snapshot?.profile;
  const steps = materials(data.route!, state.level, profile, plan);
  const gear = data.route!.mapping.flatMap(template => {
    const option = plan?.buys.find(b => b.mapping && (template.slot === "ring" ? b.slot.startsWith("ring") : b.slot === template.slot));
    return !plan || option ? [{ template, option }] : [];
  });
  const gold = gear.reduce((sum, g) => sum + g.template.fee, 0);
  const equipment = gear.reduce((sum, g) => sum + g.template.maxDiv, 0);
  const supplies = steps.reduce((sum, s) => sum + s.cap, 0);
  const after = plan?.mapping?.after;
  const ready = isCurrent(data.market) && !stale(data.market.generatedAt);
  const staleProfile = state.lost || state.snapshot?.stale || (profile && state.level > profile.level);
  const jewel = gear.filter(g => g.template.slot === "jewel");
  const pair = gear.filter(g => g.template.slot !== "jewel");
  const [split, setSplit] = useState<Split>({ slot: "belt", fire: "", cold: "" });
  const adjusted = splitOffers(pair, split);
  const canSplit = splitOffers(pair, { ...split, fire: "", cold: "" });
  const speed = steps.filter(s => !s.optional || s.items[0][0] === "greater-jewellers-orb");
  const extras = steps.filter(s => !speed.includes(s));
  const material = (step: MaterialStep) => <Material key={step.items[0][0]} {...{ data, step }}/>;
  const equipmentRow = ({ template, option }: typeof gear[number]) =>
    <Equipment {...props} key={template.slot} {...{ template, option }} adjusted={adjusted?.changes.get(template.slot)}/>;
  return <div className="columns shop mapping-shop">
    <section className="plate">
      <div className="plate-head">
        <h2><ListOrdered/>Limpieza de mapas T12</h2>
        <a className="link" href="?vista=liche#etapa">{state.automatic ? "Nivel " : "Ejemplo · nivel "}{state.level}</a>
      </div>
      {staleProfile && <p className="subtext warn">Foto pendiente de actualizar. Confirma los huecos, las piezas y las resistencias antes de gastar.</p>}
      <nav className="mapping-shortcuts" aria-label="Ir a una compra">
        {gear.map(({ template: b }) => <a key={b.slot} href={"#t12-" + b.slot}>
          <GameIcon slug={b.icon} size={22}/>{b.slot === "jewel" ? "Joya" : b.slot === "belt" ? "Cinturón" : "Anillo"}
        </a>)}
        <a href="#t12-topes">Topes · {fmt(equipment + supplies,2)} div</a>
        {canSplit && <a href="#t12-reparto">Ajustar pareja</a>}
      </nav>
      <div className="mapping-open">
        <div className="mapping-gems"><GameIcon slug="contagion" size={35}/><ArrowRight size={15}/><GameIcon slug="essence-drain" size={35}/></div>
        <div><b>Antes de comprar</b>
          <p><Bilingual text="Lanza Contagio (Contagion) y Drenar esencia (Essence Drain) al mismo enemigo débil y avanza. Conserva Encadenamiento III (Chain III) en mapas."/></p>
          {!profile?.nodes.includes("33093") && <a className="link" href="?vista=liche#pasiva-33093">Ver Efervescente (Effervescent) en el árbol <ArrowRight size={13}/></a>}
          <details>
            <summary>Si necesitas repetir los dos lanzamientos</summary>
            <p><Bilingual text="Si tarda la primera baja, sube Drenar esencia (Essence Drain). Si la cadena empieza pero pierde fuerza, prueba otro Contagio (Contagion) más alto. Conserva el de calidad 20. Subir el nivel aumenta su daño y su coste, el radio base sigue en 1,7 m."/></p>
            <p><Bilingual text="Para ganar alcance conserva Área magnificada II (Magnified Area II). Si usas Cénit II (Zenith II), prueba Acritud (Acrimony) en lugar de Encadenamiento III (Chain III) ante un jefe aislado. Vigila el maná y evita costes extra de escudo con vida baja (Low Life)."/></p>
          </details>
        </div>
      </div>
      {!(steps.length + gear.length) && <p className="panel-body">No hay compras de esta lista pendientes según tu foto. Revisa las alternativas solo si algo te frena.</p>}
      <ol className="mapping-list">
        {speed.map(material)}
        {jewel.map(equipmentRow)}
        {extras.map(material)}
        {pair.map(equipmentRow)}
      </ol>
    </section>
    <aside className="side">
      <section className="plate" id="t12-topes">
        <div className="plate-head"><h2><Scale/>Topes de la lista</h2></div>
        <div className="mapping-body">
          <div className="mapping-totals"><span>Equipo</span><Coin unit="divine" value={equipment}/><span>Materiales</span><Coin unit="divine" value={supplies}/>
            <strong>Máximo total</strong><strong><Coin unit="divine" value={equipment + supplies}/></strong></div>
          <p className="small">Incluye los pasos opcionales{jewel.length > 0 && " y la variante de joya más cara"}. Paga menos si encuentras los mínimos. {gold > 0 && <>Hasta <b>{fmt(gold,0)} de Oro</b> en equipo. </>}Reserva aparte el Oro de los reembolsos y del Mercado de Divisas (Currency Exchange).</p>
          {ready ? <p className="small muted">Cambio de liga · {fmtDate(data.market.generatedAt)}<br/>1 div ≈ {fmt(data.market.rates.divineToChaos,2)} caos ≈ {fmt(data.market.rates.divineToExalted,1)} ex</p>
            : <p className="small warn">Sin cambio reciente. Los topes por moneda esperan una lectura de liga.</p>}
          <label className="mapping-lang">Idioma de trade2
            <select className="select" value={state.lang} onChange={e => state.setLang(e.target.value as TradeLang)}>
              <option value="en">Inglés</option><option value="es">Español</option>
            </select>
          </label>
        </div>
      </section>
      <section className="plate">
        <div className="plate-head"><h2><ShieldCheck/>Antes de pagar</h2></div>
        <div className="mapping-body">
          {after && profile ? <>
            <div className="calc-grid">
              <span/>{elements.map(k => <b className={k} key={k}>{elementName[k]}</b>)}
              <span>Ahora</span>{elements.map(k => <span key={k}>{profile.metrics[k]} %</span>)}
              <span>Con mínimos</span>{elements.map(k => <strong key={k} className={after[k] >= 75 ? "up" : k}>{after[k]} %</strong>)}
            </div>
            <p>Estimación sin viales, con los implícitos. Ya se ha descontado {pair.map(p => p.option?.title.split(" (")[0].toLowerCase()).join(" y ")}.</p>
          </> : !plan ? <p>Los filtros públicos son ejemplos. Resta los implícitos y los demás modificadores de las piezas que salen. Confirma el 75 % en fuego, frío y rayo sin viales.</p> :
            <p>{elements.some(k => k !== "chaos" && plan.gaps[k] > 0) ? "No hay una combinación segura con estos mínimos. Revisa las piezas por separado." : "Las resistencias elementales llegan al 75 % en la foto sin viales."}</p>}
          {pair.length > 1 && <p>Comprueba las dos ofertas antes de pagar la primera. Si te basta una pieza, ahorra la otra.</p>}
          {canSplit && <div className="mapping-split" id="t12-reparto">
            <h3>Ajustar la pareja</h3>
            <p className="small">Pon el fuego y el frío totales del anuncio que te gusta, incluido el implícito. Se ajustan los dos enlaces y se mantienen los demás requisitos.</p>
            <div className="segmented" role="group" aria-label="Pieza encontrada">
              {(["belt","ring"] as const).map(slot => <button key={slot} type="button" aria-pressed={split.slot === slot}
                onClick={() => setSplit({ slot, fire: "", cold: "" })}>{slot === "belt" ? "Tengo cinturón" : "Tengo anillo"}</button>)}
            </div>
            <div className="mapping-amounts">
              {(["fire","cold"] as const).map(k => <label key={k}>{elementName[k]} %
                <input type="number" min="1" max="99" inputMode="numeric" placeholder={String(canSplit.left[k])}
                  value={split[k]} onChange={e => setSplit({ ...split, [k]: e.target.value })}/>
              </label>)}
              <button type="button" className="link" onClick={() => setSplit({ ...split, fire: "", cold: "" })}>Restablecer</button>
            </div>
            <div aria-live="polite">
              {adjusted ? <a className="link" href={split.slot === "belt" ? "#t12-ring" : "#t12-belt"}>
                {split.slot === "belt" ? "Anillo" : "Cinturón"} · {adjusted.other.fire} % fuego y {adjusted.other.cold} % frío <ArrowRight size={14}/>
              </a> : <p className="warn small">Usa números enteros que dejen al menos un punto en cada pieza. Siguen activos los filtros iniciales.</p>}
            </div>
          </div>}
          {profile && <p className="small">Revisa los requisitos. Tienes {fmt(profile.metrics.str)} de Fuerza, {fmt(profile.metrics.dex)} de Destreza y {fmt(profile.metrics.int)} de Inteligencia.</p>}
          <p className="small muted">Abre las tres monedas y compara también sin tope de precio. Los anuncios cambian. Verifica los filtros, el Oro y la suma en trade2. Si te pide iniciar sesión, vuelve a abrir el enlace después.</p>
          <a className="btn" href="#filtros"><SlidersHorizontal size={15}/>Comparar otras piezas</a>
        </div>
      </section>
    </aside>
  </div>;
}
