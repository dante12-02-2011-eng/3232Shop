const $=s=>document.querySelector(s);
const isProductsPage=location.pathname.endsWith("products.html");
let products=[],config={},feedbacks=[],usdPerArs=null,isAdmin=false,activeCategory="Todos",searchTerm="",stockOnly=false,cart=JSON.parse(localStorage.getItem("ta_cart")||"[]"),me=null,activeProduct=null,selectedVariant=null,detailQty=1,authMode="login";
const money=n=>"$"+Number(n||0).toLocaleString("es-AR");
const usd=n=>usdPerArs?"US$ "+(Number(n||0)*usdPerArs).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}):"";
const priceLabel=n=>`${money(n)}${usdPerArs?` <small class="usd-price">${usd(n)}</small>`:""}`;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(url,opts={}){const r=await fetch(url,{credentials:"same-origin",...opts,headers:{...(opts.body instanceof FormData?{}:{"Content-Type":"application/json"}),...(opts.headers||{})}});let d={};try{d=await r.json()}catch{}if(!r.ok)throw Error(d.error||"Ocurrió un error.");return d}
function toast(t){$("#toast").textContent=t;$("#toast").classList.add("show");setTimeout(()=>$("#toast").classList.remove("show"),2600)}
function persist(){localStorage.setItem("ta_cart",JSON.stringify(cart));renderCart()}
function openModal(id){closeAll();$("#overlay").classList.add("show");$("#"+id).classList.add("show")}
function closeAll(){$(".drawer").classList.remove("open");document.querySelectorAll(".modal").forEach(x=>x.classList.remove("show"));$("#overlay").classList.remove("show")}
function openCart(){$("#overlay").classList.add("show");$("#cartDrawer").classList.add("open")}
function categories(){return ["Todos",...new Set(products.map(p=>p.category))]}
function renderFilters(active=activeCategory){
 activeCategory=active;
 $("#filters").innerHTML=categories().map((c,i)=>`<button class="filter ${c===active?"active":""}" data-category="${esc(c)}">${i===0?"✦":"◇"} &nbsp;${esc(c)}</button>`).join("");
 $("#filters").querySelectorAll("button").forEach(b=>b.onclick=()=>{renderFilters(b.dataset.category);renderProducts()});
}
function renderProducts(){
 const cat=activeCategory;
 let list=(cat==="Todos"||cat==="All Products")?products:products.filter(p=>p.category===cat);
 if(searchTerm)list=list.filter(p=>(p.name+" "+p.category+" "+p.description).toLowerCase().includes(searchTerm));
 if(stockOnly)list=list.filter(p=>p.variants.some(v=>Number(v.stock)>0));
 const prices=list.flatMap(p=>p.variants.map(v=>Number(v.price))).filter(Number.isFinite);
 const from=prices.length?Math.min(...prices):null;
 const icon=(cat==="Todos"||cat==="All Products")?"✦":/netflix|stream/i.test(cat)?"N":/discord/i.test(cat)?"◈":/software|windows/i.test(cat)?"▣":"✧";
 $("#categoryBanner").innerHTML=`<div class="category-symbol">${icon}</div><div class="category-title"><h3>${(cat==="Todos"||cat==="All Products")?"Todos los productos":esc(cat)}</h3><p>${list.length} ${list.length===1?"producto":"productos"} <span>·</span> ${from!==null?`desde <b>${priceLabel(from)}</b>`:"consultá precios"}</p></div><div class="category-side">TERMINAL <b>ARG</b><small>CATÁLOGO DIGITAL</small></div>`;
 if(!isProductsPage)list=list.slice(0,4);
 $("#productGrid").innerHTML=list.length?list.map((p)=>{
  const stock=p.variants.reduce((a,v)=>a+Number(v.stock||0),0),price=Math.min(...p.variants.map(v=>Number(v.price)));
  const isNetflix=/netflix/i.test(p.name)||/netflix/i.test(p.category);
  const image=p.image?`<img src="${esc(p.image)}" alt="${esc(p.name)}">`:isNetflix?`<img src="/netflix-art.png" alt="${esc(p.name)}">`:`<div class="placeholder">${esc(p.name.slice(0,1).toUpperCase())}</div>`;
  const accents={red:"#ff263f",blue:"#348bff",green:"#28e68a",purple:"#a66bff",gold:"#ffc247",cyan:"#35dfff",pink:"#ff55b8",white:"#f4f6ff"};
  const accent=accents[p.accentColor]||accents.red;
  return `<article class="product-card" style="--product-accent:${accent}" data-id="${esc(p.id)}"><div class="product-image ${isNetflix&&!p.image?"netflix-fallback":""}">${image}<span class="image-kicker">${esc(p.category).toUpperCase()}</span></div><div class="product-info"><div class="product-meta"><span class="product-brand"><i>${esc(p.name.slice(0,1).toUpperCase())}</i>${esc(p.category).toUpperCase()}</span><span class="stock-pill ${stock>0?"available":"unavailable"}"><i></i>${stock>0?"En stock":"Sin stock"}</span></div><h3>${esc(p.name)}</h3><div class="product-description">${esc(p.description||"Producto digital con entrega rápida")}</div><div class="product-bottom"><div><small>PRECIO</small><b>${priceLabel(price)}</b></div><span class="product-arrow">↗</span></div></article>`
 }).join(""):`<div class="empty-catalog"><b>No encontramos productos.</b><span>Probá con otra búsqueda o cambiá los filtros.</span></div>`;
 $("#productGrid").querySelectorAll(".product-card").forEach(c=>c.onclick=()=>showProduct(c.dataset.id));
}
function showProduct(id){activeProduct=products.find(p=>p.id===id);if(!activeProduct)return;selectedVariant=activeProduct.variants.find(v=>v.stock>0)||activeProduct.variants[0];detailQty=1;renderDetail();openModal("productModal")}
function renderDetail(){const p=activeProduct;$("#productDetail").innerHTML=`<div class="detail-layout"><div class="detail-image">${p.image?`<img src="${esc(p.image)}">`:`<div class="placeholder">${esc(p.name[0])}</div>`}</div><div class="detail-content"><div class="eyebrow">${esc(p.category)}</div><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p><b>Variant</b><div class="variant-list">${p.variants.map(v=>`<button class="variant ${v.id===selectedVariant.id?"selected":""}" data-variant="${v.id}" ${v.stock<=0?"disabled":""}><b>${esc(v.name)}</b><small>${v.stock>0?v.stock+" in stock":"Sin stock"}</small><strong>${priceLabel(v.price)}</strong></button>`).join("")}</div><div class="qty-row"><b>Quantity</b><div><button id="qtyMinus">−</button> &nbsp; <b>${detailQty}</b> &nbsp; <button id="qtyPlus">+</button></div></div><div class="hero-actions"><button class="btn dark" id="addCart">Agregar al carrito　＋</button><button class="btn light" id="buyNow">Comprar ahora →</button></div></div></div>`;
$("#productDetail").querySelectorAll("[data-variant]").forEach(b=>b.onclick=()=>{selectedVariant=p.variants.find(v=>v.id===b.dataset.variant);detailQty=1;renderDetail()});
$("#qtyMinus").onclick=()=>{detailQty=Math.max(1,detailQty-1);renderDetail()};$("#qtyPlus").onclick=()=>{detailQty=Math.min(selectedVariant.stock,detailQty+1);renderDetail()};
$("#addCart").onclick=()=>{addToCart(p,selectedVariant,detailQty);closeAll();toast("Producto agregado al carrito.")};
$("#buyNow").onclick=()=>{addToCart(p,selectedVariant,detailQty);closeAll();startCheckout()};
}
function addToCart(p,v,q){const old=cart.find(x=>x.productId===p.id&&x.variantId===v.id);if(old)old.quantity=Math.min(v.stock,old.quantity+q);else cart.push({productId:p.id,variantId:v.id,quantity:q});persist()}
function renderCart(){const count=cart.reduce((a,x)=>a+x.quantity,0);$("#cartCount").textContent=count;let total=0;$("#cartItems").innerHTML=cart.length?cart.map((x,i)=>{const p=products.find(p=>p.id===x.productId),v=p?.variants.find(v=>v.id===x.variantId);if(!p||!v)return "";total+=v.price*x.quantity;return `<div class="cart-line"><div><b>${esc(p.name)}</b><small>${esc(v.name)} · ${x.quantity} × ${money(v.price)}</small></div><div><b>${priceLabel(v.price*x.quantity)}</b><br><button data-remove="${i}">Quitar</button></div></div>`}).join(""):`<div class="loading">Tu carrito está vacío.</div>`;$("#cartTotal").innerHTML=priceLabel(total);$("#cartItems").querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{cart.splice(Number(b.dataset.remove),1);persist()})}
function startCheckout(){if(!cart.length)return toast("Tu carrito está vacío.");if(!me){closeAll();openAuth();return toast("Ingresá a tu cuenta para continuar.")}let total=cart.reduce((a,x)=>{const p=products.find(p=>p.id===x.productId),v=p?.variants.find(v=>v.id===x.variantId);return a+(v?v.price*x.quantity:0)},0);$("#checkoutSummary").innerHTML=`<div class="payment-info">Tu pedido: <strong>${cart.reduce((a,x)=>a+x.quantity,0)} artículo(s)</strong> · Total <strong>${priceLabel(total)}</strong></div>`;updatePaymentInfo();openModal("checkoutModal")}
function updatePaymentInfo(){const method=$("#payMethod").value;const msg=method==="mp"?`Transferí a Mercado Pago (alias): <strong>${esc(config.mpAlias||"Configurar alias desde admin")}</strong>`:method==="ltc"?`Wallet Litecoin (LTC):<br><strong>${esc(config.ltcWallet||"Configurar wallet desde admin")}</strong>`:`Se descontará de tu saldo disponible: <strong>${money(me?.balance||0)}</strong>`;$("#paymentInfo").innerHTML=msg}
function openAuth(){authMode="login";renderAuth();openModal("authModal")}
function renderAuth(){const reg=authMode==="register";$("#authTitle").textContent=reg?"Crear cuenta":"Mi cuenta";$("#authDesc").textContent=reg?"Registrate para comprar y administrar tu saldo.":"Ingresá para gestionar tus compras y saldo.";$("#registerFields").classList.toggle("hidden",!reg);$("#authForm").classList.remove("hidden");$("#toggleAuth").classList.remove("hidden");$("#toggleAuth").textContent=reg?"¿Ya tenés cuenta? Iniciar sesión":"¿No tenés cuenta? Crear cuenta";$("#authSubmit").textContent=reg?"Crear cuenta":"Ingresar"}
async function refreshMe(){const d=await api("/api/me");me=d.user;isAdmin=!!d.admin;$("#accountBtn").innerHTML=me?`◉ <span>${esc(me.username)}</span>`:"◉ <span>Mi cuenta</span>";renderHomeOrders();}
$("#authForm").onsubmit=async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{const d=await api(authMode==="register"?"/api/register":"/api/login",{method:"POST",body:JSON.stringify(data)});me=d.user;isAdmin=!!d.admin;closeAll();$("#accountBtn").innerHTML=`◉ <span>${esc(me.username)}</span>`;toast("Sesión iniciada correctamente.");renderHomeOrders();if(cart.length&&!isAdmin)startCheckout()}catch(err){toast(err.message)}};
$("#toggleAuth").onclick=()=>{authMode=authMode==="login"?"register":"login";renderAuth()};
$("#accountBtn").onclick=async()=>{
 if(!me){openAuth();return}
 if(isAdmin){
  const html=`<div class="eyebrow">CUENTA DE ADMINISTRADOR</div><h2>${esc(me.username)}</h2><p class="muted">Tenés una sesión de administrador activa.</p><a class="btn btn-primary full admin-entry" href="/admin.html">⚙ Entrar al panel de administración</a><button class="text-btn" id="logoutBtn">Cerrar sesión</button>`;
  $("#authForm").classList.add("hidden");$("#toggleAuth").classList.add("hidden");$("#accountInfo").innerHTML=html;$("#accountInfo").classList.remove("hidden");$("#authTitle").textContent="Administración";$("#authDesc").textContent="";openModal("authModal");
  $("#logoutBtn").onclick=async()=>{await api("/api/logout",{method:"POST"});me=null;isAdmin=false;closeAll();$("#accountInfo").classList.add("hidden");$("#authForm").classList.remove("hidden");await refreshMe();toast("Sesión cerrada.")};
  return;
 }
 location.href="/my-purchases.html";
};
$("#topupForm").onsubmit=async e=>{e.preventDefault();try{await api("/api/topups",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});closeAll();toast("Recarga enviada para aprobación.")}catch(err){toast(err.message)}};
$("#checkoutForm").onsubmit=async e=>{e.preventDefault();try{const data=Object.fromEntries(new FormData(e.target));const d=await api("/api/orders",{method:"POST",body:JSON.stringify({...data,items:cart})});cart=[];persist();closeAll();toast("Pedido "+d.order.id+" enviado. Esperá la aprobación.");}catch(err){toast(err.message)}};
$("#payMethod").onchange=updatePaymentInfo;$("#checkoutBtn").onclick=()=>{closeAll();startCheckout()};$("#cartBtn").onclick=openCart;$("#overlay").onclick=closeAll;document.querySelectorAll("[data-close]").forEach(b=>b.onclick=closeAll);
$("#menuBtn").onclick=()=>document.querySelector("nav").classList.toggle("open");
if($("#openPurchases"))$("#openPurchases").onclick=()=>location.href="/my-purchases.html";
if($("#ordersLogin"))$("#ordersLogin").onclick=()=>$("#accountBtn").click();
async function renderHomeOrders(){const p=$("#homePending");if(!p)return;if(isAdmin){p.textContent="—";$("#homeDelivered").textContent="—";$("#homeTotal").textContent="—";$("#ordersWelcome").textContent="Sesión de administrador activa. Entrá al panel para gestionar pedidos.";$("#ordersLogin").classList.add("hidden");return;}if(!me){p.textContent="—";$("#homeDelivered").textContent="—";$("#homeTotal").textContent="—";$("#ordersWelcome").textContent="Ingresá a tu cuenta para consultar tus pedidos.";$("#ordersLogin").classList.remove("hidden");return;}try{const orders=await api("/api/my-orders");p.textContent=orders.filter(o=>o.status==="pending").length;$("#homeDelivered").textContent=orders.filter(o=>o.status==="approved").length;$("#homeTotal").textContent=orders.length;$("#ordersWelcome").textContent=`Hola ${me.username}, acá tenés el resumen de tus pedidos.`;$("#ordersLogin").classList.add("hidden");}catch(e){$("#ordersWelcome").textContent="No se pudo cargar el resumen.";}}

async function loadFeedback(){const host=$("#feedbackList");if(!host)return;try{feedbacks=await api("/api/feedback");host.innerHTML=feedbacks.length?feedbacks.map(f=>`<article class="feedback-card"><div class="feedback-user"><span class="feedback-avatar">${esc((f.username||"U").slice(0,1).toUpperCase())}</span><div><b>${esc(f.username)}</b><small>${new Date(f.createdAt).toLocaleDateString("es-AR")}</small></div><span class="verified-mark">✓</span></div><div class="feedback-rating">${"★".repeat(f.rating)}${"☆".repeat(5-f.rating)}</div><p>“${esc(f.comment)}”</p></article>`).join(""):`<div class="feedback-empty">Todavía no hay opiniones. ¡Sé el primero en compartir tu experiencia!</div>`}catch(e){host.innerHTML=`<div class="feedback-empty">No se pudieron cargar las opiniones.</div>`}}
const feedbackForm=$("#feedbackForm");if(feedbackForm)feedbackForm.onsubmit=async e=>{e.preventDefault();if(!me){toast("Iniciá sesión para dejar tu feedback.");openAuth();return}try{await api("/api/feedback",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(feedbackForm)))});feedbackForm.reset();toast("¡Gracias! Tu feedback ya está publicado.");await loadFeedback()}catch(err){toast(err.message)}};

async function init(){try{[products,config]=await Promise.all([api("/api/products"),api("/api/config")]);try{const fx=await api("/api/exchange-rate");usdPerArs=Number(fx.arsToUsd)||null;}catch(e){usdPerArs=null;}if($("#discordBtn"))$("#discordBtn").href=config.discord||"#";if($("#discordBtn2"))$("#discordBtn2").href=config.discord||"#";renderFilters();renderProducts();renderCart();await refreshMe();
 if(!isProductsPage){["#productSearch","#stockOnly","#filters","#categoryBanner"].forEach(sel=>{const el=$(sel);if(el)el.style.display="none"});}
 const search=$("#productSearch"),only=$("#stockOnly");
 if(search)search.addEventListener("input",()=>{searchTerm=search.value.trim().toLowerCase();renderProducts()});
 if(only)only.addEventListener("change",()=>{stockOnly=only.checked;renderProducts()});
 }catch(e){$("#productGrid").innerHTML=`<div class="loading">${esc(e.message)}</div>`}}
init();
