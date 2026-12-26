// ESCÁNER DE CÓDIGOS, POR COBRAR, CATÁLOGO Y AGENDA DE FERIAS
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
$("#catPdf").onclick=async()=>{const g=catProds();if(!g.length)return toast("No hay productos para el catálogo",true);
  const e=C.empresa(),n=g.reduce((s,[,l])=>s+l.length,0),cont=lin([e.tel&&"Tel. "+e.tel,e.ig,e.mail]);
  const bl=[`<div class="cat-hero"><b>Chapitas, estampados, papelería y bazar</b><span>${n} productos · pregunta por tu pedido personalizado</span></div>`];
  g.forEach(([c,l])=>{const hd=`<div class="cat-hd" style="--c:${CATS[c]}"><span>${esc(c)}</span><small>${l.length} producto${l.length===1?"":"s"}</small></div>`;
    const celda=p=>p?`<div class="cat-item" style="--c:${CATS[c]}"><span>${esc(p.nombre)}</span><b>${money(p.precio)}</b></div>`:"<div></div>";
    for(let k=0;k<l.length;k+=2){const fila=`<div class="cat-row">${celda(l[k])}${celda(l[k+1])}</div>`;bl.push(k===0?hd+fila:fila)}});
  if(cont)bl.push(`<div class="cat-fin">Pedidos y consultas · ${esc(cont)}</div>`);
  const cab1=`<div class="cz-top"><div class="cz-emisor"><img src="../assets/logo-horizontal-color-claro.svg" alt="Las Tres Brujitas"></div><div class="cz-num"><h1>CATÁLOGO</h1><p>Precios al ${fecha(new Date())}</p></div></div>`;
  const cab2=`<div class="cz-top" style="padding-bottom:6px"><div class="cz-emisor"><img src="../assets/logo-horizontal-color-claro.svg" alt="" style="width:120px"></div><div class="cz-num"><p>Catálogo · continuación</p></div></div>`;
  const pie=`<p class="cz-pie">${C.PIE}<br>Precios sujetos a cambio sin previo aviso.</p>`;
  const caja=document.createElement("div");caja.style.cssText="position:fixed;left:-12000px;top:0;width:210mm";
  const w=document.createElement("div");w.id="cotiz";w.className="capt";
  w.innerHTML=`<div class="pg-in">${[cab1,cab2,pie,...bl].map(h=>`<div class="blk">${h}</div>`).join("")}</div>`;caja.appendChild(w);document.body.appendChild(caja);
  try{await document.fonts.ready}catch(x){}
  await Promise.all([...w.querySelectorAll("img")].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r})));
  const H=[...w.querySelectorAll(".blk")].map(x=>x.getBoundingClientRect().height);caja.remove();
  const [h1,h2,hp]=H,hs=H.slice(3),PAG=1118,BH=31,TOP=30,RES=hp+24;
  const paginas=[];let cur=[],usado=0,cap=PAG-BH-TOP-h1-RES;
  hs.forEach((h,k)=>{if(usado+h>cap&&cur.length){paginas.push(cur);cur=[];usado=0;cap=PAG-BH-TOP-h2-RES}cur.push(bl[k]);usado+=h});
  if(cur.length)paginas.push(cur);
  imprimeHTML(paginas.map((p,k)=>`<div class="pg">${C.BANDA}<div class="pg-in">${k?cab2:cab1}${p.join("")}</div>${pie}</div>`).join(""),"Catálogo Las Tres Brujitas "+dia(ahora()))};
$("#catWsp").onclick=()=>{const g=catProds();if(!g.length)return toast("No hay productos para el catálogo",true);
  const t="*Catálogo · Las Tres Brujitas* 🧙‍♀️\n"+g.map(([c,l])=>"\n*"+c+"*\n"+l.map(p=>"• "+p.nombre+" — "+money(p.precio)).join("\n")).join("\n")+"\n\n¡Pregunta por tu pedido personalizado!";
  window.open("https://wa.me/?text="+encodeURIComponent(t),"_blank")};


// ================= ETIQUETAS DE PRECIO =================
function etiquetas(){
  modal(`<h2>Etiquetas de precio</h2><p class="mut" style="margin:0 0 8px">Hoja A4 lista para imprimir y recortar.</p>
    <label class="mut">Diseño</label><select id="etE"><option value="man">Clásica del manual de marca (con argolla)</option><option value="fra">Con franja de color por categoría</option></select><label class="mut" style="margin-top:8px;display:block">Tamaño</label><select id="etT"><option value="2x6">Grande · 12 por hoja</option><option value="3x8" selected>Mediana · 24 por hoja</option><option value="4x10">Pequeña · 40 por hoja</option></select>
    <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="etS" checked style="width:20px;height:20px"> Solo productos con stock</label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="etR" style="width:20px;height:20px"> Una etiqueta por cada unidad en stock</label>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="etL" checked style="width:20px;height:20px"> Mostrar logo</label>
    <p class="mut" id="etN" style="margin:10px 0 0"></p>
    <div class="row" style="margin-top:10px"><button class="btn s" id="etOk" style="flex:1">Descargar PDF</button><button class="btn g" id="etX">Cerrar</button></div>`);
  const lista=()=>{let l=get("productos").filter(p=>!$("#etS").checked||!tieneStock(p)||p.stock>0).sort((a,b)=>(a.cat||"").localeCompare(b.cat||"")||a.nombre.localeCompare(b.nombre));
    if($("#etR").checked)l=l.flatMap(p=>Array(tieneStock(p)?Math.min(Math.max(p.stock,1),60):1).fill(p));return l};
  const cuenta=()=>{const [c,r]=$("#etT").value.split("x").map(Number),n=lista().length,pp=c*r;$("#etN").textContent=n+" etiqueta"+(n===1?"":"s")+" · "+Math.max(1,Math.ceil(n/pp))+" hoja"+(n>pp?"s":"")};
  ["#etT","#etS","#etR"].forEach(s=>$(s).onchange=cuenta);cuenta();$("#etX").onclick=cerrar;
  $("#etOk").onclick=()=>{const l=lista();if(!l.length)return toast("No hay productos",true);const [c,r]=$("#etT").value.split("x").map(Number),pp=c*r,logo=$("#etL").checked,tam=$("#etT").value;
    const man=$("#etE").value==="man",et=p=>man?`<div class="eq-e eq-m"><div class="eq-t"><img class="eq-i" src="../assets/isotipo-color-claro.svg" alt=""><span class="eq-n">${esc(p.nombre)}</span><b class="eq-p">${money(p.precio)}</b></div></div>`:`<div class="eq-e"><i style="background:${CATS[p.cat||"Otros"]||"#B9AEC9"}"></i><span class="eq-n">${esc(p.nombre)}</span><b class="eq-p">${money(p.precio)}</b>${logo?`<img src="../assets/logo-horizontal-color-claro.svg" alt="">`:""}</div>`;
    const pags=[];for(let k=0;k<l.length;k+=pp)pags.push(l.slice(k,k+pp));
    imprimeHTML(pags.map(g=>`<div class="pg eq eq${tam}" style="--c:${c};--r:${r}">${g.map(et).join("")}</div>`).join(""),"Etiquetas de precio "+dia(ahora()));cerrar()}}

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
const estadoAviso=()=>{if(!window.isSecureContext){$("#avLocal").textContent="Requiere https: ahora estás en una dirección http";$("#avLocal").disabled=true;return}const p=("Notification" in window)?Notification.permission:"no";$("#avLocal").textContent=p==="granted"?"✅ Avisos de este dispositivo activados":p==="denied"?"Bloqueados en este navegador (actívalos en los ajustes del sitio)":p==="no"?"Este navegador no permite notificaciones":"Activar avisos en este dispositivo";$("#avLocal").disabled=p==="granted"||p==="no"};
$("#avLocal").onclick=async()=>{const p=await Notification.requestPermission();estadoAviso();if(p==="granted"){await avisoLocal("Avisos activados","Te avisaremos de las nuevas solicitudes mientras la app esté abierta.");toast("Avisos activados")}};
estadoAviso();
$("#avisoCard").hidden=false;

// instalar como app
let instEv=null;addEventListener("beforeinstallprompt",e=>{e.preventDefault();instEv=e;$("#instCard").hidden=false});
$("#instBtn").onclick=async()=>{if(!instEv)return;instEv.prompt();await instEv.userChoice;instEv=null;$("#instCard").hidden=true};
addEventListener("appinstalled",()=>{$("#instCard").hidden=true;toast("App instalada ✅")});
// ================= COMPROBANTE DE VENTA =================
const codVenta=v=>"V-"+String(v.id).slice(-6).toUpperCase();
function comprobante(v){if(!v)return;const sub=v.items.reduce((s,x)=>s+x.n*x.precio,0);
  imprimeHTML(docHTML({titulo:"COMPROBANTE DE VENTA",meta:["N° "+codVenta(v),"Fecha: "+fecha(new Date(v.t))+" "+new Date(v.t).toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit"}),"Pago: "+v.pago],
    pie:"Las Tres Brujitas SpA · ¡Gracias por tu compra!<br>Este comprobante no es una boleta ni una factura tributaria.",
    cuerpo:`<div class="cz-partes">${C.bloqueEmisor("Vendido por")}</div>`+C.tablaDoc(v.items.map(x=>({desc:x.nombre,n:x.n,precio:x.precio})))+C.sumasDoc({desc:v.desc,sub,total:v.total})}),"Comprobante "+codVenta(v))}
const comprobanteWsp=v=>{const t="*Comprobante "+codVenta(v)+" · Las Tres Brujitas* 🧙‍♀️\n"+new Date(v.t).toLocaleString("es-CL")+"\n\n"+v.items.map(x=>"• "+x.n+"× "+x.nombre+": "+money(x.n*x.precio)).join("\n")+(v.desc?"\nDescuento: −"+money(v.desc):"")+"\n\n*Total: "+money(v.total)+"* ("+v.pago+")\n¡Gracias por tu compra!";window.open("https://wa.me/?text="+encodeURIComponent(t),"_blank")};

// ================= COBRO POR QR / TRANSFERENCIA =================
let cobroDatos={},metas={};
const cargaQR=()=>window.qrcode?Promise.resolve():new Promise((ok,mal)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";s.onload=ok;s.onerror=()=>mal(new Error("qr"));document.head.appendChild(s)});
const CB=[["cbNom","nombre"],["cbRut","rut"],["cbBan","banco"],["cbTip","tipo"],["cbNum","cuenta"],["cbMail","mail"],["cbLink","link"]];
$("#cbOk").onclick=()=>{const d={id:"cobro"};CB.forEach(([s,k])=>d[k]=$("#"+s).value.trim());store.save("ajustes",d);toast("Datos de cobro guardados")};
const llenaCobro=()=>{CB.forEach(([s,k])=>{if(document.activeElement!==$("#"+s))$("#"+s).value=cobroDatos[k]||""})};
$("#qrBtn").onclick=async()=>{const tot=C.total();if(!tot)return toast("Agrega productos al carrito primero",true);
  const hay=cobroDatos.cuenta||cobroDatos.link;
  const filas=[["Titular",cobroDatos.nombre],["RUT",cobroDatos.rut],["Banco",cobroDatos.banco],["Tipo de cuenta",cobroDatos.tipo],["N° de cuenta",cobroDatos.cuenta],["Correo",cobroDatos.mail]].filter(f=>f[1]);
  const texto=cobroDatos.link||("Transferir "+money(tot)+" a: "+filas.map(f=>f[0]+" "+f[1]).join(", "));
  modal(`<h2 style="margin-top:0">Cobrar por transferencia</h2><div class="montoqr">${money(tot)}</div>
    ${hay?`<div class="qrbox" id="qrCaja"><span class="mut">Generando QR…</span></div>`:'<p class="mut">Aún no configuras tus datos. Hazlo en Ajustes → «Datos para cobrar».</p>'}
    ${filas.map(([k,v])=>`<div class="dpago"><div><small>${k}</small>${esc(v)}</div><button class="btn s mini" data-cp="${esc(v)}">Copiar</button></div>`).join("")}
    <div class="row" style="margin-top:14px"><button class="btn g" id="qrOk" style="flex:1">Ya me pagaron ✓</button><button class="btn s" id="qrNo">Cerrar</button></div>`);
  $$("[data-cp]").forEach(b=>b.onclick=()=>{navigator.clipboard?.writeText(b.dataset.cp);toast("Copiado")});
  $("#qrNo").onclick=cerrar;$("#qrOk").onclick=async()=>{cerrar();await C.registraTransfer()};
  if(hay){try{await cargaQR();const q=qrcode(0,"M");q.addData(texto);q.make();$("#qrCaja").innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true})}catch(e){$("#qrCaja").textContent="No se pudo generar el QR (sin internet). Usa los datos de abajo."}}};

// ================= METAS DEL MES =================
const MES=["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
$("#mtOk").onclick=()=>{store.save("ajustes",{id:"metas",ventas:+$("#mtV").value||0,ganancia:+$("#mtG").value||0});toast("Metas guardadas")};
function pintaMetas(){
  const hoy=new Date(),y=hoy.getFullYear(),mo=hoy.getMonth(),pre=y+"-"+String(mo+1).padStart(2,"0"),dd=hoy.getDate(),dim=new Date(y,mo+1,0).getDate();
  $("#mesTxt").textContent=MES[mo];
  if(document.activeElement!==$("#mtV"))$("#mtV").value=metas.ventas||"";if(document.activeElement!==$("#mtG"))$("#mtG").value=metas.ganancia||"";
  const vm=get("ventas").filter(v=>dia(v.t).startsWith(pre)),vt=vm.reduce((s,v)=>s+v.total,0),gn=vm.reduce((s,v)=>s+v.total-v.costo,0),gs=get("gastos").filter(g=>dia(g.t).startsWith(pre)).reduce((s,g)=>s+g.monto,0);
  const proy=dd?Math.round(vt/dd*dim):0,rest=dim-dd,pct=(x,mm)=>mm?Math.min(100,Math.round(x/mm*100)):0;
  const barra=(tit,x,mm)=>`<div class="card"><div class="row" style="justify-content:space-between"><b>${tit}</b><span>${money(x)}${mm?" de "+money(mm):""}</span></div><div class="barra ${mm&&x>=mm?"ok":""}"><i style="width:${pct(x,mm)}%"></i></div><small class="mut">${mm?(x>=mm?"🎉 ¡Meta cumplida!":pct(x,mm)+"% · faltan "+money(mm-x)):"Define una meta arriba para ver el avance"}</small></div>`;
  const porDia=metas.ventas&&vt<metas.ventas&&rest>0?`<p style="margin:10px 0 0">Para llegar a la meta necesitas vender <b>${money(Math.ceil((metas.ventas-vt)/rest))}</b> por día los próximos ${rest} días.</p>`:"";
  const meses=[];for(let k=5;k>=0;k--){const d=new Date(y,mo-k,1),p=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");meses.push([MES[d.getMonth()].slice(0,3),get("ventas").filter(v=>dia(v.t).startsWith(p)).reduce((s,v)=>s+v.total,0)])}
  const mx=Math.max(1,...meses.map(x=>x[1])),ant=meses[4][1],cmp=ant?Math.round((vt/ant-1)*100):null;
  const pd={};vm.forEach(v=>{const k=dia(v.t);pd[k]=(pd[k]||0)+v.total});const mejor=Object.entries(pd).sort((a,b)=>b[1]-a[1])[0];
  $("#mtPanel").innerHTML=barra("Ventas del mes",vt,metas.ventas)+barra("Ganancia del mes",gn,metas.ganancia)+
   `<div class="card"><div class="kpis dos" style="margin:0 0 6px"><div><span>${money(proy)}</span><small>Proyección a fin de mes</small></div><div><span>${money(gn-gs)}</span><small>Ganancia − gastos</small></div></div>${porDia}
    <p class="mut" style="margin:10px 0 0">${mejor?"Mejor día: "+fmtIso(mejor[0])+" con "+money(mejor[1])+". ":""}${cmp===null?"":"Vas "+(cmp>=0?cmp+"% sobre":Math.abs(cmp)+"% bajo")+" el total del mes pasado (aún en curso)."}</p></div>
   <div class="card"><b>Últimos 6 meses</b>${meses.map(([n,v])=>`<div class="mbar"><span>${n}</span><div class="barra"><i style="width:${Math.round(v/mx*100)}%"></i></div><b style="text-align:right">${money(v)}</b></div>`).join("")}</div>`}

let ultFer=null;
function pubFeria(){const h=dia(ahora()),n=ferias.filter(f=>f.fecha>=h).sort((a,b)=>a.fecha.localeCompare(b.fecha))[0],sig=n?n.fecha+"|"+n.nombre:"";if(ultFer===sig)return;ultFer=sig;store.save("publico",{id:"feria",nombre:n?n.nombre:"",fecha:n?n.fecha:"",t:Date.now()})}

// ================= CALCULADORA DE COSTO POR UNIDAD =================
function calcCosto(){
  const fila=(n="")=>`<div class="row cm" style="margin-top:6px"><input class="mN" placeholder="Material" value="${esc(n)}" style="flex:2"><input class="mP" type="number" inputmode="decimal" placeholder="Precio pack $"><input class="mU" type="number" inputmode="decimal" placeholder="Unid. del pack"><input class="mQ" type="number" inputmode="decimal" placeholder="Usa por unidad" value="1"></div>`;
  modal(`<h2>Costo por unidad</h2><p class="mut" style="margin:0 0 6px">Anota cada material: lo que pagaste por el pack, cuántas unidades trae y cuántas usa cada chapita.</p>
   <div id="cmF">${fila("Base de chapita (pack)")}${fila("Papel / impresión")}${fila("Imán o alfiler")}</div>
   <button class="btn g" id="cmMas" style="margin-top:8px">+ Material</button>
   <div class="row" style="margin-top:10px"><input id="cmG" type="number" inputmode="numeric" placeholder="Ganancia deseada %" value="100"></div>
   <div class="card" id="cmR" style="margin-top:10px"></div>
   <div class="row" style="margin-top:8px"><select id="cmP" style="flex:1"><option value="">Aplicar el costo a un producto…</option>${get("productos").map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join("")}</select><button class="btn s" id="cmA">Aplicar</button></div>
   <button class="btn g full" id="cmX" style="margin-top:10px">Cerrar</button>`);
  let costo=0;const calc=()=>{costo=0;$$(".cm").forEach(r=>{const p=+r.querySelector(".mP").value,u=+r.querySelector(".mU").value,q=+r.querySelector(".mQ").value;if(p>0&&u>0&&q>0)costo+=p/u*q});
    const g=+$("#cmG").value||0,pv=costo*(1+g/100),red=Math.ceil(pv/10)*10;
    $("#cmR").innerHTML=costo?`<div class="item"><span>Costo por unidad</span><b>${money(Math.round(costo))}</b></div><div class="item"><span>Precio sugerido</span><b>${money(red)}</b></div><div class="item"><span>Ganancia por unidad</span><b>${money(red-Math.round(costo))}</b></div>`:'<p class="mut" style="margin:0">Completa precio, unidades y uso de cada material.</p>'};
  const bind=()=>$$("#cmF input,#cmG").forEach(i=>i.oninput=calc);bind();calc();
  $("#cmMas").onclick=()=>{$("#cmF").insertAdjacentHTML("beforeend",fila());bind()};
  $("#cmA").onclick=()=>{const p=get("productos").find(x=>x.id===$("#cmP").value);if(!p||!costo)return toast("Elige un producto y completa los datos",true);guardaProd({...p,costo:Math.round(costo)});toast("Costo aplicado a "+p.nombre)};
  $("#cmX").onclick=cerrar}

const refresca=()=>{pintaCobrar();pintaAgenda();badges();pintaMetas()};
let ini=false;
return {comprobante:v=>{comprobante(v)},comprobanteWsp,ferias:()=>ferias,r:()=>{if(ini)refresca()},
  iniciar(){ini=true;if($("#pEtiq"))$("#pEtiq").onclick=etiquetas;if($("#pCalc"))$("#pCalc").onclick=calcCosto;store.listen("clientes",a=>{clientes=a;pintaCobrar()});
    store.listen("ajustes",a=>{cobroDatos=a.find(x=>x.id==="cobro")||{};metas=a.find(x=>x.id==="metas")||{};llenaCobro();pintaMetas()});store.listen("ferias",a=>{ferias=a;refresca();pubFeria()});
    store.listen("solicitudes",a=>{if(soInit)a.filter(s=>s.estado==="Nueva"&&!solic.some(x=>x.id===s.id)).forEach(s=>{toast("📩 Nueva solicitud de "+s.nombre);avisoLocal("Nueva solicitud: "+s.nombre,s.servicio+(s.cantidad?" ("+s.cantidad+" un.)":""))});solic=a;soInit=true;pintaSol()})}}
}
