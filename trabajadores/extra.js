// MÓDULOS DE GESTIÓN: clientes, compras, documentos, caja, usuarios y respaldo.
export function montaExtra(C){
const {store,auth,$,$$,money,uid,dia,esc,toast,numTo,ir,fecha,lin,bloque,docHTML,tablaDoc,sumasDoc,notasDoc,imprimeHTML,cotizarA,get}=C;
let clientes=[],proveedores=[],ordenes=[],documentos=[],cierres=[],usuarios=[];
const ahora=()=>Date.now(), iso=t=>new Date(t).toISOString().slice(0,10);
const fmtIso=s=>s?s.split("-").reverse().join("/"):"";
const largaIso=s=>new Date((s||iso(ahora()))+"T12:00").toLocaleDateString("es-CL",{day:"numeric",month:"long",year:"numeric"});
const siguiente=(pre,arr)=>{const y=new Date().getFullYear(),re=new RegExp("^"+pre+"-"+y+"-(\\d+)$");
  return pre+"-"+y+"-"+String(Math.max(0,...arr.map(x=>(re.exec(x.num||"")||[0,0])[1]*1))+1).padStart(3,"0")};
const subtabs=(root,cb)=>{const bs=$$(root+" .sub button"),show=k=>{bs.forEach(b=>b.classList.toggle("on",b.dataset.s===k));$$(root+" [data-p]").forEach(p=>p.hidden=p.dataset.p!==k);cb&&cb(k)};bs.forEach(b=>b.onclick=()=>show(b.dataset.s));return show};
const vacio=t=>`<p class="mut" style="text-align:center;padding:22px 0">${t}</p>`;

// ---- número a palabras (para contratos y recibos) ----
const U=["","uno","dos","tres","cuatro","cinco","seis","siete","ocho","nueve","diez","once","doce","trece","catorce","quince","dieciséis","diecisiete","dieciocho","diecinueve","veinte","veintiuno","veintidós","veintitrés","veinticuatro","veinticinco","veintiséis","veintisiete","veintiocho","veintinueve"];
const D=["","","","treinta","cuarenta","cincuenta","sesenta","setenta","ochenta","noventa"];
const CN=["","ciento","doscientos","trescientos","cuatrocientos","quinientos","seiscientos","setecientos","ochocientos","novecientos"];
const m1000=n=>{if(n===100)return"cien";const c=Math.floor(n/100),r=n%100;let s=c?CN[c]+(r?" ":""):"";if(r<30)s+=U[r];else{const d=Math.floor(r/10),u=r%10;s+=D[d]+(u?" y "+U[u]:"")}return s};
const apo=s=>s.replace(/uno$/,"ún");
const palabras=n=>{n=Math.round(+n||0);if(!n)return"cero";const mi=Math.floor(n/1e6),mm=Math.floor(n%1e6/1e3),r=n%1000;let s="";
  if(mi)s+=(mi===1?"un millón":apo(m1000(mi))+" millones")+(n%1e6?" ":"");
  if(mm)s+=(mm===1?"mil":apo(m1000(mm))+" mil")+(r?" ":"");
  if(r)s+=m1000(r);return s};
const monto=n=>money(n)+" ("+palabras(n)+" pesos)";

// ================= LIBRETA GENÉRICA (clientes y proveedores) =================
function libreta({col,pre,arr,etqNota,extra,acciones}){
  let edit=null;const F=["N","R","T","M","D","O"],g=k=>$("#"+pre+k);
  const limpia=()=>{edit=null;F.forEach(k=>g(k).value="");g("Tit").textContent="Nuevo";g("Ok").textContent="Guardar";g("Cancel").hidden=true};
  g("Cancel").onclick=limpia;
  g("Ok").onclick=()=>{const n=g("N").value.trim();if(!n)return toast("Falta el nombre",true);const prev=arr().find(c=>c.id===edit);
    store.save(col,{id:edit||uid(),t:prev?.t||ahora(),nombre:n,rut:g("R").value.trim(),tel:g("T").value.trim(),mail:g("M").value.trim(),dir:g("D").value.trim(),nota:g("O").value.trim()});
    toast(edit?"Actualizado":"Guardado");limpia()};
  const pinta=()=>{const q=(g("Busca").value||"").toLowerCase(),l=[...arr()].sort((a,b)=>a.nombre.localeCompare(b.nombre)).filter(c=>!q||(c.nombre+c.rut+c.mail+c.tel).toLowerCase().includes(q));
    g("Lista").innerHTML=l.map(c=>`<div class="card"><div class="item"><div><b>${esc(c.nombre)}</b><br><small>${esc(lin([c.rut&&"RUT "+c.rut,c.tel,c.mail,c.dir]))||"Sin más datos"}</small>${c.nota?`<br><small>📝 ${esc(c.nota)}</small>`:""}${extra?`<br><small>${extra(c)}</small>`:""}</div></div>
      <div class="row" style="margin-top:10px">${acciones.map(a=>`<button class="btn s mini" data-a="${a.k}|${c.id}">${a.lab}</button>`).join("")}<button class="btn s mini" data-a="edit|${c.id}">Editar</button><button class="btn r" data-a="del|${c.id}" style="margin-left:auto">✕</button></div></div>`).join("")||vacio(arr().length?"Sin resultados.":"Aún no hay registros.");
    $$("#"+pre+"Lista [data-a]").forEach(b=>b.onclick=()=>{const [k,id]=b.dataset.a.split("|"),c=arr().find(x=>x.id===id);if(!c)return;
      if(k==="del"){if(confirm("¿Borrar «"+c.nombre+"»?"))store.del(col,id)}
      else if(k==="edit"){edit=id;g("N").value=c.nombre;g("R").value=c.rut||"";g("T").value=c.tel||"";g("M").value=c.mail||"";g("D").value=c.dir||"";g("O").value=c.nota||"";g("Tit").textContent="Editando";g("Ok").textContent="Actualizar";g("Cancel").hidden=false;scrollTo({top:0,behavior:"smooth"})}
      else acciones.find(a=>a.k===k).fn(c)});};
  g("Busca").oninput=pinta;g("O").placeholder=etqNota;
  return pinta}

// ================= CLIENTES =================
const statsCli=c=>{const k=c.nombre.toLowerCase(),cz=get("cotizaciones").filter(q=>(q.cliente||"").toLowerCase()===k),pe=get("pedidos").filter(p=>(p.cliente||"").toLowerCase()===k);
  return {nc:cz.length,acep:cz.filter(q=>q.estado==="Aceptada").reduce((s,q)=>s+q.total,0),np:pe.length,tp:pe.reduce((s,p)=>s+p.total,0)}};
const pintaClientes=libreta({col:"clientes",pre:"cl",arr:()=>clientes,etqNota:"Nota (ej: paga por transferencia, colegio…)",
  extra:c=>{const s=statsCli(c);return s.nc||s.np?`${s.nc} cotiz. (${money(s.acep)} aceptado) · ${s.np} pedido${s.np===1?"":"s"} (${money(s.tp)})`:"Sin movimientos aún"},
  acciones:[{k:"cot",lab:"Cotizar",fn:c=>cotizarA(c)},{k:"rec",lab:"Recibo",fn:c=>reciboDe({nombre:c.nombre,rut:c.rut})}]});
$("#cCli").setAttribute("list","dlCli");$("#qCli").setAttribute("list","dlCli");
$("#cCli").addEventListener("change",()=>{const c=clientes.find(x=>x.nombre.toLowerCase()===$("#cCli").value.trim().toLowerCase());if(!c)return;
  [["#cRut","rut"],["#cTelC","tel"],["#cMailC","mail"],["#cDirC","dir"]].forEach(([s,k])=>{if(!$(s).value)$(s).value=c[k]||""})});
const clienteAuto=q=>{const n=(q.cliente||"").trim();if(!n||clientes.some(c=>c.nombre.toLowerCase()===n.toLowerCase()))return;
  store.save("clientes",{id:uid(),t:ahora(),nombre:n,rut:q.rut||"",tel:q.tel||"",mail:q.mail||"",dir:q.dir||"",nota:""})};
const aceptada=q=>{if(q.pedidoId||!confirm("¿Crear un pedido personalizado con esta cotización aceptada?"))return;const pid=uid();
  C.setPedido({id:pid,t:ahora(),cliente:q.cliente||"Sin nombre",detalle:q.lineas.map(l=>l.n+"× "+l.desc).join(", "),total:q.total,abono:0,entrega:"",estado:"Pendiente",cotNum:q.num});
  store.save("cotizaciones",{...q,pedidoId:pid});toast("Pedido creado en la pestaña Pedidos")};

// ================= COMPRAS =================
const verCompras=subtabs("#compras",k=>{if(k==="rep")pintaRep()});
const pintaProv=libreta({col:"proveedores",pre:"pv",arr:()=>proveedores,etqNota:"Contacto o nota (ej: Juan, entrega en 2 días)",
  extra:p=>{const o=ordenes.filter(x=>x.proveedor&&x.proveedor.toLowerCase()===p.nombre.toLowerCase());return o.length?o.length+" orden"+(o.length===1?"":"es")+" · "+money(o.reduce((s,x)=>s+x.total,0)):"Sin órdenes aún"},
  acciones:[{k:"oc",lab:"Nueva orden",fn:p=>{ocVacia();$("#oProv").value=p.nombre;verCompras("nueva");scrollTo({top:0})}}]});
let oc=[],ocId=null,ocNum=null,ocT=null;
const ocTot=()=>oc.reduce((s,l)=>s+l.n*l.precio,0);
function ocVacia(){oc=[];ocId=ocNum=ocT=null;["#oProv","#oEnt","#oNot"].forEach(s=>$(s).value="");$("#oEdit").hidden=true;pintaOC()}
function pintaSelOC(){$("#oSel").innerHTML=get("productos").map(p=>`<option value="${p.id}">${esc(p.nombre)} — costo ${money(p.costo)}</option>`).join("")||"<option value=''>Sin productos</option>"}
function pintaOC(){
  $("#oLineas").innerHTML=oc.map((l,i)=>`<div class="card item"><div style="flex:1"><b>${esc(l.desc)}</b><div class="row" style="margin-top:6px"><input type="number" inputmode="numeric" value="${l.n}" data-on="${i}" style="max-width:80px;flex:none" aria-label="Cantidad"><span>×</span><input type="number" inputmode="numeric" value="${l.precio}" data-op="${i}" style="max-width:120px;flex:none" aria-label="Costo unitario"></div></div><div style="text-align:right"><b>${money(l.n*l.precio)}</b><br><button class="btn r" data-od="${i}" style="margin-top:6px">✕</button></div></div>`).join("")||vacio("Agrega productos o ítems para armar la orden.");
  numTo("#oTot",ocTot());
  $$("[data-on]").forEach(x=>x.onchange=()=>{oc[+x.dataset.on].n=Math.max(1,+x.value||1);pintaOC()});
  $$("[data-op]").forEach(x=>x.onchange=()=>{oc[+x.dataset.op].precio=Math.max(0,+x.value||0);pintaOC()});
  $$("[data-od]").forEach(x=>x.onclick=()=>{oc.splice(+x.dataset.od,1);pintaOC()})}
$("#oAddP").onclick=()=>{const p=get("productos").find(x=>x.id===$("#oSel").value);if(!p)return toast("Elige un producto",true);const n=Math.max(1,+$("#oQty").value||1);
  const l=oc.find(x=>x.pid===p.id);if(l)l.n+=n;else oc.push({pid:p.id,desc:p.nombre,n,precio:p.costo||0});$("#oQty").value=1;pintaOC()};
$("#oAddL").onclick=()=>{const d=$("#oDesc").value.trim(),pr=+$("#oLp").value;if(!d)return toast("Falta la descripción",true);
  oc.push({desc:d,n:Math.max(1,+$("#oLn").value||1),precio:pr||0});$("#oDesc").value=$("#oLp").value="";$("#oLn").value=1;pintaOC()};
$("#oVacia").onclick=()=>{if(oc.length&&!confirm("¿Vaciar la orden?"))return;ocVacia()};
function guardaOC(){
  const nom=$("#oProv").value.trim(),pv=proveedores.find(p=>p.nombre.toLowerCase()===nom.toLowerCase());
  if(!ocNum)ocNum=siguiente("OC",ordenes);if(!ocId){ocId=uid();ocT=ahora()}
  const prev=ordenes.find(x=>x.id===ocId);
  const q={id:ocId,num:ocNum,t:ocT,estado:prev?.estado||"Pedida",aplicado:prev?.aplicado||false,proveedor:nom,pRut:pv?.rut||"",pTel:pv?.tel||"",pMail:pv?.mail||"",pDir:pv?.dir||"",
    ent:$("#oEnt").value,notas:$("#oNot").value.trim(),lineas:oc.map(l=>({...l})),total:ocTot()};
  store.save("ordenes",q);
  if(nom&&!pv)store.save("proveedores",{id:uid(),t:ahora(),nombre:nom,rut:"",tel:"",mail:"",dir:"",nota:""});
  const e=$("#oEdit");e.textContent="Orden "+q.num+" guardada en el registro.";e.hidden=false;return q}
const htmlOC=q=>docHTML({titulo:"ORDEN DE COMPRA",meta:["N° "+q.num,"Fecha: "+fecha(new Date(q.t)),q.ent&&"Entrega: "+fmtIso(q.ent)].filter(Boolean),
  cuerpo:`<div class="cz-partes">${bloque("Proveedor",q.proveedor,[lin([q.pRut&&"RUT "+q.pRut,q.pTel&&"Tel. "+q.pTel]),lin([q.pMail,q.pDir])])}${C.bloqueEmisor("Comprador")}</div>`+tablaDoc(q.lineas,"Costo unit.")+sumasDoc({total:q.total})+notasDoc(q.notas),pie:C.PIE});
const imprimeOC=q=>imprimeHTML(htmlOC(q),"Orden de compra "+q.num+(q.proveedor?" - "+q.proveedor:""));
$("#oPrint").onclick=()=>{if(!oc.length)return toast("Agrega al menos un ítem",true);imprimeOC(guardaOC())};
$("#oGuarda").onclick=()=>{if(!oc.length)return toast("Agrega al menos un ítem",true);toast("Guardada: "+guardaOC().num)};
const abreOC=(q,dup)=>{oc=q.lineas.map(l=>({...l}));$("#oProv").value=q.proveedor||"";$("#oEnt").value=dup?"":q.ent||"";$("#oNot").value=q.notas||"";
  if(dup){ocId=ocNum=ocT=null;$("#oEdit").hidden=true}else{ocId=q.id;ocNum=q.num;ocT=q.t;const e=$("#oEdit");e.textContent="Editando la orden "+q.num;e.hidden=false}
  pintaOC();verCompras("nueva");scrollTo({top:0})};
let ocFiltro="Todas";
$$("#oFiltro button").forEach(b=>b.onclick=()=>{ocFiltro=b.dataset.of;$$("#oFiltro button").forEach(x=>x.classList.toggle("on",x===b));pintaOCReg()});
const cambiaOC=(o,e)=>{const n={...o,estado:e};
  if(e==="Recibida"&&!o.aplicado&&confirm("¿Sumar lo recibido al stock y registrar "+money(o.total)+" como gasto?")){
    o.lineas.forEach(l=>{const p=get("productos").find(x=>x.id===l.pid);if(p&&p.stock!==null&&p.stock!==undefined&&p.stock!=="")C.guardaProd({...p,stock:(+p.stock||0)+l.n})});
    store.save("gastos",{id:uid(),t:ahora(),concepto:"Compra "+o.num+(o.proveedor?" · "+o.proveedor:""),monto:o.total});n.aplicado=true;toast("Stock y gasto actualizados")}
  store.save("ordenes",n)};
function pintaOCReg(){
  numTo("#oKpend",ordenes.filter(o=>o.estado==="Pedida").reduce((s,o)=>s+o.total,0));
  const l=[...ordenes].sort((a,b)=>b.t-a.t).filter(o=>ocFiltro==="Todas"||o.estado===ocFiltro),cls={Pedida:"ep",Recibida:"ea",Cancelada:"er"};
  $("#oLista").innerHTML=l.map(o=>`<div class="card"><div class="item"><div><b>${esc(o.num)}</b> · ${esc(o.proveedor||"Sin proveedor")}<br><small>${fecha(new Date(o.t))}${o.ent?" · entrega "+fmtIso(o.ent):""} · ${o.lineas.length} ítem${o.lineas.length===1?"":"s"}${o.aplicado?" · stock actualizado":""}</small></div><b class="ctotq">${money(o.total)}</b></div>
    <div class="chips est row" style="margin:10px 0 8px">${["Pedida","Recibida","Cancelada"].map(e=>`<button class="${cls[e]} ${o.estado===e?"on":""}" data-oe="${o.id}|${e}">${e}</button>`).join("")}</div>
    <div class="row"><button class="btn s mini" data-oa="${o.id}">Abrir</button><button class="btn s mini" data-op2="${o.id}">PDF</button><button class="btn s mini" data-od2="${o.id}">Duplicar</button><button class="btn r" data-ox="${o.id}" style="margin-left:auto">✕</button></div></div>`).join("")||vacio("Aún no hay órdenes de compra"+(ocFiltro==="Todas"?".":" con ese estado."));
  const f=id=>ordenes.find(x=>x.id===id);
  $$("[data-oe]").forEach(b=>b.onclick=()=>{const [id,e]=b.dataset.oe.split("|");cambiaOC(f(id),e)});
  $$("[data-oa]").forEach(b=>b.onclick=()=>abreOC(f(b.dataset.oa)));
  $$("[data-od2]").forEach(b=>b.onclick=()=>{abreOC(f(b.dataset.od2),true);toast("Copia lista para editar")});
  $$("[data-op2]").forEach(b=>b.onclick=()=>imprimeOC(f(b.dataset.op2)));
  $$("[data-ox]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar esta orden?")){if(ocId===b.dataset.ox)ocVacia();store.del("ordenes",b.dataset.ox)}})}
// ---- por reponer / inventario ----
const umbral=()=>Math.max(0,+$("#rUmb").value||0);
$("#rUmb").value=+C.lsG("umbral")||3;
$("#rUmb").oninput=()=>{try{localStorage.setItem("umbral",$("#rUmb").value)}catch(e){}pintaRep(true)};
const conStock=p=>p.stock!==null&&p.stock!==undefined&&p.stock!=="";
function pintaRep(forzar){
  const ps=get("productos").filter(conStock);
  numTo("#rVc",ps.reduce((s,p)=>s+p.stock*(p.costo||0),0));numTo("#rVp",ps.reduce((s,p)=>s+p.stock*p.precio,0));
  if(!forzar&&document.activeElement&&document.activeElement.closest&&document.activeElement.closest("#rLista"))return;
  const um=umbral(),bajos=ps.filter(p=>p.stock<=um).sort((a,b)=>a.stock-b.stock);
  $("#rN").textContent=bajos.length;
  $("#rLista").innerHTML=bajos.map(p=>`<div class="card item"><label style="display:flex;gap:10px;align-items:center;flex:1"><input type="checkbox" data-rc="${p.id}" checked style="width:20px;height:20px"><span><b>${esc(p.nombre)}</b><br><small>${p.stock>0?"quedan "+p.stock:"agotado"} · costo ${money(p.costo)}</small></span></label><div class="row" style="flex:none"><input type="number" inputmode="numeric" value="${Math.max(um*2-p.stock,5)}" data-rq="${p.id}" style="max-width:76px" aria-label="Cantidad a pedir"></div></div>`).join("")||vacio("Nada por reponer con ese umbral 🎉");
  $("#rCrea").hidden=!bajos.length}
$("#rCrea").onclick=()=>{const l=$$("[data-rc]:checked").map(c=>{const p=get("productos").find(x=>x.id===c.dataset.rc),q=+$('[data-rq="'+p.id+'"]').value||1;return {pid:p.id,desc:p.nombre,n:q,precio:p.costo||0}});
  if(!l.length)return toast("Marca al menos un producto",true);ocVacia();oc=l;pintaOC();verCompras("nueva");scrollTo({top:0});toast("Orden armada: elige el proveedor")};

// ================= DOCUMENTOS (contratos y recibos) =================
const B="__________";
const TPL={
 servicio:{n:"Contrato de servicio / trabajo por encargo",pre:"CT",titulo:"CONTRATO DE SERVICIO",quien:d=>d.cliente,
  campos:[["cliente","Cliente (nombre o razón social)"],["rut","RUT del cliente"],["dir","Domicilio del cliente"],["servicio","Trabajo a realizar (detalle, cantidades, diseño)","area"],["monto","Precio total $","number"],["pago","Forma de pago (ej: 50% abono, saldo al entregar)"],["entrega","Fecha de entrega","date"],["ciudad","Ciudad"]],
  texto:(d,e)=>({intro:`En ${d.ciudad||B}, a ${largaIso()}, entre LAS TRES BRUJITAS SpA, RUT ${e.rut||B}, con domicilio en ${e.dir||B}, en adelante «el Prestador», y ${d.cliente||B}, RUT ${d.rut||B}, con domicilio en ${d.dir||B}, en adelante «el Cliente», se ha convenido el siguiente contrato de prestación de servicios:`,
   claus:[["PRIMERO (Objeto)",`El Prestador se obliga a ejecutar para el Cliente el siguiente trabajo: ${d.servicio||B}.`],
    ["SEGUNDO (Precio y forma de pago)",`El precio total acordado es de ${monto(d.monto)}, que el Cliente pagará de la siguiente forma: ${d.pago||B}.`],
    ["TERCERO (Plazo)",`El Prestador entregará el trabajo a más tardar el ${d.entrega?largaIso(d.entrega):B}.`],
    ["CUARTO (Diseño y aprobación)","Antes de producir se enviará al Cliente una muestra o diseño de referencia. Una vez aprobado, no se aceptarán cambios sin costo adicional. El Cliente es responsable de la exactitud de los textos, imágenes y datos que entregue. Los productos personalizados no admiten devolución, salvo defectos de fabricación."],
    ["QUINTO (Material entregado)","El Cliente declara tener derecho a usar las imágenes, marcas y diseños que entregue, y libera al Prestador de reclamos de terceros por ese concepto."],
    ["SEXTO (Desistimiento)","Si el Cliente desiste una vez iniciada la producción, del abono entregado se descontarán los costos ya incurridos por el Prestador."],
    ["SÉPTIMO (Domicilio)",`Para todos los efectos legales, las partes fijan su domicilio en la ciudad de ${d.ciudad||B} y se someten a la jurisdicción de sus tribunales ordinarios de justicia.`]],
   fin:"El presente contrato se firma en dos ejemplares de igual tenor, quedando uno en poder de cada parte.",
   firmas:[["Las Tres Brujitas SpA","p.p. El Prestador"],[d.cliente||"El Cliente","RUT "+(d.rut||B)]]})},
 arriendo:{n:"Contrato de arriendo (local, stand o espacio)",pre:"CT",titulo:"CONTRATO DE ARRIENDO",quien:d=>d.arrendatario||d.arrendador,
  campos:[["arrendador","Arrendador (nombre)"],["arrendadorRut","RUT del arrendador"],["arrendadorDir","Domicilio del arrendador"],["arrendatario","Arrendatario (nombre)"],["arrendatarioRut","RUT del arrendatario"],["arrendatarioDir","Domicilio del arrendatario"],["bien","Bien o espacio arrendado (ubicación y descripción)","area"],["renta","Renta mensual $","number"],["diaPago","Día del mes límite de pago","number"],["desde","Inicio","date"],["hasta","Término","date"],["garantia","Garantía $","number"],["ciudad","Ciudad"]],
  texto:(d)=>({intro:`En ${d.ciudad||B}, a ${largaIso()}, entre ${d.arrendador||B}, RUT ${d.arrendadorRut||B}, domiciliado/a en ${d.arrendadorDir||B}, en adelante «el Arrendador», y ${d.arrendatario||B}, RUT ${d.arrendatarioRut||B}, domiciliado/a en ${d.arrendatarioDir||B}, en adelante «el Arrendatario», se ha convenido el siguiente contrato de arriendo:`,
   claus:[["PRIMERO (Objeto)",`El Arrendador da en arriendo al Arrendatario, quien acepta, el siguiente bien o espacio: ${d.bien||B}.`],
    ["SEGUNDO (Plazo)",`El arriendo comenzará el ${d.desde?largaIso(d.desde):B} y terminará el ${d.hasta?largaIso(d.hasta):B}. Podrá renovarse por acuerdo escrito de las partes.`],
    ["TERCERO (Renta)",`La renta mensual es de ${monto(d.renta)}, pagadera a más tardar el día ${d.diaPago||B} de cada mes.`],
    ["CUARTO (Garantía)",`El Arrendatario entrega en garantía la suma de ${monto(d.garantia)}, que será restituida al término del contrato, descontados los daños y las rentas impagas, si los hubiere.`],
    ["QUINTO (Uso)","El Arrendatario destinará el bien únicamente a actividades comerciales lícitas y no podrá subarrendarlo ni ceder el contrato sin autorización escrita del Arrendador."],
    ["SEXTO (Conservación)","El Arrendatario restituirá el bien en buen estado, considerando el desgaste natural por el uso."],
    ["SÉPTIMO (Término anticipado)","El incumplimiento de cualquiera de las obligaciones de este contrato, en especial el no pago de la renta, facultará a la otra parte para ponerle término anticipado."],
    ["OCTAVO (Domicilio)",`Las partes fijan su domicilio en la ciudad de ${d.ciudad||B} y se someten a la jurisdicción de sus tribunales ordinarios de justicia.`]],
   fin:"El presente contrato se firma en dos ejemplares de igual tenor, quedando uno en poder de cada parte.",
   firmas:[[d.arrendador||"El Arrendador","RUT "+(d.arrendadorRut||B)],[d.arrendatario||"El Arrendatario","RUT "+(d.arrendatarioRut||B)]]})},
 honorarios:{n:"Contrato a honorarios (colaborador)",pre:"CT",titulo:"CONTRATO A HONORARIOS",quien:d=>d.nombre,
  campos:[["nombre","Nombre del colaborador"],["rut","RUT"],["dir","Domicilio"],["funciones","Labores a realizar","area"],["honorario","Honorario $","number"],["pago","Forma y fecha de pago (ej: al término de cada feria)"],["desde","Inicio","date"],["hasta","Término","date"],["ciudad","Ciudad"]],
  texto:(d,e)=>({intro:`En ${d.ciudad||B}, a ${largaIso()}, entre LAS TRES BRUJITAS SpA, RUT ${e.rut||B}, con domicilio en ${e.dir||B}, en adelante «la Contratante», y ${d.nombre||B}, RUT ${d.rut||B}, con domicilio en ${d.dir||B}, en adelante «el Prestador», se ha convenido el siguiente contrato de prestación de servicios a honorarios:`,
   claus:[["PRIMERO (Objeto)",`La Contratante encomienda al Prestador la realización de las siguientes labores: ${d.funciones||B}.`],
    ["SEGUNDO (Honorarios)",`La Contratante pagará al Prestador ${monto(d.honorario)}, ${d.pago||B}. El Prestador emitirá la boleta de honorarios correspondiente, con la retención de impuesto que establezca la ley.`],
    ["TERCERO (Vigencia)",`El contrato regirá desde el ${d.desde?largaIso(d.desde):B} hasta el ${d.hasta?largaIso(d.hasta):B}.`],
    ["CUARTO (Naturaleza)","Las partes dejan constancia de que este contrato es de naturaleza civil, que el Prestador ejecuta sus labores con independencia y que entre ellas no existe vínculo de subordinación ni dependencia."],
    ["QUINTO (Reserva)","El Prestador mantendrá reserva sobre la información comercial de la Contratante, como proveedores, costos y clientes."],
    ["SEXTO (Término)","Cualquiera de las partes podrá poner término al contrato avisando por escrito con 5 días de anticipación."],
    ["SÉPTIMO (Domicilio)",`Las partes fijan su domicilio en la ciudad de ${d.ciudad||B} y se someten a la jurisdicción de sus tribunales ordinarios de justicia.`]],
   fin:"El presente contrato se firma en dos ejemplares de igual tenor, quedando uno en poder de cada parte.",
   firmas:[["Las Tres Brujitas SpA","p.p. La Contratante"],[d.nombre||"El Prestador","RUT "+(d.rut||B)]]})},
 recibo:{n:"Recibo de pago",pre:"RC",titulo:"RECIBO DE PAGO",quien:d=>d.nombre,
  campos:[["nombre","Recibimos de (nombre)"],["rut","RUT"],["monto","Monto $","number"],["concepto","Por concepto de"],["pago","Forma de pago (efectivo, transferencia…)"]],
  texto:(d,e)=>({monto:money(d.monto),intro:`Recibimos de ${d.nombre||B}${d.rut?", RUT "+d.rut:""}, la suma de ${monto(d.monto)}, por concepto de ${d.concepto||B}.${d.pago?" Forma de pago: "+d.pago+".":""}`,claus:[],fin:"",
   firmas:[["Las Tres Brujitas SpA",e.rut?"RUT "+e.rut:""]]})}
};
const dTipo=$("#dTipo");dTipo.innerHTML=Object.entries(TPL).map(([k,t])=>`<option value="${k}">${t.n}</option>`).join("");
let dId=null,dNum=null,dT=null;
function dCampos(vals={}){const T=TPL[dTipo.value];
  $("#dCampos").innerHTML=T.campos.map(([k,lab,t])=>t==="area"?`<label class="mut">${lab}</label><textarea id="df_${k}" rows="3">${esc(vals[k]||"")}</textarea>`:`<label class="mut">${lab}</label><input id="df_${k}" type="${t||"text"}" ${t==="number"?'inputmode="numeric"':""} value="${esc(vals[k]??"")}">`).join("")}
dTipo.onchange=()=>{dId=dNum=dT=null;$("#dEdit").hidden=true;dCampos()};
const leeD=()=>Object.fromEntries(TPL[dTipo.value].campos.map(([k,,t])=>{const v=$("#df_"+k).value.trim();return [k,t==="number"?(+v||0):v]}));
const htmlDocu=q=>{const T=TPL[q.tipo],r=T.texto(q.datos,C.empresa());
  return docHTML({titulo:T.titulo,meta:["N° "+q.num,"Fecha: "+fecha(new Date(q.t))],pie:C.PIE,
    cuerpo:`<div class="cz-txt">${r.monto?`<p class="cz-monto">${esc(r.monto)}</p>`:""}<p>${esc(r.intro)}</p>${r.claus.map(([t,x])=>`<p><b>${esc(t)}:</b> ${esc(x)}</p>`).join("")}${r.fin?`<p>${esc(r.fin)}</p>`:""}</div><div class="cz-firmas">${r.firmas.map(f=>`<div><i></i><b>${esc(f[0])}</b><span>${esc(f[1]||"")}</span></div>`).join("")}</div>`})};
const imprimeD=q=>imprimeHTML(htmlDocu(q),TPL[q.tipo].n+" "+q.num+(TPL[q.tipo].quien(q.datos)?" - "+TPL[q.tipo].quien(q.datos):""));
function guardaD(){const tipo=dTipo.value;if(!dNum)dNum=siguiente(TPL[tipo].pre,documentos);if(!dId){dId=uid();dT=ahora()}
  const q={id:dId,num:dNum,t:dT,tipo,datos:leeD()};store.save("documentos",q);const e=$("#dEdit");e.textContent="Guardado como N° "+q.num;e.hidden=false;return q}
$("#dPdf").onclick=()=>imprimeD(guardaD());
$("#dGuarda").onclick=()=>toast("Guardado: N° "+guardaD().num);
$("#dVacia").onclick=()=>{dId=dNum=dT=null;$("#dEdit").hidden=true;dCampos()};
const verDoc=subtabs("#documentos");
function reciboDe(v){ir("documentos");verDoc("nuevo");dId=dNum=dT=null;$("#dEdit").hidden=true;dTipo.value="recibo";dCampos({nombre:v.nombre||"",rut:v.rut||"",monto:v.monto||"",concepto:v.concepto||""});scrollTo({top:0})}
function pintaDocs(){
  $("#dLista").innerHTML=[...documentos].sort((a,b)=>b.t-a.t).map(q=>{const T=TPL[q.tipo];return `<div class="card"><div class="item"><div><b>${esc(q.num)}</b> · ${esc(T.n)}<br><small>${esc(T.quien(q.datos)||"Sin nombre")} · ${fecha(new Date(q.t))}</small></div></div>
    <div class="row" style="margin-top:10px"><button class="btn s mini" data-da="${q.id}">Abrir</button><button class="btn s mini" data-dp="${q.id}">PDF</button><button class="btn r" data-dx="${q.id}" style="margin-left:auto">✕</button></div></div>`}).join("")||vacio("Aún no hay documentos guardados.");
  const f=id=>documentos.find(x=>x.id===id);
  $$("[data-da]").forEach(b=>b.onclick=()=>{const q=f(b.dataset.da);dTipo.value=q.tipo;dCampos(q.datos);dId=q.id;dNum=q.num;dT=q.t;const e=$("#dEdit");e.textContent="Editando N° "+q.num;e.hidden=false;verDoc("nuevo");scrollTo({top:0})});
  $$("[data-dp]").forEach(b=>b.onclick=()=>imprimeD(f(b.dataset.dp)));
  $$("[data-dx]").forEach(b=>b.onclick=()=>{if(confirm("¿Borrar este documento?")){if(dId===b.dataset.dx){dId=dNum=dT=null}store.del("documentos",b.dataset.dx)}})}

// ================= CAJA =================
let gasTocado=false,cajaInit=false;
const hoyCaja=()=>{const h=dia(ahora()),v=get("ventas").filter(x=>dia(x.t)===h),por=p=>v.filter(x=>x.pago===p).reduce((s,x)=>s+x.total,0);
  return {h,ef:por("Efectivo"),de:por("Débito"),tr:por("Transferencia"),gas:get("gastos").filter(g=>dia(g.t)===h).reduce((s,g)=>s+g.monto,0)}};
function calcCaja(){const k=hoyCaja(),fondo=+$("#cjFondo").value||0,gas=+$("#cjGas").value||0,esp=fondo+k.ef-gas,ct=$("#cjCont").value;
  $("#cjEsp").textContent=money(esp);
  const dif=ct===""?null:(+ct)-esp,el=$("#cjDif");el.textContent=dif===null?"—":(dif>0?"+":"")+money(dif).replace("$-","-$");el.className=dif===null||dif===0?"":dif>0?"mas":"menos";
  return {k,fondo,gas,esp,ct,dif}}
function pintaCaja(){const k=hoyCaja();
  numTo("#cjEf",k.ef);numTo("#cjDe",k.de);numTo("#cjTr",k.tr);
  if(!gasTocado)$("#cjGas").value=k.gas||"";
  const ya=cierres.find(c=>c.id==="c"+k.h);
  if(ya&&!cajaInit){cajaInit=true;$("#cjFondo").value=ya.fondo||"";$("#cjGas").value=ya.gas||"";gasTocado=true;$("#cjCont").value=ya.contado??"";$("#cjNota").value=ya.nota||""}
  $("#cjOk").textContent=ya?"Actualizar cierre de hoy":"Cerrar caja";calcCaja();
  $("#cjHist").innerHTML=[...cierres].sort((a,b)=>b.fecha.localeCompare(a.fecha)).slice(0,14).map(c=>`<tr><td>${fmtIso(c.fecha)}</td><td class="n">${money(c.esperado)}</td><td class="n">${money(c.contado)}</td><td class="n ${c.dif>0?"mas":c.dif<0?"menos":""}">${c.dif>0?"+":""}${money(c.dif).replace("$-","-$")}</td></tr>`).join("")||"<tr><td colspan='4' class='mut' style='text-align:center'>Sin cierres todavía</td></tr>"}
["#cjFondo","#cjCont"].forEach(s=>$(s).oninput=calcCaja);$("#cjGas").oninput=()=>{gasTocado=true;calcCaja()};
$("#cjOk").onclick=()=>{const r=calcCaja();if(r.ct==="")return toast("Anota el efectivo que contaste",true);
  store.save("cierres",{id:"c"+r.k.h,fecha:r.k.h,t:ahora(),fondo:r.fondo,efectivo:r.k.ef,debito:r.k.de,transferencia:r.k.tr,gas:r.gas,esperado:r.esp,contado:+r.ct,dif:r.dif,nota:$("#cjNota").value.trim()});
  toast(r.dif===0?"Caja cuadrada ✅":"Caja cerrada con diferencia de "+money(r.dif))};

// ================= AJUSTES: usuarios y respaldo =================
const mail=()=>(auth&&auth.currentUser&&auth.currentUser.email||"").toLowerCase();
function aplicaRol(){
  if(!auth){document.body.classList.remove("v");return}
  const u=usuarios.find(x=>x.id===mail()),v=!!u&&u.rol==="vendedor";document.body.classList.toggle("v",v);
  if(v){const on=document.querySelector("section.on");if(on&&document.querySelector('#nav button[data-t="'+on.id+'"].solo-d'))ir("vender")}
  $("#rolTxt").textContent=auth?"Sesión: "+(mail()||"—")+" · "+(v?"Vendedor":"Dueña"):""}
function pintaUsers(){
  $("#uLista").innerHTML=usuarios.map(u=>`<div class="card item"><div><b>${esc(u.id)}</b><br><small>${u.rol==="vendedor"?"Vendedor: solo vende, cotiza y cierra caja":"Dueña: acceso completo"}</small></div>${u.id===mail()?"<small class='mut'>(tú)</small>":`<button class="btn r" data-ux="${esc(u.id)}">✕</button>`}</div>`).join("")||vacio("Todos los usuarios tienen acceso completo (dueña).");
  $$("[data-ux]").forEach(b=>b.onclick=()=>{if(confirm("¿Quitar este usuario de la lista? Volverá a tener acceso completo."))store.del("usuarios",b.dataset.ux)})}
$("#uAdd").onclick=()=>{const m=$("#uMail").value.trim().toLowerCase();if(!/.+@.+\..+/.test(m))return toast("Escribe el correo completo",true);if(m===mail())return toast("No puedes cambiar tu propio rol",true);
  store.save("usuarios",{id:m,rol:$("#uRol").value});$("#uMail").value="";toast("Guardado")};
const COLS=["productos","ventas","gastos","pedidos","cotizaciones","clientes","proveedores","ordenes","documentos","cierres","usuarios","ferias","solicitudes"];
const datosDe=n=>({clientes,proveedores,ordenes,documentos,cierres,usuarios}[n])||get(n);
const plano=o=>{const r={};for(const k in o){const v=o[k];r[k]=v&&typeof v==="object"?JSON.stringify(v):(k==="t"&&typeof v==="number"?new Date(v).toLocaleString("es-CL"):v)}return r};
const baja=(blob,nombre)=>{const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=nombre;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)};
$("#bkJson").onclick=()=>{const o={fecha:new Date().toISOString()};COLS.forEach(c=>o[c]=datosDe(c));baja(new Blob([JSON.stringify(o,null,1)],{type:"application/json"}),"respaldo-brujitas-"+dia(ahora())+".json");toast("Respaldo descargado")};
const cargaXLSX=()=>window.XLSX?Promise.resolve(window.XLSX):new Promise((ok,mal)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";s.onload=()=>ok(window.XLSX);s.onerror=()=>mal(new Error("sin script"));document.head.appendChild(s)});
$("#bkXlsx").onclick=async()=>{toast("Preparando Excel…");
  try{const X=await cargaXLSX(),wb=X.utils.book_new();
    COLS.forEach(c=>{const f=datosDe(c).map(plano);if(f.length)X.utils.book_append_sheet(wb,X.utils.json_to_sheet(f),c.slice(0,31))});
    if(!wb.SheetNames.length)return toast("No hay datos para exportar",true);
    X.writeFile(wb,"respaldo-brujitas-"+dia(ahora())+".xlsx");toast("Excel descargado")}
  catch(e){console.error(e);toast("No se pudo crear el Excel (¿sin internet?). Descargué el respaldo en JSON.",true);$("#bkJson").click()}};

// ================= conexión con la app =================
const refresca=()=>{pintaClientes();pintaProv();pintaCaja();pintaSelOC();pintaOCReg();if($("#compras").classList.contains("on"))pintaRep();
  $("#dlCli").innerHTML=clientes.map(c=>`<option value="${esc(c.nombre)}">`).join("");$("#dlProv").innerHTML=proveedores.map(c=>`<option value="${esc(c.nombre)}">`).join("");$("#oProv").setAttribute("list","dlProv")};
let ini=false;
return {
  clienteAuto,aceptada,reciboDe,r:()=>{if(ini)refresca()},
  iniciar(){ini=true;
    if(auth)document.body.classList.add("v");   // hasta saber el rol, se muestra la vista reducida
    const L=(c,f)=>store.listen(c,a=>{f(a);refresca();pintaDocs();pintaUsers()});
    L("clientes",a=>clientes=a);L("proveedores",a=>proveedores=a);L("ordenes",a=>ordenes=a);L("documentos",a=>documentos=a);L("cierres",a=>cierres=a);
    L("usuarios",a=>{usuarios=a;aplicaRol()});
    pintaOC();dCampos();
  }}
}
