export type Sheet = {
  level: number; nodes: string[]; items: Record<string,string>; stats: Record<string,number>; skills: string[];
};
export const defenses = [
  ["FireResist","Fuego"], ["ColdResist","Hielo"], ["LightningResist","Rayo"]
] as const;

export function gaps(stats: Sheet["stats"]) {
  return defenses.flatMap(([key,label]) => Number.isFinite(stats[key]) && stats[key] < 75
    ? [{ label, missing: 75 - stats[key] }] : []).sort((a,b) => b.missing - a.missing);
}
export function activeNodes(all:string, sets:string[], current:number) {
  const valid = (s:string) => s.split(",").filter(n=>/^\d{1,8}$/.test(n));
  const shared = new Set(valid(sets[current-1]??""));
  const inactive = new Set(sets.flatMap(valid).filter(id=>!shared.has(id)));
  return [...new Set(valid(all).filter(id=>!inactive.has(id)))].slice(0,400);
}

export function weaponSlot(set: string) {
  if (set === "1") return "Weapon 1";
  if (set === "2") return "Weapon 1 Swap";
  if (set === "3") return "Weapon 1 Set 3";
  throw Error("Juego de armas desconocido.");
}

// Parse only the displayed fields. Never retain XML, account, notes or paths.
export function readMonk(xml: string): Sheet {
  if (xml.length > 5000000 || /<!DOCTYPE/i.test(xml)) throw Error("XML demasiado grande o con declaraciones externas.");
  const root = new DOMParser().parseFromString(xml, "application/xml").documentElement;
  const build = root.querySelector("Build");
  const level = Number(build?.getAttribute("level"));
  if (root.tagName !== "PathOfBuilding2" || build?.getAttribute("className") !== "Monk" ||
    !Number.isInteger(level) || level < 1 || level > 100) throw Error("Selecciona un XML de Monje de Path of Building 2.");
  const container = root.querySelector("Items");
  if (!container) throw Error("El archivo no contiene equipo.");
  const active = (parent: Element, tag: string) => {
    const id = parent.getAttribute("active"+tag);
    const all = Array.from(parent.getElementsByTagName(tag));
    if (!all.length) return parent;
    const set = id ? all.find(el => el.getAttribute("id") === id) ?? (tag==="Spec" ? all[Number(id)-1] : undefined) : all[0];
    if (!set) throw Error("No se encontró el conjunto activo.");
    return set;
  };
  const set = active(container,"ItemSet");
  const number = set.getAttribute("weaponSet") ?? container.getAttribute("weaponSet") ?? "1";
  const weapon = weaponSlot(number);
  const tree = root.querySelector("Tree");
  const spec = tree && active(tree,"Spec");
  const nodes = spec && /^1_0(?:_\d+)?$/.test(spec.getAttribute("treeVersion")??"")
    ? activeNodes(spec.getAttribute("nodes")??"",[1,2,3].map(n=>spec.querySelector("WeaponSet"+n)?.getAttribute("nodes")??""),Number(number)) : [];
  const items: Sheet["items"] = {};
  const stats: Sheet["stats"] = {};
  for (const slot of Array.from(set.querySelectorAll("Slot"))) {
    const name = slot.getAttribute("name") ?? "";
    if (![weapon,"Helmet","Body Armour","Gloves","Boots","Amulet","Ring 1","Ring 2","Belt"].includes(name)) continue;
    const id = slot.getAttribute("itemId");
    const item = id && id !== "0" && Array.from(container.querySelectorAll("Item")).find(el => el.getAttribute("id") === id);
    if (!item) continue;
    const lines = item.textContent?.trim().split(/\r?\n/).map(x => x.trim()) ?? [];
    const title = lines.find(x => x && !x.includes(":"));
    if (title) items[name === weapon ? "Weapon 1" : name] = title.slice(0,90);
  }
  if (!Object.keys(items).length) throw Error("No hay piezas equipadas en el conjunto activo.");
  for (const el of Array.from(build.querySelectorAll("PlayerStat"))) {
    const key = el.getAttribute("stat") ?? "";
    const value = el.getAttribute("value");
    if (["Life","EnergyShield","FireResist","ColdResist","LightningResist","ChaosResist"].includes(key)
      && value && Number.isFinite(Number(value))) stats[key] = Number(value);
  }
  const skills = root.querySelector("Skills");
  return {level,nodes,items,stats,skills:skills ? Array.from(active(skills,"SkillSet").querySelectorAll('Skill:not([enabled="false"]) > Gem:not([enabled="false"])'))
    .map(g => g.getAttribute("nameSpec") ?? "").filter(Boolean).slice(0,100) : []};
}
