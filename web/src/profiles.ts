export type Profile = {id:string; name:string};
export function validProfiles(value:unknown):value is Profile[] {
  return Array.isArray(value) && value.length<=24 && value.every(p=>p && typeof p.id==="string" &&
    /^[a-f0-9]{24}$/.test(p.id) && typeof p.name==="string" && p.name.trim().length>0 && p.name.length<=40)
    && new Set(value.map(p=>p.id)).size===value.length;
}
export function scopedKey(key:string,id:string) {
  return id && key.startsWith("monk-") ? "profile-"+id+"-"+key : key;
}
// A tab keeps its own selection. Other tabs can keep a different character open.
export const selectionKey="poe2-squad-selected";
export const profileId=(()=>{
  try {
    const id=sessionStorage.getItem(selectionKey);
    const list:unknown=JSON.parse(localStorage.getItem("poe2-squad-profiles")||"[]");
    if(id && validProfiles(list) && list.some(p=>p.id===id)) return id;
  } catch { /* Missing or blocked storage keeps the original character. */ }
  return "";
})();
