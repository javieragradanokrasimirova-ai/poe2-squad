import { useState, useRef } from "react";
import { UsersRound } from "lucide-react";
import { profileId, selectionKey, validProfiles, type Profile } from "./profiles";
import { useStored } from "./store";
import "./personal.css";

export function CharacterPicker() {
  const [profiles,save] = useStored<Profile[]>("profiles",[],validProfiles);
  const [error,setError] = useState("");
  const ref = useRef<HTMLDialogElement>(null);
  function open(id:string) {
    try {
      sessionStorage.setItem(selectionKey,id);
      location.reload();
    } catch {setError("El navegador bloquea el almacenamiento. No se ha cambiado de perfil.");}
  }
  return <div className="squad-personal">
    <button className="sq-picker" onClick={()=>ref.current?.showModal()} aria-label="Cambiar personaje">
      <UsersRound size={17}/><span>{profiles.find(p=>p.id===profileId)?.name || "Monje principal"}</span>
    </button>
    <dialog ref={ref} aria-label="Personajes">
      <button style={{float:"right"}} onClick={()=>ref.current?.close()}>Cerrar</button>
      <h2>Personajes</h2>
      <p>La ficha automática de PoB2 corresponde al principal. Cada Monje adicional guarda su propio nivel, XML resumido y progreso en este navegador. La selección se mantiene en esta pestaña.</p>
      {[{id:"",name:"Monje principal"},...profiles].map(p=>
        <button key={p.id} className="sq-row" aria-pressed={p.id===profileId}
          onClick={()=>p.id===profileId?ref.current?.close():open(p.id)}>{p.name}{p.id===profileId?" · activo":""}</button>)}
      <form className="sq-line" onSubmit={e=>{
        e.preventDefault();
        const name=String(new FormData(e.currentTarget).get("name")||"").trim();
        if(!name||["Monje principal",...profiles.map(p=>p.name)].some(x=>x.toLowerCase()===name.toLowerCase()))
          return setError("Usa un nombre diferente.");
        const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,"0")).join("");
        const list=save(prev=>[...prev,{id,name}]);
        try {
          if(localStorage.getItem("poe2-squad-profiles")===JSON.stringify(list))return open(id);
        } catch { /* no persistent storage */ }
        setError("No se pudo guardar el perfil en el navegador.");
      }}>
        <input aria-label="Nombre del Monje" name="name" maxLength={40} placeholder="Nombre del Monje" required/>
        <button disabled={profiles.length>=24}>Crear y abrir</button>
      </form>
      {error&&<p role="alert">{error}</p>}
    </dialog>
  </div>
}
