// FUNCIONALIDAD: ventas, productos, resumen y almacenamiento. No contiene diseño.
import { FIREBASE } from "./config.js";

const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const $$$=n=>"$"+Math.round(n).toLocaleString("es-CL");
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const dia=t=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

// ---- almacenamiento: Firebase o local ----
let store;
if(FIREBASE.apiKey){
  const A=await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js");
  const F=await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
  const db=F.getFirestore(A.initializeApp(FIREBASE));
  store={nombre:"En la nube",
    listen:(c,cb)=>F.onSnapshot(F.collection(db,c),s=>cb(s.docs.map(d=>({...d.data(),id:d.id})))),
    save:(c,o)=>F.setDoc(F.doc(db,c,o.id),o), del:(c,id)=>F.deleteDoc(F.doc(db,c,id))};
}else{
  const ls={},subs={};const rd=c=>{try{return JSON.parse(localStorage.getItem("b_"+c))||[]}catch(e){return[]}};
  const emit=c=>(subs[c]||[]).forEach(f=>f(rd(c)));
  store={nombre:"Solo este teléfono",
    listen:(c,cb)=>{(subs[c]=subs[c]||[]).push(cb);cb(rd(c))},
    save:async(c,o)=>{const a=rd(c).filter(x=>x.id!==o.id);a.push(o);localStorage.setItem("b_"+c,JSON.stringify(a));emit(c)},
    del:async(c,id)=>{localStorage.setItem("b_"+c,JSON.stringify(rd(c).filter(x=>x.id!==id)));emit(c)}};
}
$("#estado").textContent=store.nombre;

let prods=[],ventas=[],cart={},rango=7;

const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("on");setTimeout(()=>t.classList.remove("on"),1600)};
$$("nav button").forEach(b=>b.onclick=()=>{$$("nav button").forEach(x=>x.classList.toggle("on",x===b));$$("section").forEach(s=>s.classList.toggle("on",s.id===b.dataset.t));$("#bar").style.display=(b.dataset.t==="vender"&&Object.keys(cart).length)?"flex":"none"});

function pintaBotones(){
  $("#vacio").style.display=prods.length?"none":"block";
  $("#botones").innerHTML=prods.map(p=>`<button class="prod" data-id="${p.id}">${esc(p.nombre)}<small>${$$$(p.precio)}</small>${cart[p.id]?`<b>${cart[p.id]}</b>`:""}</button>`).join("");
  $$(".prod").forEach(b=>{b.onclick=()=>{cart[b.dataset.id]=(cart[b.dataset.id]||0)+1;pintaBotones()};
    let t;b.oncontextmenu=e=>{e.preventDefault();const i=b.dataset.id;if(cart[i]&&!--cart[i])delete cart[i];pintaBotones()}});
  const total=Object.entries(cart).reduce((s,[i,n])=>s+n*(prods.find(p=>p.id===i)?.precio||0),0);
  $("#tot").textContent=$$$(total);$("#bar").style.display=Object.keys(cart).length&&$("#vender").classList.contains("on")?"flex":"none";
}
$("#limpiar").onclick=()=>{cart={};pintaBotones()};
$("#cobrar").onclick=async()=>{
  const items=Object.entries(cart).map(([i,n])=>{const p=prods.find(x=>x.id===i);return{pid:i,nombre:p.nombre,n,precio:p.precio,costo:p.costo||0}});
  if(!items.length)return;
  const total=items.reduce((s,x)=>s+x.n*x.precio,0),costo=items.reduce((s,x)=>s+x.n*x.costo,0);
  await store.save("ventas",{id:uid(),t:Date.now(),items,total,costo,pago:$("#pago").value});
  cart={};pintaBotones();toast("Venta registrada: "+$$$(total));
};

function pintaHoy(){
  const hoy=ventas.filter(v=>dia(v.t)===dia(Date.now()));
  $("#hTot").textContent=$$$(hoy.reduce((s,v)=>s+v.total,0));$("#hN").textContent=hoy.length;
  $("#hGan").textContent=$$$(hoy.reduce((s,v)=>s+v.total-v.costo,0));
  $("#hLista").innerHTML=hoy.map(v=>`<div class="card row" style="justify-content:space-between"><div><b>${new Date(v.t).toLocaleTimeString("es-CL",{hour:"2-digit",minute:"2-digit"})}</b> · ${esc(v.pago)}<br><small>${v.items.map(i=>i.n+"× "+esc(i.nombre)).join(", ")}</small></div><div><b>${$$$(v.total)}</b> <button class="btn r" data-del="${v.id}">✕</button></div></div>`).join("")||"<p style='text-align:center;color:#777'>Sin ventas hoy todavía.</p>";
  $$("[data-del]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta venta?"))store.del("ventas",b.dataset.del)});
}
const filtra=()=>{if(!rango)return ventas;const d=Date.now()-rango*864e5;return ventas.filter(v=>v.t>=d)};
function tabla(id,cab,filas){$(id).innerHTML=`<tr>${cab.map((c,i)=>`<th class="${i?"n":""}">${c}</th>`).join("")}</tr>`+filas.map(f=>`<tr>${f.map((c,i)=>`<td class="${i?"n":""}">${c}</td>`).join("")}</tr>`).join("")}
function pintaResumen(){
  const v=filtra();$("#rTot").textContent=$$$(v.reduce((s,x)=>s+x.total,0));$("#rN").textContent=v.length;$("#rGan").textContent=$$$(v.reduce((s,x)=>s+x.total-x.costo,0));
  const P={},D={},G={};
  v.forEach(x=>{x.items.forEach(i=>{const p=P[i.nombre]=P[i.nombre]||{n:0,m:0,g:0};p.n+=i.n;p.m+=i.n*i.precio;p.g+=i.n*(i.precio-i.costo)});
    const d=D[dia(x.t)]=D[dia(x.t)]||{n:0,m:0};d.n++;d.m+=x.total;G[x.pago]=(G[x.pago]||0)+x.total});
  tabla("#rProd",["Producto","Un.","Vendido","Ganancia"],Object.entries(P).sort((a,b)=>b[1].m-a[1].m).map(([k,p])=>[esc(k),p.n,$$$(p.m),$$$(p.g)]));
  tabla("#rDia",["Día","Ventas","Total"],Object.entries(D).sort().reverse().map(([k,d])=>[k,d.n,$$$(d.m)]));
  tabla("#rPago",["Pago","Total"],Object.entries(G).map(([k,m])=>[k,$$$(m)]));
}
$$("#rango button").forEach(b=>b.onclick=()=>{rango=+b.dataset.r;$$("#rango button").forEach(x=>x.classList.toggle("on",x===b));pintaResumen()});
$("#csv").onclick=()=>{const L=[["fecha","hora","pago","producto","cantidad","precio","costo"]];
  filtra().forEach(v=>v.items.forEach(i=>L.push([dia(v.t),new Date(v.t).toLocaleTimeString("es-CL"),v.pago,i.nombre,i.n,i.precio,i.costo])));
  const b=new Blob(["\ufeff"+L.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(";")).join("\n")],{type:"text/csv"});
  const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="ventas-brujitas.csv";a.click()};

function pintaProds(){
  $("#pLista").innerHTML=prods.map(p=>`<div class="card row" style="justify-content:space-between"><div><b>${esc(p.nombre)}</b><br><small>Precio ${$$$(p.precio)} · Costo ${$$$(p.costo||0)}</small></div><div class="row"><button class="btn s" data-ed="${p.id}">Editar</button><button class="btn r" data-bp="${p.id}">✕</button></div></div>`).join("");
  $$("[data-bp]").forEach(b=>b.onclick=()=>{if(confirm("¿Quitar producto? Las ventas pasadas se mantienen."))store.del("productos",b.dataset.bp)});
  $$("[data-ed]").forEach(b=>b.onclick=()=>{const p=prods.find(x=>x.id===b.dataset.ed);
    const n=prompt("Nombre",p.nombre);if(n===null)return;const pr=prompt("Precio",p.precio);if(pr===null)return;const c=prompt("Costo",p.costo||0);if(c===null)return;
    store.save("productos",{...p,nombre:n.trim()||p.nombre,precio:+pr||0,costo:+c||0})});
}
$("#pa").onclick=async()=>{const n=$("#pn").value.trim(),p=+$("#pp").value;if(!n||!p)return toast("Falta nombre o precio");
  await store.save("productos",{id:uid(),nombre:n,precio:p,costo:+$("#pc").value||0});$("#pn").value=$("#pp").value=$("#pc").value="";toast("Producto agregado")};
store.listen("productos",a=>{prods=a.sort((x,y)=>x.nombre.localeCompare(y.nombre));pintaProds();pintaBotones()});
store.listen("ventas",a=>{ventas=a.sort((x,y)=>y.t-x.t);pintaHoy();pintaResumen()});
