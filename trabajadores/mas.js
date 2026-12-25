// ESCÁNER DE CÓDIGOS, POR COBRAR, CATÁLOGO Y AGENDA DE FERIAS
import { CONTACTO } from "../contacto.js";
export function montaMas(C){
const {store,$,$$,money,uid,dia,esc,toast,numTo,modal,cerrar,ir,fecha,lin,docHTML,imprimeHTML,get,CATS,agregaCarro,guardaProd}=C;
let clientes=[],ferias=[];
const ahora=()=>Date.now(),vacio=t=>`<p class="mut" style="text-align:center;padding:22px 0">${t}</p>`;
const fmtIso=s=>s?s.split("-").reverse().join("/"):"";
const tieneStock=p=>p.stock!==null&&p.stock!==undefined&&p.stock!=="";
const porCodigo=c=>get("productos").find(p=>String(p.codigo||"").trim()===String(c).trim());

// ================= ESCÁNER (cámara o lector USB) =================
let escActivo=null;
const cargaZX=()=>window.ZXingBrowser?Promise.resolve():new Promise((ok,mal)=>{const s=document.createElement("script");s.src="https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/umd/zxing-browser.min.js";s.onload=ok;s.onerror=()=>mal(new Error("zxing"));document.head.appendChild(s)});
function escanea({titulo,ayuda,continuo,onCode}){
  if(escActivo)escActivo();
  modal(`<h2>${esc(titulo)}</h2><div class="scan"><video id="scV" playsinline muted></video><i class="mira"></i></div><p class="mut" id="scMsg">${esc(ayuda||"Apunta al código de barras")}</p>
    <div class="row"><input id="scMan" placeholder="O escribe / pega el código" inputmode="numeric" style="flex:1"><button class="btn s" id="scOk">OK</button></div><button class="btn g full" id="scNo" style="margin-top:10px">Cerrar</button>`);
  let stop=false,stream=null,controls=null,ult="",t0=0;
  const fin=()=>{if(stop)return;stop=true;escActivo=null;try{controls&&controls.stop()}catch(e){}stream&&stream.getTracks().forEach(t=>t.stop())};
  escActivo=fin;
  const msg=t=>{$("#scMsg").textContent=t};
  const hit=async c=>{c=String(c).trim();if(!c)return;const n=Date.now();if(c===ult&&n-t0<2200)return;ult=c;t0=n;navigator.vibrate?.(60);
    const seguir=await onCode(c,msg);if(seguir==="nuevo"){fin();return}if(!continuo||seguir===false){fin();cerrar()}};
  $("#scNo").onclick=()=>{fin();cerrar()};
  $("#scOk").onclick=()=>{const v=$("#scMan").value;$("#scMan").value="";hit(v)};
  $("#scMan").onkeydown=e=>{if(e.key==="Enter")$("#scOk").click()};
  (async()=>{
    try{
      if(!window.isSecureContext)throw new Error("la página está en http; la cámara exige https");if(!navigator.mediaDevices?.getUserMedia)throw new Error("sin cámara");
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
      const v=$("#scV");v.srcObject=stream;await v.play();
      if("BarcodeDetector" in window){
        const det=new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128","code_39","itf","qr_code"]});
        const loop=async()=>{if(stop)return;if($("#modal").hidden)return fin();try{const r=await det.detect(v);if(r[0])await hit(r[0].rawValue)}catch(e){}setTimeout(loop,180)};loop()
      }else{
        await cargaZX();const rd=new ZXingBrowser.BrowserMultiFormatReader();
        controls=await rd.decodeFromStream(stream,v,(res)=>{if($("#modal").hidden)return fin();if(res)hit(res.getText())})}
    }catch(e){console.warn("cámara",e);if(!stop)msg("No pude abrir la cámara ("+(e.name==="NotAllowedError"?"permiso denegado":e.message||"error")+"). Puedes escribir el código o usar un lector USB.")}
  })();
}
// producto nuevo a partir de un código desconocido
async function nombreSugerido(c){try{const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),3500);
  const r=await fetch("https://world.openfoodfacts.org/api/v2/product/"+encodeURIComponent(c)+"?fields=product_name,brands",{signal:ctl.signal});clearTimeout(t);
  const j=await r.json();return j.status===1?lin([j.product.product_name,j.product.brands]).replace(" · "," — "):""}catch(e){return""}}
function productoNuevo(c,despues){
  modal(`<h2>Código nuevo</h2><p class="mut" style="margin:0 0 10px">${esc(c)} no está en tus productos. Créalo ahora:</p>
    <div class="campos"><input id="npN" placeholder="Nombre (buscando…)"><div class="row"><input id="npP" type="number" inputmode="numeric" placeholder="Precio"><input id="npC" type="number" inputmode="numeric" placeholder="Costo"></div>
    <div class="row"><select id="npCat">${Object.keys(CATS).map(k=>`<option>${k}</option>`).join("")}</select><input id="npS" type="number" inputmode="numeric" placeholder="Stock inicial" value="1"></div></div>
    <div class="row" style="margin-top:12px"><button class="btn g" id="npOk" style="flex:1">Guardar</button><button class="btn s" id="npNo">Omitir</button></div>`);
  nombreSugerido(c).then(n=>{const el=$("#npN");if(el&&!el.value&&n)el.value=n;if(el)el.placeholder="Nombre"});
  $("#npNo").onclick=()=>{cerrar();despues&&despues()};
  $("#npOk").onclick=()=>{const n=$("#npN").value.trim(),p=+$("#npP").value;if(!n||!p)return toast("Falta nombre o precio",true);
    store.save("productos",{id:uid(),nombre:n,precio:p,costo:+$("#npC").value||0,cat:$("#npCat").value,stock:$("#npS").value===""?null:+$("#npS").value,codigo:c});
    cerrar();toast("Producto creado: "+n);despues&&despues()}}
// 1) vender: cada lectura suma un producto al carrito
const escVender=()=>escanea({titulo:"Escanear para vender",continuo:true,onCode:(c,msg)=>{const p=porCodigo(c);
  if(!p){msg("Código "+c+" no está registrado");toast("Código no registrado: "+c,true);return}
  if(tieneStock(p)&&(C.cartN(p.id)>=p.stock)){toast("Sin stock de "+p.nombre,true);return}
  agregaCarro(p.id);msg("＋1 "+p.nombre);toast("＋1 "+p.nombre)}});
$("#vScan").onclick=escVender;
$("#busca").addEventListener("keydown",e=>{if(e.key!=="Enter")return;const v=$("#busca").value.trim(),p=v&&porCodigo(v);if(p){agregaCarro(p.id);$("#busca").value="";toast("＋1 "+p.nombre)}});
// 2) productos: leer el código para el formulario
$("#pscan").onclick=()=>escanea({titulo:"Escanear código del producto",continuo:false,onCode:c=>{$("#pcod").value=c;const ya=porCodigo(c);toast(ya&&ya.id!==C.editId()?"Ojo: ese código ya lo tiene «"+ya.nombre+"»":"Código leído",!!ya&&ya.id!==C.editId())}});
// 3) productos: ingresar stock escaneando
function ingresoStock(){escanea({titulo:"Ingresar stock",ayuda:"Cada lectura suma 1 unidad al producto",continuo:true,onCode:(c,msg)=>{const p=porCodigo(c);
  if(!p){productoNuevo(c,ingresoStock);return "nuevo"}
  const s=tieneStock(p)?(+p.stock||0)+1:1;guardaProd({...p,stock:s});msg("＋1 "+p.nombre+" → stock "+s);toast(p.nombre+": stock "+s)}})}
$("#pStock").onclick=ingresoStock;

// ================= POR COBRAR =================
const fono=t=>{let d=(t||"").replace(/\D/g,"");if(d.length===9&&d[0]==="9")d="56"+d;else if(d.length===8)d="569"+d;return d};
function pintaCobrar(){
  const l=get("pedidos").filter(p=>p.total-p.abono>0).sort((a,b)=>(a.entrega||"9").localeCompare(b.entrega||"9"));
  numTo("#cbTot",l.reduce((s,p)=>s+p.total-p.abono,0));$("#cbN").textContent=l.length;
  const hoy=dia(ahora());
  $("#cbLista").innerHTML=l.map(p=>{const s=p.total-p.abono,tarde=p.entrega&&p.entrega<hoy;
    return `<div class="card ${tarde?"atraso":""}"><div class="item"><div><b>${esc(p.cliente)}</b> — ${esc(p.detalle)}<br><small>Total ${money(p.total)} · Abonado ${money(p.abono)}${p.entrega?" · Entrega "+fmtIso(p.entrega):""}${tarde?" · ¡vencido!":""}</small></div><b class="ctotq">${money(s)}</b></div>
    <div class="row" style="margin-top:10px"><button class="btn s mini" data-cw="${p.id}">Recordar por WhatsApp</button><button class="btn s mini" data-ca="${p.id}">Abono</button><button class="btn s mini" data-cp="${p.id}">Pagado</button></div></div>`}).join("")||vacio("Nadie te debe nada 🎉");
  const f=id=>get("pedidos").find(x=>x.id===id);
  $$("[data-cw]").forEach(b=>b.onclick=()=>{const p=f(b.dataset.cw),c=clientes.find(x=>x.nombre.toLowerCase()===(p.cliente||"").toLowerCase()),t=fono(c&&c.tel);
    const txt=`Hola ${p.cliente} 🧙‍♀️, te escribimos de Las Tres Brujitas. Te recordamos que queda un saldo de ${money(p.total-p.abono)} por tu pedido: ${p.detalle}.${p.entrega?" Fecha de entrega: "+fmtIso(p.entrega)+".":""} ¡Gracias!`;
    if(!t)toast("Ese cliente no tiene teléfono en la libreta: elige el contacto en WhatsApp");
    window.open("https://wa.me/"+t+"?text="+encodeURIComponent(txt),"_blank")});
  $$("[data-ca]").forEach(b=>b.onclick=()=>{const p=f(b.dataset.ca),v=prompt("Monto del abono $ (saldo "+money(p.total-p.abono)+")");const n=Math.round(+String(v||"").replace(/\D/g,""));
    if(!n)return;store.save("pedidos",{...p,abono:Math.min(p.total,p.abono+n)});toast("Abono registrado")});
  $$("[data-cp]").forEach(b=>b.onclick=()=>{const p=f(b.dataset.cp);if(confirm("¿Marcar como pagado el saldo de "+money(p.total-p.abono)+"?"))store.save("pedidos",{...p,abono:p.total})});
}

// ================= CATÁLOGO DE PRECIOS =================
const catProds=()=>{const solo=$("#catSolo").checked;return Object.keys(CATS).map(c=>[c,get("productos").filter(p=>(p.cat||"Otros")===c&&(!solo||!tieneStock(p)||p.stock>0)).sort((a,b)=>a.nombre.localeCompare(b.nombre))]).filter(([,l])=>l.length)};
$("#catPdf").onclick=()=>{const g=catProds();if(!g.length)return toast("No hay productos para el catálogo",true);
  const e=C.empresa(),n=g.reduce((s,[,l])=>s+l.length,0),cont=lin([e.tel&&"Tel. "+e.tel,e.ig,e.mail]);
  imprimeHTML(docHTML({titulo:"CATÁLOGO",meta:["Precios al "+fecha(new Date())],pie:C.PIE+"<br>Precios sujetos a cambio sin previo aviso.",
    cuerpo:`<div class="cat-hero"><b>Chapitas, estampados, papelería y bazar</b><span>${n} productos · pregunta por tu pedido personalizado</span></div>`+
      g.map(([c,l])=>`<div class="cat-hd" style="--c:${CATS[c]}"><span>${esc(c)}</span><small>${l.length} producto${l.length===1?"":"s"}</small></div><div class="cat-grid" style="--c:${CATS[c]}">${l.map(p=>`<div class="cat-item"><span>${esc(p.nombre)}</span><b>${money(p.precio)}</b></div>`).join("")}</div>`).join("")+
      (cont?`<div class="cat-fin">Pedidos y consultas · ${esc(cont)}</div>`:"")}),"Catálogo Las Tres Brujitas "+dia(ahora()))};
$("#catWsp").onclick=()=>{const g=catProds();if(!g.length)return toast("No hay productos para el catálogo",true);
  const t="*Catálogo · Las Tres Brujitas* 🧙‍♀️\n"+g.map(([c,l])=>"\n*"+c+"*\n"+l.map(p=>"• "+p.nombre+" — "+money(p.precio)).join("\n")).join("\n")+"\n\n¡Pregunta por tu pedido personalizado!";
  window.open("https://wa.me/?text="+encodeURIComponent(t),"_blank")};

// ================= AGENDA DE FERIAS =================
$("#agF").value=dia(ahora());
$("#agOk").onclick=()=>{const f=$("#agF").value,n=$("#agN").value.trim();if(!f||!n)return toast("Falta fecha o nombre de la feria",true);
  store.save("ferias",{id:uid(),fecha:f,nombre:n,costo:+$("#agC").value||0,nota:$("#agO").value.trim()});["#agN","#agC","#agO"].forEach(s=>$(s).value="");toast("Feria agendada")};
function pintaAgenda(){
  const hoy=dia(ahora()),prox=ferias.filter(f=>f.fecha>=hoy).sort((a,b)=>a.fecha.localeCompare(b.fecha)),pas=ferias.filter(f=>f.fecha<hoy).sort((a,b)=>b.fecha.localeCompare(a.fecha));
  const n=prox[0];$("#agProx").textContent=n?(n.fecha===hoy?"Hoy · ":fmtIso(n.fecha)+" · ")+n.nombre:"Sin ferias agendadas";
  const fila=f=>{const v=get("ventas").filter(x=>dia(x.t)===f.fecha),tot=v.reduce((s,x)=>s+x.total,0),gan=v.reduce((s,x)=>s+x.total-x.costo,0),ya=f.fecha<=hoy;
    return `<div class="card"><div class="item"><div><b>${esc(f.nombre)}</b><br><small>${fmtIso(f.fecha)}${f.costo?" · puesto "+money(f.costo):""}${f.nota?" · "+esc(f.nota):""}</small>${ya?`<br><small><b style="color:var(--ver)">Vendido ${money(tot)}</b> (${v.length} venta${v.length===1?"":"s"}) · ganancia ${money(gan)}${f.costo?" · neta tras puesto "+money(gan-f.costo):""}</small>`:""}</div><button class="btn r" data-fx="${f.id}">✕</button></div></div>`};
  $("#agLista").innerHTML=(prox.length?`<h2 class="tit">Próximas</h2>`+prox.map(fila).join(""):"")+(pas.length?`<h2 class="tit">Pasadas</h2>`+pas.map(fila).join(""):"")||vacio("Agenda tus ferias para ver cuánto vendes en cada una.");
  $$("[data-fx]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta feria?"))store.del("ferias",b.dataset.fx)})}


// ================= SOLICITUDES DEL SITIO WEB =================
let solic=[],soF="Nueva",soInit=false;
const esMail=s=>/@/.test(s||"");
$$("#soFiltro button").forEach(b=>b.onclick=()=>{soF=b.dataset.sf;$$("#soFiltro button").forEach(x=>x.classList.toggle("on",x===b));pintaSol()});
function badges(){const nu=solic.filter(s=>s.estado==="Nueva").length,pe=get("pedidos").filter(p=>p.estado!=="Entregado").length;
  $("#bSol").textContent=nu;$("#bSol").hidden=!nu;$("#bMenu").textContent=nu+pe;$("#bMenu").hidden=!(nu+pe)}
function pintaSol(){
  const l=[...solic].sort((a,b)=>b.t-a.t).filter(s=>soF==="Todas"||s.estado===soF),cls={Nueva:"ep",Contactada:"ea",Cotizada:"ea",Cerrada:"er"};
  $("#soLista").innerHTML=l.map(s=>`<div class="card ${s.estado==="Nueva"?"nuevo":""}"><div class="item"><div><b>${esc(s.nombre)}</b> · ${esc(s.servicio)}${s.cantidad?" · "+esc(s.cantidad)+" un.":""}<br><small>${new Date(s.t).toLocaleString("es-CL",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})} · ${esc(s.contacto)}</small>${s.mensaje?`<p style="margin:8px 0 0">${esc(s.mensaje)}</p>`:""}</div><button class="btn r" data-sx="${s.id}">✕</button></div>
    <div class="chips est row" style="margin:10px 0 8px">${["Nueva","Contactada","Cotizada","Cerrada"].map(e=>`<button class="${cls[e]} ${s.estado===e?"on":""}" data-se="${s.id}|${e}">${e}</button>`).join("")}</div>
    <div class="row"><button class="btn s mini" data-sr="${s.id}">Responder</button><button class="btn g mini" data-sc="${s.id}">Hacer cotización</button></div></div>`).join("")||vacio(soF==="Nueva"?"Sin solicitudes nuevas 🎉":"Aún no han llegado solicitudes.");
  const f=id=>solic.find(x=>x.id===id),est=(s,e)=>store.save("solicitudes",{...s,estado:e});
  $$("[data-se]").forEach(b=>b.onclick=()=>{const [id,e]=b.dataset.se.split("|");est(f(id),e)});
  $$("[data-sx]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta solicitud?"))store.del("solicitudes",b.dataset.sx)});
  $$("[data-sr]").forEach(b=>b.onclick=()=>{const s=f(b.dataset.sr),t=`Hola ${s.nombre} 🧙‍♀️, te escribimos de Las Tres Brujitas por tu solicitud de ${s.servicio}. ¿Conversamos los detalles?`;
    if(esMail(s.contacto))window.open("mailto:"+s.contacto+"?subject="+encodeURIComponent("Tu solicitud en Las Tres Brujitas")+"&body="+encodeURIComponent(t));
    else window.open("https://wa.me/"+fono(s.contacto)+"?text="+encodeURIComponent(t),"_blank");
    if(s.estado==="Nueva")est(s,"Contactada")});
  $$("[data-sc]").forEach(b=>{b.onclick=()=>{const s=f(b.dataset.sc);C.cotizarA({nombre:s.nombre,tel:esMail(s.contacto)?"":s.contacto,mail:esMail(s.contacto)?s.contacto:""});
    $("#cDesc").value=s.servicio+(s.cantidad?" ("+s.cantidad+" un.)":"");if(s.estado==="Nueva"||s.estado==="Contactada")est(s,"Cotizada");toast("Cotización iniciada para "+s.nombre)}});
  badges()}
// avisos: (1) notificación del propio dispositivo mientras la app está abierta, (2) ntfy para cuando está cerrada
let swReg=null;
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost"))navigator.serviceWorker.register("sw.js").then(r=>{swReg=r}).catch(e=>console.warn("sw",e));
const avisoLocal=async(t,cuerpo)=>{try{if(!("Notification" in window)||Notification.permission!=="granted")return false;
  const r=swReg||await navigator.serviceWorker.ready;await r.showNotification(t,{body:cuerpo,icon:"../assets/isotipo-redondo.svg",badge:"../assets/isotipo-redondo.svg",tag:"solicitud",renotify:true});return true}catch(e){console.warn("notif",e);return false}};
const pingNtfy=async(titulo,msg)=>{const u="https://ntfy.sh/"+encodeURIComponent(CONTACTO.ntfy);
  try{const r=await fetch(u,{method:"POST",body:msg,headers:{Title:titulo,Click:location.origin+"/trabajadores/",Tags:"sparkles"}});if(r.ok)return true}catch(e){}
  try{await fetch(u,{method:"POST",body:titulo+": "+msg,mode:"no-cors"});return true}catch(e){return false}};
const estadoAviso=()=>{if(!window.isSecureContext){$("#avLocal").textContent="Requiere https: ahora estás en una dirección http";$("#avLocal").disabled=true;return}const p=("Notification" in window)?Notification.permission:"no";$("#avLocal").textContent=p==="granted"?"✅ Avisos de este dispositivo activados":p==="denied"?"Bloqueados en este navegador (actívalos en los ajustes del sitio)":p==="no"?"Este navegador no permite notificaciones":"Activar avisos en este dispositivo";$("#avLocal").disabled=p==="granted"||p==="no"};
$("#avLocal").onclick=async()=>{const p=await Notification.requestPermission();estadoAviso();if(p==="granted"){await avisoLocal("Avisos activados","Te avisaremos de las nuevas solicitudes mientras la app esté abierta.");toast("Avisos activados")}};
estadoAviso();
if(CONTACTO.ntfy){$("#avTema").textContent=CONTACTO.ntfy;
  $("#avTest").onclick=async()=>{const ok=await pingNtfy("Aviso de prueba","Si ves esto, las notificaciones funcionan ✅");toast(ok?"Aviso enviado. Revisa la app ntfy de tu celular":"No se pudo contactar ntfy.sh desde este navegador/red. Prueba abrir https://ntfy.sh en este mismo equipo.",!ok)}}
else $("#avNtfy").hidden=true;
$("#avisoCard").hidden=false;

const refresca=()=>{pintaCobrar();pintaAgenda();badges()};
let ini=false;
return {ferias:()=>ferias,r:()=>{if(ini)refresca()},
  iniciar(){ini=true;store.listen("clientes",a=>{clientes=a;pintaCobrar()});store.listen("ferias",a=>{ferias=a;refresca()});
    store.listen("solicitudes",a=>{if(soInit)a.filter(s=>s.estado==="Nueva"&&!solic.some(x=>x.id===s.id)).forEach(s=>{toast("📩 Nueva solicitud de "+s.nombre);avisoLocal("Nueva solicitud: "+s.nombre,s.servicio+(s.cantidad?" ("+s.cantidad+" un.)":""))});solic=a;soInit=true;pintaSol()})}}
}
