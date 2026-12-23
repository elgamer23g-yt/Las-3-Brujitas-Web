// FUNCIONALIDAD: ventas, stock, pedidos, gastos, resumen y almacenamiento. No contiene diseño.
import { firebaseConfig as FIREBASE } from "./config.js";

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const money=n=>"$"+Math.round(n||0).toLocaleString("es-CL");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const dia=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const CATS={"Papelería":"#8B6BC7","Bazar y feria":"#F59A23","Estampados":"#3E9B6E","Chapitas":"#E8588F","Otros":"#B9AEC9"};
const tieneStock=p=>p.stock!==null&&p.stock!==undefined&&p.stock!=="";
let toastT;
const toast=(m,mal)=>{const t=$("#toast");t.textContent=m;t.classList.toggle("mal",!!mal);t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove("on"),mal?7000:1800)};
const explica=e=>({"permission-denied":"Firebase no deja guardar: revisa las reglas de Firestore (permission-denied)","unavailable":"Sin conexión con Firebase (unavailable)","unauthenticated":"La sesión se cerró, vuelve a entrar","failed-precondition":"Falta crear la base de datos Firestore"}[e.code]||("Error de Firebase: "+(e.code||e.message)));

// // ---------- almacenamiento: Firebase o local ----------
let store, auth = null, AU = null;
if (FIREBASE.apiKey) {
  const A = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
  const F = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
  AU = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
  const app = A.initializeApp(FIREBASE), db = F.getFirestore(app);
  auth = AU.getAuth(app);
  await AU.setPersistence(auth, AU.browserLocalPersistence).catch(() => {});

  const pend={};
  const estadoNube=()=>{$("#estado").textContent=Object.values(pend).some(Boolean)?"☁️ Guardando…":"☁️ En la nube ✓"};
  store = {
    nombre: "☁️ En la nube",
    listen: (c, cb) => F.onSnapshot(
      F.collection(db, c), { includeMetadataChanges: true },
      s => { pend[c]=s.metadata.hasPendingWrites; estadoNube(); cb(s.docs.map(d => ({ ...d.data(), id: d.id }))); },
      e => { console.error("Firestore listen error:", c, e); toast("No se puede leer «"+c+"»: "+explica(e), true); }
    ),
    // No esperan al servidor: la pantalla responde al tiro y, si Firebase rechaza, se avisa.
    save: (c, o) => { F.setDoc(F.doc(db, c, o.id), o, { merge: true }).catch(e => { console.error("save", c, e); toast(explica(e), true); }); return Promise.resolve(); },
    del: (c, id) => { F.deleteDoc(F.doc(db, c, id)).catch(e => { console.error("del", c, e); toast(explica(e), true); }); return Promise.resolve(); },
    prueba: async () => {
      const t0=Date.now();
      try{await Promise.race([F.setDoc(F.doc(db,"diagnostico","ping"),{t:t0,quien:auth.currentUser?.email||""}),new Promise((_,r)=>setTimeout(()=>r({code:"timeout"}),8000))]);
        toast("✅ Conexión y permisos OK ("+(Date.now()-t0)+" ms)")}
      catch(e){toast(e.code==="timeout"?"No hay respuesta de Firebase en 8 s: revisa internet":explica(e),true)}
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

// ---------- navegación ----------
const abreMenu=()=>{$("#nav").classList.add("on");$("#scrim").classList.add("on")};
const cierraMenu=()=>{$("#nav").classList.remove("on");$("#scrim").classList.remove("on")};
$("#menuBtn").onclick=abreMenu;$("#scrim").onclick=cierraMenu;
$("#probar").onclick=()=>{cierraMenu();store.prueba()};
function ir(t){
  cierraMenu();
  $$("#nav button[data-t]").forEach(x=>x.classList.toggle("on",x.dataset.t===t));
  $$("section").forEach(s=>s.classList.toggle("on",s.id===t));
  barra();
}
$$("#nav button[data-t]").forEach(b=>b.onclick=()=>ir(b.dataset.t));
$("#fecha").textContent=new Date().toLocaleDateString("es-CL",{weekday:"long",day:"numeric",month:"long"});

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
    return `<button class="prod" style="--c:${CATS[p.cat]||CATS.Otros}" data-id="${p.id}">${esc(p.nombre)}<small>${money(p.precio)}</small>${quedan}${cart[p.id]?`<b>${cart[p.id]}</b>`:""}</button>`}).join("");
  $$(".prod").forEach(b=>{
    b.onclick=()=>{const p=prods.find(x=>x.id===b.dataset.id);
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
  $("#tot").textContent=money(subtotal());
  $("#bar").hidden=!(hay&&$("#vender").classList.contains("on"));
}
$("#busca").oninput=pintaBotones;
$("#limpiar").onclick=()=>{cart={};pintaBotones()};

// ---------- ventana de cobro ----------
const modal=h=>{$("#sheet").innerHTML=h;$("#modal").hidden=false};
const cerrar=()=>{$("#modal").hidden=true};
$("#modal").onclick=e=>{if(e.target.id==="modal")cerrar()};
$("#cobrar").onclick=()=>{
  const items=Object.entries(cart).map(([i,n])=>{const p=prods.find(x=>x.id===i);return p&&{pid:i,nombre:p.nombre,cat:p.cat||"Otros",n,precio:p.precio,costo:p.costo||0}}).filter(Boolean);
  if(!items.length)return;
  const sub=items.reduce((s,x)=>s+x.n*x.precio,0);
  modal(`<h2>Cobrar</h2>${items.map(i=>`<div class="lin"><span>${i.n}× ${esc(i.nombre)}</span><b>${money(i.n*i.precio)}</b></div>`).join("")}
    <label>Descuento ($)</label><input id="mDes" type="number" inputmode="numeric" placeholder="0">
    <label>Forma de pago</label><select id="mPago"><option>Efectivo</option><option>Débito</option><option>Transferencia</option></select>
    <div id="mRec"><label>Paga con ($)</label><input id="mRecIn" type="number" inputmode="numeric" placeholder="Monto recibido"></div>
    <div class="big" id="mTot"></div><div class="vuelto" id="mVuelto"></div>
    <div class="row" style="margin-top:12px"><button class="btn s" id="mNo" style="flex:1">Cancelar</button><button class="btn g" id="mOk" style="flex:2">Confirmar venta</button></div>`);
  const calc=()=>{const d=Math.min(+$("#mDes").value||0,sub),tot=sub-d,ef=$("#mPago").value==="Efectivo";
    $("#mRec").hidden=!ef;$("#mTot").textContent="Total "+money(tot);
    const r=+$("#mRecIn").value||0;$("#mVuelto").textContent=ef&&r?(r>=tot?"Vuelto: "+money(r-tot):"Faltan "+money(tot-r)):"";return {d,tot}};
  ["#mDes","#mRecIn"].forEach(s=>$(s).oninput=calc);$("#mPago").onchange=calc;calc();
  $("#mNo").onclick=cerrar;
  $("#mOk").onclick=async()=>{
    const {d,tot}=calc(),costo=items.reduce((s,x)=>s+x.n*x.costo,0);
    await store.save("ventas",{id:uid(),t:Date.now(),items,desc:d,total:tot,costo,pago:$("#mPago").value});
    for(const it of items){const p=prods.find(x=>x.id===it.pid);if(p&&tieneStock(p))await store.save("productos",{...p,stock:Math.max(0,p.stock-it.n)})}
    cart={};cerrar();pintaBotones();toast("Venta registrada: "+money(tot));
  };
};

// ---------- hoy ----------
function pintaHoy(){
  const hoy=ventas.filter(v=>dia(v.t)===dia(Date.now())),tot=hoy.reduce((s,v)=>s+v.total,0),meta=metaGet();
  $("#hTot").textContent=money(tot);$("#hN").textContent=hoy.length;$("#hGan").textContent=money(hoy.reduce((s,v)=>s+v.total-v.costo,0));
  $("#metaTxt").textContent=meta?`${money(tot)} de ${money(meta)}${tot>=meta?" 🎉":""}`:"Sin meta";
  $("#progBar").style.width=meta?Math.min(100,tot/meta*100)+"%":"0";
  const bajos=prods.filter(p=>tieneStock(p)&&p.stock<=3);
  $("#alertas").innerHTML=bajos.length?`<div class="alerta">⚠️ Poco stock: ${bajos.map(p=>esc(p.nombre)+" ("+p.stock+")").join(", ")}</div>`:"";
  $("#hLista").innerHTML=hoy.map(v=>`<div class="card item"><div><b>${new Date(v.t).toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit"})}</b> · ${esc(v.pago)}${v.desc?` · desc. ${money(v.desc)}`:""}<br><small>${v.items.map(i=>i.n+"× "+esc(i.nombre)).join(", ")}</small></div><div><b>${money(v.total)}</b> <button class="btn r" data-del="${v.id}">✕</button></div></div>`).join("")||"<p style='text-align:center;color:#7b6f90'>Sin ventas hoy todavía.</p>";
  $$("[data-del]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta venta?"))store.del("ventas",b.dataset.del)});
}
$("#metaOk").onclick=()=>{localStorage.setItem("meta",+$("#metaIn").value||0);$("#metaIn").value="";pintaHoy();toast("Meta guardada")};

// ---------- pedidos personalizados ----------
function pintaPedidos(){
  const pend=pedidos.filter(p=>p.estado!=="Entregado").length;
  $("#bPed").textContent=pend;$("#bPed").hidden=!pend;$("#bMenu").textContent=pend;$("#bMenu").hidden=!pend;
  const orden=[...pedidos].sort((a,b)=>(a.estado==="Entregado")-(b.estado==="Entregado")||(a.entrega||"9").localeCompare(b.entrega||"9"));
  $("#qLista").innerHTML=orden.map(p=>{
    const tarde=p.estado!=="Entregado"&&p.entrega&&p.entrega<dia(Date.now());
    return `<div class="card ${tarde?"atraso":""}"><div class="item"><div><b>${esc(p.cliente)}</b> — ${esc(p.detalle)}<br><small>Total ${money(p.total)} · Abono ${money(p.abono)} · <b>Saldo ${money(p.total-p.abono)}</b>${p.entrega?" · Entrega "+p.entrega.split("-").reverse().join("/"):""}${tarde?" · ¡atrasado!":""}</small></div><button class="btn r" data-qd="${p.id}">✕</button></div>
    <div class="chips est row" style="margin-bottom:0">${["Pendiente","Listo","Entregado"].map(e=>`<button class="${p.estado===e?"on":""}" data-qe="${p.id}|${e}">${e}</button>`).join("")}</div></div>`}).join("")||"<p style='text-align:center;color:#7b6f90'>Sin pedidos todavía.</p>";
  $$("[data-qe]").forEach(b=>b.onclick=()=>{const [id,e]=b.dataset.qe.split("|");store.save("pedidos",{...pedidos.find(x=>x.id===id),estado:e})});
  $$("[data-qd]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar pedido?"))store.del("pedidos",b.dataset.qd)});
}
$("#qAdd").onclick=async()=>{const c=$("#qCli").value.trim(),d=$("#qDet").value.trim();if(!c||!d)return toast("Falta cliente o detalle",true);
  await store.save("pedidos",{id:uid(),t:Date.now(),cliente:c,detalle:d,total:+$("#qTot").value||0,abono:+$("#qAbo").value||0,entrega:$("#qFec").value,estado:"Pendiente"});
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
  $("#rTot").textContent=money(tot);$("#rN").textContent=v.length;$("#rGan").textContent=money(gan);
  $("#rGas").textContent=money(gas);$("#rNeta").textContent=money(gan-gas);$("#rTick").textContent=money(v.length?tot/v.length:0);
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
  $("#pLista").innerHTML=prods.map(p=>`<div class="card item" style="border-left:8px solid ${CATS[p.cat]||CATS.Otros}"><div><b>${esc(p.nombre)}</b><br><small>${esc(p.cat||"Otros")} · Precio ${money(p.precio)} · Costo ${money(p.costo)}${tieneStock(p)?" · Stock "+p.stock:""}</small></div><div class="row"><button class="btn s" data-ed="${p.id}">Editar</button><button class="btn r" data-bp="${p.id}">✕</button></div></div>`).join("");
  $$("[data-bp]").forEach(b=>b.onclick=()=>{if(confirm("¿Quitar producto? Las ventas pasadas se mantienen."))store.del("productos",b.dataset.bp)});
  $$("[data-ed]").forEach(b=>b.onclick=()=>{const p=prods.find(x=>x.id===b.dataset.ed);editId=p.id;
    $("#pn").value=p.nombre;$("#pp").value=p.precio;$("#pc").value=p.costo||"";$("#ps").value=tieneStock(p)?p.stock:"";$("#pcat").value=p.cat||"Otros";
    $("#pTit").textContent="Editar producto";$("#pa").textContent="Guardar cambios";$("#pcancel").hidden=false;scrollTo({top:0,behavior:"smooth"})});
}
function limpiaForm(){editId=null;["#pn","#pp","#pc","#ps"].forEach(s=>$(s).value="");$("#pTit").textContent="Nuevo producto";$("#pa").textContent="Agregar";$("#pcancel").hidden=true}
$("#pcancel").onclick=limpiaForm;
$("#pa").onclick=async()=>{const n=$("#pn").value.trim(),p=+$("#pp").value;if(!n||!p)return toast("Falta nombre o precio",true);
  const s=$("#ps").value;
  await store.save("productos",{id:editId||uid(),nombre:n,precio:p,costo:+$("#pc").value||0,cat:$("#pcat").value,stock:s===""?null:+s});
  toast(editId?"Producto actualizado":"Producto agregado");limpiaForm()};

// ---------- inicio (con acceso si hay Firebase) ----------
let iniciado=false;
function iniciar(){
  if(iniciado)return;iniciado=true;
  store.listen("productos",a=>{prods=a.sort((x,y)=>x.nombre.localeCompare(y.nombre));pintaProds();pintaBotones();pintaHoy()});
  store.listen("ventas",a=>{ventas=a.sort((x,y)=>y.t-x.t);pintaHoy();pintaResumen()});
  store.listen("gastos",a=>{gastos=a.sort((x,y)=>y.t-x.t);pintaGastos();pintaResumen()});
  store.listen("pedidos",a=>{pedidos=a;pintaPedidos()});
}
pintaCats();
if(auth){
  $("#login").hidden=false;
  $("#loginForm").onsubmit=async e=>{e.preventDefault();$("#lError").textContent="";
    try{await AU.signInWithEmailAndPassword(auth,$("#lEmail").value.trim(),$("#lPass").value)}
    catch(err){$("#lError").textContent="Correo o contraseña incorrectos"}};
  $("#salir").hidden=false;$("#salir").onclick=async()=>{await AU.signOut(auth);location.reload()};
  AU.onAuthStateChanged(auth,u=>{if(u){$("#login").hidden=true;iniciar()}else $("#login").hidden=false});
}else iniciar();
