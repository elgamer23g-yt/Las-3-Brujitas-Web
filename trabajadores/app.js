// FUNCIONALIDAD: ventas, stock, pedidos, gastos, resumen y almacenamiento. No contiene diseño.
import { firebaseConfig as FIREBASE } from "./config.js?v=26";
import { montaExtra } from "./extra.js?v=26";
import { montaMas } from "./mas.js?v=26";

const nul=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>"":nul,set:()=>true,apply:()=>nul});
const $=q=>document.querySelector(q)||(console.warn("Falta elemento",q),nul), $$=q=>[...document.querySelectorAll(q)];
const money=n=>"$"+Math.round(n||0).toLocaleString("es-CL");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const dia=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const CATS={"Papelería":"#8B6BC7","Bazar y feria":"#F59A23","Estampados":"#3E9B6E","Chapitas":"#E8588F","Otros":"#B9AEC9"};
const EMO={"Papelería":"📓","Bazar y feria":"🧺","Estampados":"👕","Chapitas":"🏷️","Otros":"✨"};
const tieneStock=p=>p.stock!==null&&p.stock!==undefined&&p.stock!=="";
// números que "suben" hasta su valor (animación liviana)
const numTo=(sel,val,fmt=money)=>{const el=$(sel);if(el===nul)return;const from=+el.dataset.v||0;el.dataset.v=val;
  if(from===val||matchMedia("(prefers-reduced-motion:reduce)").matches){el.textContent=fmt(val);return}
  const t0=performance.now();cancelAnimationFrame(el._r);
  const paso=t=>{const k=Math.min(1,(t-t0)/450),e=1-Math.pow(1-k,3);el.textContent=fmt(from+(val-from)*e);if(k<1)el._r=requestAnimationFrame(paso)};el._r=requestAnimationFrame(paso)};
let toastT;
const toast=(m,mal)=>{const t=$("#toast");t.textContent=m;t.classList.toggle("mal",!!mal);t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("on"),mal?7000:1800)};
const explica=e=>({"permission-denied":"Firebase no deja guardar: revisa las reglas de Firestore (permission-denied)","unavailable":"No se alcanza Firestore (unavailable). Menú ☰ → Probar conexión para ver la causa","unauthenticated":"La sesión se cerró, vuelve a entrar","failed-precondition":"Falta crear la base de datos Firestore"}[e.code]||("Error de Firebase: "+(e.code||e.message)));

// // ---------- almacenamiento: Firebase o local ----------
let store, auth = null, AU = null;
if (FIREBASE.apiKey) {
  const A = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
  const F = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
  AU = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
  const app = A.initializeApp(FIREBASE);
  // Long-polling: funciona aunque la red/navegador bloquee la conexión en tiempo real.
  // Cache local persistente: lo registrado sin internet queda en el teléfono y se envía solo.
  // Si tu base de Firestore NO se llama "(default)", agrega databaseId:"nombre" en config.js
  const DBID = FIREBASE.databaseId || "(default)";
  let db;
  try { db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }), experimentalForceLongPolling: true }, DBID); }
  catch (e) { console.warn("sin cache persistente", e); try { db = F.initializeFirestore(app, { experimentalForceLongPolling: true }, DBID); } catch (e2) { db = F.getFirestore(app, DBID); } }
  auth = AU.getAuth(app);
  await AU.setPersistence(auth, AU.browserLocalPersistence).catch(() => {});

  const pend={},cache={};
  const estadoNube=()=>{const off=Object.values(cache).some(Boolean),pe=Object.values(pend).some(Boolean);
    $("#estado").textContent=off?"⚠️ Sin conexión: se guarda en este teléfono":pe?"☁️ Enviando…":"☁️ En la nube ✓";
    $("#punto").className=off?"off":pe?"mid":"on"};
  store = {
    nombre: "☁️ En la nube",
    listen: (c, cb) => F.onSnapshot(
      F.collection(db, c), { includeMetadataChanges: true },
      s => { pend[c]=s.metadata.hasPendingWrites; cache[c]=s.metadata.fromCache; estadoNube(); cb(s.docs.map(d => ({ ...d.data(), id: d.id }))); },
      e => { console.error("Firestore listen error:", c, e); toast("No se puede leer «"+c+"»: "+explica(e), true); }
    ),
    // No esperan al servidor: la pantalla responde al tiro y, si Firebase rechaza, se avisa.
    save: (c, o) => { F.setDoc(F.doc(db, c, o.id), o, { merge: true }).catch(e => { console.error("save", c, e); toast(explica(e), true); }); return Promise.resolve(); },
    del: (c, id) => { F.deleteDoc(F.doc(db, c, id)).catch(e => { console.error("del", c, e); toast(explica(e), true); }); return Promise.resolve(); },
    prueba: async () => {
      // 1) Diagnóstico directo contra Google (sin pasar por la librería): dice exactamente qué falta.
      const id=FIREBASE.projectId, base="https://firestore.googleapis.com/v1/projects/"+id+"/databases/"+encodeURIComponent(DBID)+"/documents/diagnostico";
      let msg="", ok=false;
      try{
        const r=await fetch(base+"?key="+FIREBASE.apiKey+"&pageSize=1");
        let j={};try{j=await r.json()}catch(e){}
        const st=j.error?.status||"", tx=(j.error?.message||"");
        if(r.ok){ok=true;msg="✅ La base de datos Firestore existe y responde."}
        else if(st==="PERMISSION_DENIED"&&/has not been used|is disabled|SERVICE_DISABLED/i.test(tx+JSON.stringify(j))) msg="❌ La API de Cloud Firestore está desactivada en el proyecto «"+id+"».\n\nActívala aquí y espera 1-2 minutos:\nhttps://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project="+id;
        else if(r.status===404||st==="NOT_FOUND"||/does not exist/i.test(tx)) msg="❌ No existe una base Firestore llamada «"+DBID+"» en el proyecto «"+id+"».\n\nSi ves datos en Firebase, tu base tiene otro nombre: mira el ID arriba de la pestaña Datos y agrégalo en config.js como databaseId:\"nombre\". Si no tienes ninguna, créala con ID (default).";
        else if(st==="PERMISSION_DENIED") {ok=true;msg="✅ La base existe y responde. Las reglas piden iniciar sesión (normal)."}
        else if(r.status===400&&/API key/i.test(tx)) msg="❌ La apiKey de config.js no es válida: "+tx;
        else msg="⚠️ Google respondió "+r.status+" "+st+": "+tx;
      }catch(e){msg="❌ Este navegador/red no logra llegar a firestore.googleapis.com.\nProbables causas: wifi con filtro, antivirus, VPN, DNS bloqueando Google o modo ahorro de datos. Prueba con datos móviles u otro navegador."}
      // 2) Escritura real con tu sesión
      if(ok){
        const lim=(p,ms)=>Promise.race([p,new Promise((_,r)=>setTimeout(()=>r({code:"timeout"}),12000))]);
        try{await lim(F.setDoc(F.doc(db,"diagnostico","ping"),{t:Date.now(),quien:auth.currentUser?.email||""}));msg+="\n✅ Escribir con tu sesión: OK. Todo listo."}
        catch(e){msg+="\n❌ Escribir con tu sesión falló: "+(e.code==="timeout"?"sin respuesta":explica(e))+(e.code==="permission-denied"?"\n\nPublica las reglas de Firestore (Firestore → Reglas) con:\nallow read, write: if request.auth != null;":"")}
      }
      modal("<h2>Estado de la conexión</h2><p class='diag'>"+esc(msg).replace(/(https:\/\/\S+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>')+"</p><button class='btn g full' id='mNo'>Cerrar</button>");
      $("#mNo").onclick=cerrar;
    }
  };
} else {
  const subs = {}, rd = c => { try { return JSON.parse(localStorage.getItem("b_"+c)) || [] } catch (e) { return [] } };
  const emit = c => (subs[c] || []).forEach(f => f(rd(c)));
  store = { nombre: "Solo este teléfono",
    listen: (c, cb) => { (subs[c] = subs[c] || []).push(cb); cb(rd(c)) },
    save: async (c, o) => { const a = rd(c).filter(x => x.id !== o.id); a.push(o); localStorage.setItem("b_"+c, JSON.stringify(a)); emit(c) },
    del: async (c, id) => { localStorage.setItem("b_"+c, JSON.stringify(rd(c).filter(x => x.id !== id))); emit(c) },
    prueba: async () => toast("Modo local: no hay nube conectada", true) };
}
$("#estado").textContent = store.nombre;

// ---------- estado ----------
let prods=[],ventas=[],gastos=[],pedidos=[],cart={},rango=7,cat="Todas",editId=null;
const metaGet=()=>+localStorage.getItem("meta")||0;

// ---------- reloj local (liviano: se actualiza cada 15 s) ----------
const reloj=()=>{$("#hora").textContent=new Date().toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit",hour12:false});
  $("#fecha").textContent=new Date().toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"})};
reloj();setInterval(reloj,15000);

// ---------- navegación ----------
const abreMenu=()=>{$("#nav").classList.add("on");$("#scrim").classList.add("on")};
const cierraMenu=()=>{$("#nav").classList.remove("on");$("#scrim").classList.remove("on")};
$("#menuBtn").onclick=abreMenu;$("#scrim").onclick=cierraMenu;
$("#probar").onclick=()=>{cierraMenu();store.prueba()};
function ir(t){
  if(document.body.classList.contains("v")&&document.querySelector("#nav button[data-t="+t+"].solo-d"))t="vender";
  cierraMenu();
  try{localStorage.setItem("seccion",t)}catch(e){}
  $$("#nav button[data-t]").forEach(x=>x.classList.toggle("on",x.dataset.t===t));
  $$("section").forEach(s=>s.classList.toggle("on",s.id===t));
  barra();
}
$$("#nav button[data-t]").forEach(b=>b.onclick=()=>ir(b.dataset.t));

// ---------- vender ----------
function pintaCats(){
  const nombres=["Todas",...Object.keys(CATS)];
  $("#cats").innerHTML=nombres.map(c=>`<button class="${c===cat?"on":""}" data-c="${c}">${c}</button>`).join("");
  $$("#cats button").forEach(b=>b.onclick=()=>{cat=b.dataset.c;pintaCats();pintaBotones()});
}
function pintaBotones(){
  const q=$("#busca").value.trim().toLowerCase();
  const lista=prods.filter(p=>(cat==="Todas"||p.cat===cat)&&p.nombre.toLowerCase().includes(q));
  $("#vacio").hidden=prods.length>0;
  $("#botones").innerHTML=lista.map(p=>{
    const quedan=tieneStock(p)?`<em class="${p.stock<=3?"bajo":""}">${p.stock>0?"quedan "+p.stock:"agotado"}</em>`:"";
    return `<button class="prod" style="--c:${CATS[p.cat]||CATS.Otros}" data-id="${p.id}">${esc(p.nombre)}<small>${money(p.precio)}</small>${quedan}${cart[p.id]?`<b>${cart[p.id]}</b><u class="menos" aria-label="Quitar uno">−</u>`:""}</button>`}).join("");
  $$(".prod").forEach(b=>{
    b.onclick=e=>{const p=prods.find(x=>x.id===b.dataset.id);
      if(e.target.closest(".menos")){const i=p.id;if(cart[i]&&!--cart[i])delete cart[i];return pintaBotones()}
      if(tieneStock(p)&&(cart[p.id]||0)>=p.stock)return toast("Sin stock de "+p.nombre,true);
      cart[p.id]=(cart[p.id]||0)+1;pintaBotones()};
    b.oncontextmenu=e=>{e.preventDefault();const i=b.dataset.id;if(cart[i]&&!--cart[i])delete cart[i];pintaBotones()};
    let t;b.ontouchstart=()=>{t=setTimeout(()=>{const i=b.dataset.id;if(cart[i]&&!--cart[i])delete cart[i];pintaBotones();navigator.vibrate?.(30)},650)};
    b.ontouchend=b.ontouchmove=()=>clearTimeout(t);
  });
  barra();
}
const subtotal=()=>Object.entries(cart).reduce((s,[i,n])=>s+n*(prods.find(p=>p.id===i)?.precio||0),0);
function barra(){
  const hay=Object.keys(cart).length>0;
  numTo("#tot",subtotal());
  $("#lineas").textContent=Object.entries(cart).map(([i,n])=>n+"× "+(prods.find(p=>p.id===i)?.nombre||"")).join(" · ");
  $("#bar").hidden=!(hay&&$("#vender").classList.contains("on"));
}
$("#busca").oninput=pintaBotones;
$("#limpiar").onclick=()=>{cart={};pintaBotones()};

// ---------- cobrar: un toque por forma de pago ----------
const modal=h=>{$("#sheet").innerHTML=h;$("#modal").hidden=false};
const cerrar=()=>{$("#modal").hidden=true};
$("#modal").onclick=e=>{if(e.target.id==="modal")cerrar()};
const armaItems=()=>Object.entries(cart).map(([i,n])=>{const p=prods.find(x=>x.id===i);return p&&{pid:i,nombre:p.nombre,cat:p.cat||"Otros",n,precio:p.precio,costo:p.costo||0}}).filter(Boolean);
let ultima=null,snackT;
function snack(msg){$("#snackTxt").textContent=msg;$("#snack").hidden=false;clearTimeout(snackT);snackT=setTimeout(()=>$("#snack").hidden=true,8000)}
async function registrar(items,pago,desc){
  const sub=items.reduce((s,x)=>s+x.n*x.precio,0),d=Math.min(desc||0,sub),tot=sub-d,costo=items.reduce((s,x)=>s+x.n*x.costo,0);
  const venta={id:uid(),t:Date.now(),items,desc:d,total:tot,costo,pago},antes=[];
  await store.save("ventas",venta);
  for(const it of items){const p=prods.find(x=>x.id===it.pid);if(p&&tieneStock(p)){antes.push(p);await store.save("productos",{...p,stock:Math.max(0,p.stock-it.n)})}}
  cart={};pintaBotones();ultima={venta,antes};snack("✅ "+money(tot)+" · "+pago);
}
$("#snackBol").onclick=()=>{if(ultima)M.comprobante(ultima.venta)};
$("#deshacer").onclick=async()=>{if(!ultima)return;await store.del("ventas",ultima.venta.id);for(const p of ultima.antes)await store.save("productos",p);ultima=null;$("#snack").hidden=true;toast("Venta deshecha")};
$$("#bar [data-pago]").forEach(b=>b.onclick=()=>{const it=armaItems();if(it.length)registrar(it,b.dataset.pago,0)});
// opciones extra: descuento y vuelto
$("#mas").onclick=()=>{
  const items=armaItems();if(!items.length)return;
  const sub=items.reduce((s,x)=>s+x.n*x.precio,0);
  modal(`<h2>Descuento y vuelto</h2>${items.map(i=>`<div class="lin"><span>${i.n}× ${esc(i.nombre)}</span><b>${money(i.n*i.precio)}</b></div>`).join("")}
    <label>Descuento ($)</label><input id="mDes" type="number" inputmode="numeric" placeholder="0">
    <label>Forma de pago</label><select id="mPago"><option>Efectivo</option><option>Débito</option><option>Transferencia</option></select>
    <div id="mRec"><label>Paga con ($)</label><input id="mRecIn" type="number" inputmode="numeric" placeholder="Monto recibido"></div>
    <div class="big" id="mTot"></div><div class="vuelto" id="mVuelto"></div>
    <div class="row" style="margin-top:12px"><button class="btn s" id="mNo" style="flex:1">Cancelar</button><button class="btn g" id="mOk" style="flex:2">Confirmar venta</button></div>
    <button class="btn s full" id="mCot" style="margin-top:10px">Hacer una cotización con esto</button>`);
  const calc=()=>{const d=Math.min(+$("#mDes").value||0,sub),tot=sub-d,ef=$("#mPago").value==="Efectivo";
    $("#mRec").hidden=!ef;$("#mTot").textContent="Total "+money(tot);
    const r=+$("#mRecIn").value||0;$("#mVuelto").textContent=ef&&r?(r>=tot?"Vuelto: "+money(r-tot):"Faltan "+money(tot-r)):"";return d};
  ["#mDes","#mRecIn"].forEach(x=>$(x).oninput=calc);$("#mPago").onchange=calc;calc();
  $("#mNo").onclick=cerrar;
  $("#mCot").onclick=()=>{cot=items.map(i=>({pid:i.pid,desc:i.nombre,n:i.n,precio:i.precio}));sinNum();cerrar();pintaCot();ir("cotizar")};
  $("#mOk").onclick=async()=>{const d=calc(),pago=$("#mPago").value;cerrar();await registrar(items,pago,d)};
};

// ---------- hoy ----------
function pintaHoy(){
  const hoy=ventas.filter(v=>dia(v.t)===dia(Date.now())),tot=hoy.reduce((s,v)=>s+v.total,0),meta=metaGet();
  numTo("#hTot",tot);numTo("#hGan",hoy.reduce((s,v)=>s+v.total-v.costo,0));$("#hN").textContent=hoy.length;
  $("#metaTxt").textContent=meta?`${money(tot)} de ${money(meta)}${tot>=meta?" 🎉":""}`:"Sin meta";
  $("#progBar").style.width=meta?Math.min(100,tot/meta*100)+"%":"0";
  const bajos=prods.filter(p=>tieneStock(p)&&p.stock<=3);
  $("#alertas").innerHTML=bajos.length?`<div class="alerta">⚠️ Poco stock: ${bajos.map(p=>esc(p.nombre)+" ("+p.stock+")").join(", ")}</div>`:"";
  $("#hLista").innerHTML=hoy.map(v=>`<div class="card item"><div><b>${new Date(v.t).toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit"})}</b> · ${esc(v.pago)}${v.desc?` · desc. ${money(v.desc)}`:""}<br><small>${v.items.map(i=>i.n+"× "+esc(i.nombre)).join(", ")}</small></div><div><b>${money(v.total)}</b> <button class="btn s mini" data-vb="${v.id}" title="Comprobante">🧾</button> <button class="btn r" data-del="${v.id}">✕</button></div></div>`).join("")||"<p style='text-align:center;color:#7b6f90'>Sin ventas hoy todavía.</p>";
  $$("[data-vb]").forEach(b=>b.onclick=()=>M.comprobante(ventas.find(x=>x.id===b.dataset.vb)));
  $$("[data-del]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta venta?"))store.del("ventas",b.dataset.del)});
}
$("#metaOk").onclick=()=>{localStorage.setItem("meta",+$("#metaIn").value||0);$("#metaIn").value="";pintaHoy();toast("Meta guardada")};

// ---------- pedidos personalizados ----------
const COD=()=>{const al="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";return Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>al[x%al.length]).join("")};
const baseWeb=()=>location.origin+location.pathname.replace(/trabajadores\/.*$/,"");
const asig=new Set(),segSig={};
function sincSeg(){for(const p of pedidos){if(!p.codigo){if(asig.has(p.id))continue;asig.add(p.id);p.codigo=COD();store.save("pedidos",{...p});continue}
  const sig=p.estado+"|"+(p.entrega||"");if(segSig[p.codigo]!==sig){segSig[p.codigo]=sig;store.save("seguimiento",{id:p.codigo,estado:p.estado,entrega:p.entrega||"",t:Date.now()})}}}
function pintaPedidos(){
  const pend=pedidos.filter(p=>p.estado!=="Entregado").length;
  $("#bPed").textContent=pend;$("#bPed").hidden=!pend;$("#bMenu").textContent=pend;$("#bMenu").hidden=!pend;
  const orden=[...pedidos].sort((a,b)=>(a.estado==="Entregado")-(b.estado==="Entregado")||(a.entrega||"9").localeCompare(b.entrega||"9"));
  $("#qLista").innerHTML=orden.map(p=>{
    const tarde=p.estado!=="Entregado"&&p.entrega&&p.entrega<dia(Date.now());
    return `<div class="card ${tarde?"atraso":""}"><div class="item"><div><b>${esc(p.cliente)}</b> — ${esc(p.detalle)}<br><small>Total ${money(p.total)} · Abono ${money(p.abono)} · <b>Saldo ${money(p.total-p.abono)}</b>${p.entrega?" · Entrega "+p.entrega.split("-").reverse().join("/"):""}${tarde?" · ¡atrasado!":""}${p.codigo?" · Código <b>"+p.codigo+"</b>":""}</small></div><div style="display:flex;flex-direction:column;gap:6px"><button class="btn r" data-qd="${p.id}">✕</button><button class="btn s mini" data-qr="${p.id}">Recibo</button><button class="btn s mini" data-qs="${p.id}">Seguimiento</button></div></div>
    <div class="chips est row" style="margin-bottom:0">${["Pendiente","Listo","Entregado"].map(e=>`<button class="${p.estado===e?"on":""}" data-qe="${p.id}|${e}">${e}</button>`).join("")}</div></div>`}).join("")||"<p style='text-align:center;color:#7b6f90'>Sin pedidos todavía.</p>";
  $$("[data-qe]").forEach(b=>b.onclick=()=>{const [id,e]=b.dataset.qe.split("|");store.save("pedidos",{...pedidos.find(x=>x.id===id),estado:e})});
  $$("[data-qd]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar pedido?")){const p=pedidos.find(x=>x.id===b.dataset.qd);if(p&&p.codigo)store.del("seguimiento",p.codigo);store.del("pedidos",b.dataset.qd)}});
  $$("[data-qs]").forEach(b=>b.onclick=()=>{const p=pedidos.find(x=>x.id===b.dataset.qs);if(!p.codigo)return toast("Espera un segundo y reintenta",true);const u=baseWeb()+"seguimiento/?pedido="+p.codigo,t="Hola "+p.cliente+"! Puedes ver el estado de tu pedido en Las Tres Brujitas aquí: "+u+" (código "+p.codigo+")";window.open("https://wa.me/?text="+encodeURIComponent(t),"_blank");navigator.clipboard?.writeText(u).catch(()=>{})});
  sincSeg();
  $$("[data-qr]").forEach(b=>b.onclick=()=>{const p=pedidos.find(x=>x.id===b.dataset.qr);X.reciboDe({nombre:p.cliente,monto:p.abono||p.total,concepto:p.detalle})});
}
$("#qAdd").onclick=async()=>{const c=$("#qCli").value.trim(),d=$("#qDet").value.trim();if(!c||!d)return toast("Falta cliente o detalle",true);
  await store.save("pedidos",{id:uid(),codigo:COD(),t:Date.now(),cliente:c,detalle:d,total:+$("#qTot").value||0,abono:+$("#qAbo").value||0,entrega:$("#qFec").value,estado:"Pendiente"});
  ["#qCli","#qDet","#qTot","#qAbo","#qFec"].forEach(s=>$(s).value="");toast("Pedido guardado")};

// ---------- gastos ----------
function pintaGastos(){
  const mes=Date.now(),m0=dia(mes).slice(0,7);
  $("#gMes").textContent=money(gastos.filter(g=>dia(g.t).slice(0,7)===m0).reduce((s,g)=>s+g.monto,0));
  $("#gHoy").textContent=money(gastos.filter(g=>dia(g.t)===dia(mes)).reduce((s,g)=>s+g.monto,0));
  $("#gLista").innerHTML=gastos.slice(0,60).map(g=>`<div class="card item"><div><b>${esc(g.concepto)}</b><br><small>${dia(g.t).split("-").reverse().join("/")}</small></div><div><b>${money(g.monto)}</b> <button class="btn r" data-gd="${g.id}">✕</button></div></div>`).join("")||"<p style='text-align:center;color:#7b6f90'>Sin gastos registrados.</p>";
  $$("[data-gd]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar gasto?"))store.del("gastos",b.dataset.gd)});
}
$("#gAdd").onclick=async()=>{const c=$("#gCon").value.trim(),m=+$("#gMon").value;if(!c||!m)return toast("Falta concepto o monto",true);
  await store.save("gastos",{id:uid(),t:Date.now(),concepto:c,monto:m});$("#gCon").value=$("#gMon").value="";toast("Gasto guardado")};

// ---------- resumen ----------
const desde=()=>rango?Date.now()-rango*864e5:0;
function tabla(id,cab,filas){$(id).innerHTML=`<tr>${cab.map((c,i)=>`<th class="${i?"n":""}">${c}</th>`).join("")}</tr>`+filas.map(f=>`<tr>${f.map((c,i)=>`<td class="${i?"n":""}">${c}</td>`).join("")}</tr>`).join("")}
function pintaResumen(){
  const v=ventas.filter(x=>x.t>=desde()),g=gastos.filter(x=>x.t>=desde());
  const tot=v.reduce((s,x)=>s+x.total,0),gan=v.reduce((s,x)=>s+x.total-x.costo,0),gas=g.reduce((s,x)=>s+x.monto,0);
  numTo("#rTot",tot);$("#rN").textContent=v.length;numTo("#rGas",gas);
  const P={},C={},D={},G={};
  v.forEach(x=>{x.items.forEach(i=>{const p=P[i.nombre]=P[i.nombre]||{n:0,m:0,g:0};p.n+=i.n;p.m+=i.n*i.precio;p.g+=i.n*(i.precio-i.costo);
      const c=C[i.cat||"Otros"]=C[i.cat||"Otros"]||{n:0,m:0};c.n+=i.n;c.m+=i.n*i.precio});
    D[dia(x.t)]=(D[dia(x.t)]||0)+x.total;G[x.pago]=(G[x.pago]||0)+x.total});
  tabla("#rProd",["Producto","Un.","Vendido","Ganancia"],Object.entries(P).sort((a,b)=>b[1].m-a[1].m).map(([k,p])=>[esc(k),p.n,money(p.m),money(p.g)]));
  tabla("#rCat",["Categoría","Un.","Vendido"],Object.entries(C).sort((a,b)=>b[1].m-a[1].m).map(([k,c])=>[esc(k),c.n,money(c.m)]));
  tabla("#rPago",["Pago","Total"],Object.entries(G).map(([k,m])=>[k,money(m)]));
  // gráfico por día (máx. 30 días)
  const n=rango||30,dias=[...Array(n)].map((_,i)=>dia(Date.now()-(n-1-i)*864e5)),max=Math.max(1,...dias.map(d=>D[d]||0));
  $("#grafico").innerHTML=dias.map((d,i)=>`<div title="${d}: ${money(D[d]||0)}"><i style="height:${(D[d]||0)/max*130}px"></i><small>${n<=7||i%5===0?d.slice(8)+"/"+d.slice(5,7):""}</small></div>`).join("");
}
$$("#rango button").forEach(b=>b.onclick=()=>{rango=+b.dataset.r;$$("#rango button").forEach(x=>x.classList.toggle("on",x===b));pintaResumen()});
$("#csv").onclick=()=>{const L=[["fecha","hora","pago","producto","categoria","cantidad","precio","costo","descuento_venta"]];
  ventas.filter(v=>v.t>=desde()).forEach(v=>v.items.forEach(i=>L.push([dia(v.t),new Date(v.t).toLocaleTimeString("es-CL"),v.pago,i.nombre,i.cat||"",i.n,i.precio,i.costo,v.desc||0])));
  const b=new Blob(["\ufeff"+L.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(";")).join("\n")],{type:"text/csv"});
  const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="ventas-brujitas.csv";a.click()};

// ---------- productos ----------
$("#pcat").innerHTML=Object.keys(CATS).map(c=>`<option>${c}</option>`).join("");
function pintaProds(){
  $("#pLista").innerHTML=prods.map(p=>`<div class="card item" style="border-left:8px solid ${CATS[p.cat]||CATS.Otros}"><div><b>${esc(p.nombre)}</b><br><small>${esc(p.cat||"Otros")} · Precio ${money(p.precio)} · Costo ${money(p.costo)}${tieneStock(p)?" · Stock "+p.stock:""}${p.codigo?" · ▮ "+esc(p.codigo):""}<br><b style="color:var(--ver)">${p.costo?`Ganancia ${money(p.precio-p.costo)} por unidad (${Math.round((p.precio-p.costo)/p.precio*100)}%)`:"Ganancia: falta ingresar el costo"}</b></small></div><div class="row"><button class="btn s" data-ed="${p.id}">Editar</button><button class="btn r" data-bp="${p.id}">✕</button></div></div>`).join("");
  $$("[data-bp]").forEach(b=>b.onclick=()=>{if(confirm("¿Quitar producto? Las ventas pasadas se mantienen."))store.del("productos",b.dataset.bp)});
  $$("[data-ed]").forEach(b=>b.onclick=()=>{const p=prods.find(x=>x.id===b.dataset.ed);editId=p.id;
    $("#pn").value=p.nombre;$("#pp").value=p.precio;$("#pc").value=p.costo||"";$("#ps").value=tieneStock(p)?p.stock:"";$("#pcat").value=p.cat||"Otros";$("#pcod").value=p.codigo||"";
    $("#pTit").textContent="Editar producto";$("#pa").textContent="Guardar cambios";$("#pcancel").hidden=false;scrollTo({top:0,behavior:"smooth"})});
}
function limpiaForm(){editId=null;["#pn","#pp","#pc","#ps","#pcod"].forEach(s=>$(s).value="");$("#pTit").textContent="Nuevo producto";$("#pa").textContent="Agregar";$("#pcancel").hidden=true}
$("#pcancel").onclick=limpiaForm;
$("#pa").onclick=async()=>{const n=$("#pn").value.trim(),p=+$("#pp").value;if(!n||!p)return toast("Falta nombre o precio",true);
  const s=$("#ps").value;
  await store.save("productos",{id:editId||uid(),nombre:n,precio:p,costo:+$("#pc").value||0,cat:$("#pcat").value,stock:s===""?null:+s,codigo:$("#pcod").value.trim()});
  toast(editId?"Producto actualizado":"Producto agregado");limpiaForm()};

// ---------- cotización ----------
let cot=[];
const lsG=k=>{try{return localStorage.getItem(k)||""}catch(e){return""}};
const fecha=t=>t.toLocaleDateString("es-CL");
function totalesCot(){const sub=cot.reduce((s,l)=>s+l.n*l.precio,0),d=Math.min(+$("#cDes").value||0,sub);return {sub,d,tot:sub-d}}
function pintaCotSel(){$("#cSel").innerHTML=prods.map(p=>`<option value="${p.id}">${esc(p.nombre)} — ${money(p.precio)}</option>`).join("")||"<option value=''>Sin productos</option>"}
function pintaCot(){
  const {tot}=totalesCot();
  $("#cLineas").innerHTML=cot.map((l,i)=>`<div class="card item"><div style="flex:1"><b>${esc(l.desc)}</b><div class="row" style="margin-top:6px"><input type="number" inputmode="numeric" value="${l.n}" data-cn="${i}" style="max-width:80px;flex:none" aria-label="Cantidad"><span>×</span><input type="number" inputmode="numeric" value="${l.precio}" data-cp="${i}" style="max-width:120px;flex:none" aria-label="Precio unitario"></div></div><div style="text-align:right"><b>${money(l.n*l.precio)}</b><br><button class="btn r" data-cd="${i}" style="margin-top:6px">✕</button></div></div>`).join("")||"<p class='mut' style='text-align:center;padding:14px'>Agrega productos o ítems a medida para armar la cotización.</p>";
  numTo("#cTot",tot);
  $$("[data-cn]").forEach(x=>x.onchange=()=>{cot[+x.dataset.cn].n=Math.max(1,+x.value||1);pintaCot()});
  $$("[data-cp]").forEach(x=>x.onchange=()=>{cot[+x.dataset.cp].precio=Math.max(0,+x.value||0);pintaCot()});
  $$("[data-cd]").forEach(x=>x.onclick=()=>{cot.splice(+x.dataset.cd,1);pintaCot()});
}
$("#cDes").oninput=pintaCot;
let empresa={},empAbierto=false;
const camposE={rut:"#eRut",giro:"#eGiro",tel:"#eTel",mail:"#eMail",ig:"#eIg",dir:"#eDir"};
let eT;Object.values(camposE).forEach(q=>$(q).oninput=()=>{clearTimeout(eT);eT=setTimeout(()=>{const o={id:"empresa"};for(const k in camposE)o[k]=$(camposE[k]).value.trim();store.save("ajustes",o)},700)});
let cotNum=null,cotId=null,cotT=null,cotizaciones=[],regFiltro="Todas";
const sinNum=()=>{cotNum=null;cotId=null;cotT=null;$("#cEdit").hidden=true};
const nuevoNum=()=>{const y=new Date().getFullYear();
  const usados=cotizaciones.map(q=>q.num||"").filter(n=>n.startsWith(y+"-")).map(n=>+n.split("-")[1]||0);
  const n=Math.max(0,+lsG("cotSeq"+y)||0,...usados)+1;try{localStorage.setItem("cotSeq"+y,n)}catch(e){}return y+"-"+String(n).padStart(3,"0")};
$("#cAddP").onclick=()=>{const p=prods.find(x=>x.id===$("#cSel").value);if(!p)return toast("Elige un producto",true);const n=Math.max(1,+$("#cQty").value||1);
  const l=cot.find(x=>x.pid===p.id);if(l)l.n+=n;else cot.push({pid:p.id,desc:p.nombre,n,precio:p.precio});$("#cQty").value=1;pintaCot()};
$("#cAddL").onclick=()=>{const d=$("#cDesc").value.trim(),pr=+$("#cLp").value;if(!d||!pr)return toast("Falta descripción o precio",true);
  cot.push({desc:d,n:Math.max(1,+$("#cLn").value||1),precio:pr});$("#cDesc").value=$("#cLp").value="";$("#cLn").value=1;pintaCot()};
const vaciaCot=()=>{cot=[];sinNum();["#cCli","#cRut","#cTelC","#cMailC","#cDirC","#cNot","#cDes"].forEach(q=>$(q).value="");$("#cVal").value=7;pintaCot()};
$("#cLimpia").onclick=()=>{if(cot.length&&!confirm("¿Vaciar la cotización?"))return;vaciaCot()};

// lee el formulario como un objeto de cotización
function leeForm(){const {sub,d,tot}=totalesCot();
  return {cliente:$("#cCli").value.trim(),rut:$("#cRut").value.trim(),tel:$("#cTelC").value.trim(),mail:$("#cMailC").value.trim(),dir:$("#cDirC").value.trim(),
    validez:+$("#cVal").value||7,notas:$("#cNot").value.trim(),desc:d,sub,total:tot,lineas:cot.map(l=>({...l}))}}
// guarda (o actualiza) la cotización en el registro; asigna el N° la primera vez
function guardaCot(){
  if(!cotNum)cotNum=nuevoNum();
  if(!cotId){cotId=uid();cotT=Date.now()}
  const previa=cotizaciones.find(x=>x.id===cotId);
  const q={...leeForm(),id:cotId,num:cotNum,t:cotT,estado:previa?.estado||"Pendiente"};
  store.save("cotizaciones",q);X.clienteAuto(q);
  const e=$("#cEdit");e.textContent="Cotización N° "+cotNum+" guardada en el registro. Los cambios se guardan al imprimir, enviar o tocar Guardar.";e.hidden=false;
  return q}

// ---- documento imprimible genérico (cotización, orden de compra, contratos, recibos) ----
const lin=a=>a.filter(Boolean).join(" · ");
const BANDA='<div class="cz-band"><i style="background:#4A2C7A"></i><i style="background:#F59A23"></i><i style="background:#3E9B6E"></i><i style="background:#8B6BC7"></i><i style="background:#E8588F"></i></div>';
const bloque=(lab,nom,datos,cls="")=>`<div class="cz-cliente ${cls}"><span class="cz-lab">${esc(lab)}</span><p class="cz-nom">${esc(nom||"—")}</p>${datos.filter(Boolean).map(t=>`<p class="cz-dat">${esc(t)}</p>`).join("")}</div>`;
const datosEmisor=()=>[lin([empresa.rut&&"RUT "+empresa.rut,empresa.giro]),lin([empresa.tel&&"Tel. "+empresa.tel,empresa.mail]),lin([empresa.ig,empresa.dir])].filter(Boolean);
const bloqueEmisor=(lab="Emitido por")=>bloque(lab,"Las Tres Brujitas SpA",datosEmisor(),"cz-yo");
const PIE="Las Tres Brujitas SpA · Bazar, papelería, estampados y chapitas personalizadas";
function docHTML({titulo,meta=[],cuerpo,pie}){
  return BANDA+`<table class="wz"><thead><tr><td><div class="sp"></div></td></tr></thead><tbody><tr><td><div class="cz-top"><div class="cz-emisor"><img src="../assets/logo-horizontal-color-claro.svg" alt="Las Tres Brujitas"></div><div class="cz-num"><h1>${esc(titulo)}</h1>${meta.map(m=>`<p>${esc(m)}</p>`).join("")}</div></div>${cuerpo}<p class="cz-pie">${pie??PIE}</p></td></tr></tbody><tfoot><tr><td><div class="sp"></div></td></tr></tfoot></table>`}
const tablaDoc=(lineas,labPrecio="Precio unit.")=>`<table class="cz-t"><thead><tr><th>Descripción</th><th class="n">Cant.</th><th class="n">${labPrecio}</th><th class="n">Subtotal</th></tr></thead><tbody>${lineas.map(l=>`<tr><td>${esc(l.desc)}</td><td class="n">${l.n}</td><td class="n">${money(l.precio)}</td><td class="n">${money(l.n*l.precio)}</td></tr>`).join("")}</tbody></table>`;
const sumasDoc=q=>`<div class="cz-sum">${q.desc?`<p>Subtotal: ${money(q.sub)}</p><p>Descuento: −${money(q.desc)}</p>`:""}<p class="cz-total">TOTAL: ${money(q.total)}</p></div>`;
const notasDoc=(t,lab="Notas")=>t?`<p class="cz-not"><b>${lab}:</b> ${esc(t)}</p>`:"";
const cargaH2P=()=>window.html2pdf?Promise.resolve():new Promise((ok,mal)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";s.onload=ok;s.onerror=()=>mal(new Error("html2pdf"));document.head.appendChild(s)});
const esperaImgs=async el=>{const imgs=[...el.querySelectorAll("img")];await Promise.race([Promise.all(imgs.map(i=>i.complete&&i.naturalWidth?1:new Promise(r=>{i.onload=i.onerror=r}))),new Promise(r=>setTimeout(r,2500))]);try{await document.fonts.ready}catch(e){}};
// los SVG sin tamaño propio salen mal en la captura: se convierten a PNG antes
const rasteriza=async el=>{for(const i of el.querySelectorAll('img[src$=".svg"]')){try{const im=new Image();im.src=i.src;await im.decode();const r=(im.naturalHeight||130)/(im.naturalWidth||540)||.24,W=1200,c=document.createElement("canvas");c.width=W;c.height=Math.round(W*r);c.getContext("2d").drawImage(im,0,0,c.width,c.height);i.src=c.toDataURL("image/png")}catch(e){console.warn("logo",e)}}};
// genera y DESCARGA el PDF (si falla la librería, abre el diálogo de impresión)
async function imprimeHTML(html,nombre){
  const limpio=String(nombre||"Documento").replace(/[\\/:*?"<>|]/g,"").trim();
  $("#cotiz").innerHTML=html;
  const caja=document.createElement("div");caja.style.cssText="position:fixed;left:-12000px;top:0;width:210mm";
  const w=document.createElement("div");w.id="cotiz";w.className="capt";w.innerHTML=html;caja.appendChild(w);document.body.appendChild(caja);
  toast("Generando PDF…");
  try{
    await cargaH2P();await esperaImgs(w);await rasteriza(w);
    await html2pdf().set({margin:0,filename:limpio+".pdf",image:{type:"jpeg",quality:.96},html2canvas:{scale:2,useCORS:true,backgroundColor:"#fff",scrollX:0,scrollY:0,windowWidth:794},
      jsPDF:{unit:"mm",format:"a4",orientation:"portrait"},pagebreak:{mode:["css","legacy"],avoid:["tr",".cz-firmas",".cz-partes",".cz-sum",".cz-not","h3.cz-cat",".cat-item",".cat-hd"]}}).from(w).save();
    toast("PDF descargado ✅");
  }catch(e){
    console.error(e);toast("No pude crear el PDF; abro la impresión",true);
    const t0=document.title;document.title=limpio;addEventListener("afterprint",()=>{document.title=t0},{once:true});setTimeout(()=>print(),200);
  }finally{caja.remove()}}
function armaDoc(q){
  const val=new Date(q.t+(q.validez||7)*864e5);
  return docHTML({titulo:"COTIZACIÓN",meta:["N° "+q.num,"Fecha: "+fecha(new Date(q.t)),"Válida hasta: "+fecha(val)],
    cuerpo:`<div class="cz-partes">${bloque("Cotizado a",q.cliente,[lin([q.rut&&"RUT "+q.rut,q.tel&&"Tel. "+q.tel]),lin([q.mail,q.dir])])}${bloqueEmisor()}</div>`+tablaDoc(q.lineas)+sumasDoc(q)+notasDoc(q.notas),
    pie:PIE+"<br>Los precios pueden variar pasada la fecha de validez."})}
const imprime=q=>imprimeHTML(armaDoc(q),"Cotización "+q.num+(q.cliente?" - "+q.cliente:""));
$("#cPrint").onclick=()=>{if(!cot.length)return toast("Agrega al menos un ítem",true);imprime(guardaCot())};
$("#cGuarda").onclick=()=>{if(!cot.length)return toast("Agrega al menos un ítem",true);const q=guardaCot();toast("Guardada: N° "+q.num)};
$("#cWsp").onclick=()=>{if(!cot.length)return toast("Agrega al menos un ítem",true);const q=guardaCot(),val=new Date(q.t+q.validez*864e5);
  const txt=`*Cotización ${q.num} · Las Tres Brujitas*\n${q.cliente?"Cliente: "+q.cliente+"\n":""}\n`+q.lineas.map(l=>`• ${l.n}× ${l.desc}: ${money(l.n*l.precio)}`).join("\n")+`\n\n*Total: ${money(q.total)}*\nVálida hasta el ${fecha(val)}`+(q.notas?"\n"+q.notas:"");
  window.open("https://wa.me/?text="+encodeURIComponent(txt),"_blank")};

// ---- registro de cotizaciones ----
const verCot=t=>{$$("#cTabs button").forEach(b=>b.classList.toggle("on",b.dataset.ct===t));$("#cNueva").hidden=t!=="nueva";$("#cReg").hidden=t!=="reg"};
$$("#cTabs button").forEach(b=>b.onclick=()=>verCot(b.dataset.ct));
$$("#cFiltro button").forEach(b=>b.onclick=()=>{regFiltro=b.dataset.cf;$$("#cFiltro button").forEach(x=>x.classList.toggle("on",x===b));pintaReg()});
const cargaCot=(q,duplicar)=>{cot=q.lineas.map(l=>({...l}));
  $("#cCli").value=q.cliente||"";$("#cRut").value=q.rut||"";$("#cTelC").value=q.tel||"";$("#cMailC").value=q.mail||"";$("#cDirC").value=q.dir||"";
  $("#cVal").value=q.validez||7;$("#cNot").value=q.notas||"";$("#cDes").value=q.desc||"";
  if(duplicar)sinNum();else{cotNum=q.num;cotId=q.id;cotT=q.t;const e=$("#cEdit");e.textContent="Editando la cotización N° "+q.num;e.hidden=false}
  pintaCot();verCot("nueva");scrollTo({top:0})};
function pintaReg(){
  const n=cotizaciones.length;$("#cCount").textContent=n;$("#cCount").hidden=!n;
  const suma=e=>cotizaciones.filter(q=>q.estado===e).reduce((s,q)=>s+q.total,0),cuenta=e=>cotizaciones.filter(q=>q.estado===e).length;
  numTo("#kPend",suma("Pendiente"));numTo("#kAcep",suma("Aceptada"));
  $("#kPendT").textContent="Pendientes ("+cuenta("Pendiente")+")";$("#kAcepT").textContent="Aceptadas ("+cuenta("Aceptada")+")";
  const lista=[...cotizaciones].sort((a,b)=>b.t-a.t).filter(q=>regFiltro==="Todas"||q.estado===regFiltro);
  const cls={Pendiente:"ep",Aceptada:"ea",Rechazada:"er"};
  $("#cLista").innerHTML=lista.map(q=>`<div class="card"><div class="item"><div><b>N° ${esc(q.num)}</b> · ${esc(q.cliente||"Sin cliente")}<br><small>${fecha(new Date(q.t))} · válida hasta ${fecha(new Date(q.t+(q.validez||7)*864e5))} · ${q.lineas.length} ítem${q.lineas.length===1?"":"s"}</small></div><b class="ctotq">${money(q.total)}</b></div>
    <div class="chips est row" style="margin:10px 0 8px">${["Pendiente","Aceptada","Rechazada"].map(e=>`<button class="${cls[e]} ${q.estado===e?"on":""}" data-re="${q.id}|${e}">${e}</button>`).join("")}</div>
    <div class="row"><button class="btn s mini" data-ra="${q.id}">Abrir</button><button class="btn s mini" data-rp="${q.id}">PDF</button><button class="btn s mini" data-rd="${q.id}">Duplicar</button><button class="btn s mini" data-rr="${q.id}">Recibo</button><button class="btn r" data-rx="${q.id}" style="margin-left:auto">✕</button></div></div>`).join("")
    ||"<p class='mut' style='text-align:center;padding:24px 0'>Aún no hay cotizaciones"+(regFiltro==="Todas"?" guardadas.":" con ese estado.")+"</p>";
  const get=id=>cotizaciones.find(x=>x.id===id);
  $$("[data-re]").forEach(b=>b.onclick=()=>{const [id,e]=b.dataset.re.split("|");{const q=get(id);store.save("cotizaciones",{...q,estado:e});if(e==="Aceptada")X.aceptada({...q,estado:e})}});
  $$("[data-ra]").forEach(b=>b.onclick=()=>cargaCot(get(b.dataset.ra),false));
  $$("[data-rd]").forEach(b=>b.onclick=()=>{cargaCot(get(b.dataset.rd),true);toast("Copia lista para editar")});
  $$("[data-rp]").forEach(b=>b.onclick=()=>imprime(get(b.dataset.rp)));
  $$("[data-rr]").forEach(b=>b.onclick=()=>{const q=get(b.dataset.rr);X.reciboDe({nombre:q.cliente,rut:q.rut,monto:q.total,concepto:"Cotización N° "+q.num})});
  $$("[data-rx]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta cotización del registro?")){if(cotId===b.dataset.rx)sinNum();store.del("cotizaciones",b.dataset.rx)}});
}
pintaCot();

// cotizar para un cliente de la libreta
const cotizarA=c=>{vaciaCot();$("#cCli").value=c.nombre||"";$("#cRut").value=c.rut||"";$("#cTelC").value=c.tel||"";$("#cMailC").value=c.mail||"";$("#cDirC").value=c.dir||"";verCot("nueva");ir("cotizar");scrollTo({top:0})};
const X=montaExtra({store,auth,AU,$,$$,money,uid,dia,esc,toast,numTo,modal,cerrar,ir,fecha,lsG,lin,bloque,bloqueEmisor,docHTML,tablaDoc,sumasDoc,notasDoc,imprimeHTML,cotizarA,
  empresa:()=>empresa,get:n=>({productos:prods,ventas,gastos,pedidos,cotizaciones,ferias:M.ferias()})[n]||[],setPedido:o=>store.save("pedidos",o),guardaProd:p=>store.save("productos",p),PIE});

const M=montaMas({BANDA,bloqueEmisor,tablaDoc,sumasDoc,store,cotizarA,empresa:()=>empresa,$,$$,money,uid,dia,esc,toast,numTo,modal,cerrar,ir,fecha,lin,docHTML,imprimeHTML,PIE,CATS,
  get:n=>({productos:prods,ventas,gastos,pedidos,cotizaciones})[n]||[],total:()=>armaItems().reduce((s,x)=>s+x.n*x.precio,0),registraTransfer:()=>{const it=armaItems();if(it.length)return registrar(it,"Transferencia",0)},agregaCarro:id=>{cart[id]=(cart[id]||0)+1;pintaBotones()},cartN:id=>cart[id]||0,editId:()=>editId,guardaProd:p=>store.save("productos",p)});

// ---------- inicio (con acceso si hay Firebase) ----------
let iniciado=false;
function iniciar(){
  if(iniciado)return;iniciado=true;X.iniciar();M.iniciar();
  store.listen("productos",a=>{prods=a.sort((x,y)=>x.nombre.localeCompare(y.nombre));pintaProds();pintaBotones();pintaHoy();pintaCotSel();X.r();M.r()});
  store.listen("ventas",a=>{ventas=a.sort((x,y)=>y.t-x.t);pintaHoy();pintaResumen();X.r();M.r()});
  store.listen("gastos",a=>{gastos=a.sort((x,y)=>y.t-x.t);pintaGastos();pintaResumen();X.r();M.r()});
  store.listen("pedidos",a=>{pedidos=a;pintaPedidos();X.r();M.r()});
  store.listen("cotizaciones",a=>{cotizaciones=a;pintaReg();X.r();M.r()});
  store.listen("ajustes",a=>{empresa=a.find(x=>x.id==="empresa")||{};for(const k in camposE){const el=$(camposE[k]);if(document.activeElement!==el)el.value=empresa[k]||""}
    const res=[empresa.tel,empresa.mail].filter(Boolean).join(" · ");$("#empResumen").textContent=res||"Toca para completar";
    if(!empAbierto){empAbierto=true;$("#empBox").open=!(empresa.tel||empresa.mail||empresa.ig||empresa.dir)}});
}
pintaCats();
// el logo lleva al inicio; al recargar se vuelve a la sección en la que estabas
$(".logo-link").onclick=e=>{e.preventDefault();ir("vender");scrollTo({top:0})};
try{const g=localStorage.getItem("seccion");if(g&&g!=="vender"&&document.querySelector("section#"+g))ir(g)}catch(e){}
if(auth){
  $("#login").hidden=false;
  $("#loginForm").onsubmit=async e=>{e.preventDefault();$("#lError").textContent="";
    try{await AU.signInWithEmailAndPassword(auth,$("#lEmail").value.trim(),$("#lPass").value)}
    catch(err){$("#lError").textContent="Correo o contraseña incorrectos"}};
  $("#lOlvide").onclick=async()=>{const m=$("#lEmail").value.trim(),e=$("#lError");e.style.color="";
    if(!m){e.textContent="Escribe tu correo arriba y vuelve a tocar «¿Olvidaste tu contraseña?»";return}
    try{await AU.sendPasswordResetEmail(auth,m);e.style.color="#3E9B6E";e.textContent="Si ese correo tiene cuenta, te enviamos un enlace para crear una contraseña nueva. Revisa también spam."}
    catch(err){e.textContent=err.code==="auth/invalid-email"?"Ese correo no es válido":"No se pudo enviar el correo. Intenta de nuevo en un rato."}};
  $("#salir").hidden=false;$("#salir").onclick=async()=>{await AU.signOut(auth);location.reload()};
  AU.onAuthStateChanged(auth,u=>{if(u){$("#login").hidden=true;iniciar()}else $("#login").hidden=false});
}else iniciar();
