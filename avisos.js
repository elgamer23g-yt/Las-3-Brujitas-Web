// AVISOS AL DUEÑO cuando llega una solicitud. Canales según lo que esté configurado en contacto.js
import { CONTACTO as C } from "./contacto.js";
const lim=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(new Error("tiempo agotado")),ms))]);
export const canales=()=>[C.telegram&&C.telegram.token&&C.telegram.chat&&"Telegram",C.callmebot&&C.callmebot.phone&&C.callmebot.apikey&&"WhatsApp (CallMeBot)",C.ntfy&&"ntfy"].filter(Boolean);
// resumen: texto corto sin datos personales (para canales públicos); detalle: texto completo (canales privados)
export async function avisar({titulo,resumen,detalle}){
  const tareas=[];
  if(C.telegram&&C.telegram.token&&C.telegram.chat){
    const u=`https://api.telegram.org/bot${String(C.telegram.token).trim()}/sendMessage?chat_id=${encodeURIComponent(C.telegram.chat)}&text=${encodeURIComponent("🧙‍♀️ "+titulo+"\n\n"+(detalle||resumen))}`;
    tareas.push(["Telegram",lim(fetch(u).then(async r=>{if(!r.ok){let d="";try{d=(await r.json()).description}catch(e){}throw new Error(d||("error "+r.status))}}),7000)]);
  }
  if(C.callmebot&&C.callmebot.phone&&C.callmebot.apikey){
    const u=`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(String(C.callmebot.phone).replace(/\D/g,""))}&text=${encodeURIComponent(titulo+"\n"+(detalle||resumen))}&apikey=${encodeURIComponent(C.callmebot.apikey)}`;
    tareas.push(["WhatsApp (CallMeBot)",new Promise(ok=>{const i=new Image();i.onload=i.onerror=()=>ok();i.src=u;setTimeout(ok,2500)})]);   // no se puede leer la respuesta: se envía y se asume
  }
  if(C.ntfy){const u="https://ntfy.sh/"+encodeURIComponent(C.ntfy);
    tareas.push(["ntfy",lim(fetch(u,{method:"POST",body:titulo+": "+resumen,mode:"no-cors"}),6000)])}
  const r=await Promise.allSettled(tareas.map(t=>t[1]));
  return r.map((x,i)=>({canal:tareas[i][0],ok:x.status==="fulfilled",error:x.status==="rejected"?String(x.reason&&x.reason.message||x.reason):""}));
}
