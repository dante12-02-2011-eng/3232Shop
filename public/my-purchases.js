const $=s=>document.querySelector(s);
let me=null,orders=[];
const money=n=>"$"+Number(n||0).toLocaleString("es-AR",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(url,opts={}){const r=await fetch(url,{credentials:"same-origin",...opts,headers:{...(opts.body instanceof FormData?{}:{"Content-Type":"application/json"}),...(opts.headers||{})}});let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||"Ocurrió un error.");return d}
function toast(msg){const t=$("#purchaseToast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function statusText(s){return s==="approved"?"Delivered":s==="pending"?"Pending":s==="rejected"?"Rejected":s}
function methodText(m){return m==="ltc"?"Litecoin (LTC)":m==="mp"?"Mercado Pago":m==="balance"?"Saldo Terminal":m||"—"}
function showDashboard(){
 $("#purchaseLogin").classList.add("hidden");$("#purchaseDashboard").classList.remove("hidden");
 $("#purchaseGreeting").textContent=me.email||me.username;
 const pending=orders.filter(o=>o.status==="pending").length;
 $("#purchaseAttention").textContent=pending?`Tenés ${pending} pedido(s) pendiente(s) de revisión. Las credenciales estarán disponibles al aprobarse.`:"You're all set. Nothing needs your attention right now.";
 $("#purchaseBalance").textContent=money(me.balance);$("#purchaseOrderCount").textContent=orders.length;
 $("#purchaseSpent").textContent=money(orders.filter(o=>o.status==="approved").reduce((a,o)=>a+Number(o.total||0),0));renderOrders();
}
function renderOrders(){
 const host=$("#purchaseOrderList");
 if(!orders.length){host.innerHTML='<div class="purchase-empty"><strong>Todavía no tenés compras.</strong>Cuando realices un pedido, va a aparecer acá.</div>';return;}
 host.innerHTML=orders.slice(0,30).map(o=>{const first=o.items?.[0]||{},name=first.productName||"Producto digital";
 const count=o.items?.reduce((a,x)=>a+Number(x.quantity||1),0)||1;
 const icon=/steam/i.test(name)?"S":/hbo|max/i.test(name)?"H":esc(name.slice(0,1).toUpperCase());
 return `<button class="order-row" data-order="${esc(o.id)}"><span class="order-primary"><span class="order-product-icon">${icon}</span><span style="min-width:0"><span class="order-title">${esc(name)}${count>1?" ×"+count:""}</span><span class="order-meta">${esc(o.id)} · ${new Date(o.createdAt).toLocaleDateString("es-AR")}</span></span></span><span class="order-right"><span class="order-status ${esc(o.status)}">${statusText(o.status)}</span><b class="order-price">${money(o.total)}</b></span><span class="order-chevron">›</span></button>`;
 }).join("");
 host.querySelectorAll("[data-order]").forEach(b=>b.onclick=()=>showOrder(b.dataset.order));
}
function splitAccount(raw){
 const value=String(raw||"");
 try{const obj=JSON.parse(value);if(obj&&typeof obj==="object")return {email:obj.email||obj.login||obj.username||"",password:obj.password||obj.pass||"",raw:value};}catch{}
 const i=value.indexOf(":");return i>=0?{email:value.slice(0,i),password:value.slice(i+1),raw:value}:{email:value,password:"",raw:value};
}
function showOrder(id){
 const o=orders.find(x=>x.id===id);if(!o)return;
 $("#purchaseListView").classList.add("hidden");const detail=$("#purchaseDetail");detail.classList.add("active");
 const date=new Date(o.createdAt);
 const lines=(o.items||[]).map(x=>`<div class="detail-info-grid" style="margin:12px 0"><div><small>PRODUCT</small><b>${esc(x.productName)} · ${esc(x.variantName)} × ${Number(x.quantity||1)}</b></div><div><small>UNIT PRICE</small><b>${money(x.unitPrice)}</b></div></div>`).join("");
 const creds=(o.delivery||[]).length?`<div class="credentials-heading"><b>Your login details</b><button class="detail-copy" id="downloadCredentials">↓ Download all .txt</button></div>${o.delivery.map((d,i)=>{const c=splitAccount(d.account);return `<article class="credential-card"><div class="credential-card-head"><b>${esc(d.product||"Producto digital")} ${i+1}</b><span class="order-status approved">Delivered</span></div><div class="credential-field"><span>Email / login</span><strong>${esc(c.email||"—")}</strong></div>${c.password?`<div class="credential-field"><span>Password</span><strong>${esc(c.password)}</strong></div>`:""}<div class="credentials-actions"><button type="button" data-copy="${esc(c.email)}">Copiar email</button>${c.password?`<button type="button" data-copy="${esc(c.password)}">Copiar contraseña</button>`:""}<button type="button" data-copy="${esc(c.raw)}">Copiar datos</button></div></article>`}).join("")}`:
 `<div class="credentials-heading">Your login details</div><div class="detail-note">${o.status==="pending"?"Tu pago está pendiente de revisión. Los datos de acceso aparecerán acá cuando el pedido sea aprobado.":o.status==="rejected"?"Este pedido fue rechazado. Si necesitás ayuda, contactá al soporte.":"No hay credenciales asociadas a esta entrega."}</div>`;
 detail.innerHTML=`<a href="#" class="detail-toplink" id="backToOrders">← All orders</a><article class="detail-order-card"><div class="detail-order-head"><div><h2>${esc((o.items||[]).map(x=>x.productName).join(", ")||"Compra digital")}</h2><div class="detail-sub"><span class="order-status ${esc(o.status)}">${statusText(o.status)}</span><span>${date.toLocaleString("es-AR")}</span></div></div><b class="detail-price">${money(o.total)}</b></div><div class="detail-divider"></div><div class="detail-info-grid"><div><small>ORDER ID</small><b>${esc(o.id)} <button class="detail-copy" data-copy="${esc(o.id)}">▣ Copy</button></b></div><div><small>PAYMENT</small><b>${methodText(o.method)}</b></div></div>${lines}</article><div class="detail-note">${o.status==="approved"?"Tu compra fue entregada. Guardá tus credenciales en un lugar seguro.":o.status==="pending"?"El pago está en revisión. Cuando el administrador apruebe el pedido, la entrega aparecerá en esta página.":"El pedido fue rechazado. Si creés que se trata de un error, contactá al soporte."}</div>${creds}`;
 $("#backToOrders").onclick=e=>{e.preventDefault();detail.classList.remove("active");$("#purchaseListView").classList.remove("hidden")};
 detail.querySelectorAll("[data-copy]").forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);toast("Copiado al portapapeles.")}catch{toast("No se pudo copiar automáticamente.")}});
 const dl=$("#downloadCredentials");if(dl)dl.onclick=()=>{const rows=(o.delivery||[]).map((d,i)=>{const c=splitAccount(d.account);return `CUENTA ${i+1}\nProducto: ${d.product||""}\nEmail/Login: ${c.email}\nPassword: ${c.password}\nDatos: ${c.raw}\n`}).join("\n");const blob=new Blob([`TERMINAL ARG — ${o.id}\n\n${rows}`],{type:"text/plain;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`${o.id}-credenciales.txt`;a.click();URL.revokeObjectURL(a.href)};
}
async function load(){try{const d=await api("/api/me");if(!d.user){$("#purchaseLogin").classList.remove("hidden");$("#purchaseDashboard").classList.add("hidden");return;}if(d.admin){location.href="/admin.html";return;}me=d.user;orders=await api("/api/my-orders");showDashboard()}catch(e){$("#purchaseLogin").classList.remove("hidden");toast(e.message)}}
$("#purchaseLoginForm").onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{const d=await api("/api/login",{method:"POST",body:JSON.stringify(data)});if(d.admin){location.href="/admin.html";return;}me=d.user;orders=await api("/api/my-orders");showDashboard()}catch(err){toast(err.message)}};
$("#purchaseTopup").onclick=()=>location.href="/";load();
