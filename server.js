require("dotenv").config();
const express = require("express");
const session = require("express-session");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");
const https = require("https");

const app = express();
const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA = path.join(ROOT, "data", "store.json");
const UPLOADS = path.join(ROOT, "uploads");
// Crear la carpeta de imágenes automáticamente antes de que Multer intente guardar archivos.
fs.mkdirSync(UPLOADS, { recursive: true });
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "TerminalARG2026!";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || ADMIN_USER;
const MP_ALIAS = process.env.MP_ALIAS || "terminal.arg.mp";
const LTC_WALLET = process.env.LTC_WALLET || "PEGAR_TU_WALLET_LTC";

const seed = {
  users: [],
  products: [
    { id:"p1", name:"Windows 11 Pro", category:"Software", description:"Licencia digital con entrega rápida y soporte.", image:"", variants:[{id:"v1",name:"1 PC",price:3500,stock:8,accounts:["WIN11-XXXX-XXXX-XXXX"]},{id:"v2",name:"2 PC",price:5900,stock:5,accounts:[]}], active:true },
    { id:"p2", name:"Netflix Premium", category:"Streaming", description:"Cuenta digital. Consultá disponibilidad antes de comprar.", image:"", variants:[{id:"v3",name:"30 días",price:4200,stock:5,accounts:[]},{id:"v4",name:"Compartida",price:2200,stock:12,accounts:[]}], active:true },
    { id:"p3", name:"Discord Nitro", category:"Discord", description:"Producto digital con entrega luego de la aprobación.", image:"", variants:[{id:"v5",name:"1 mes",price:6500,stock:4,accounts:[]}], active:true }
  ],
  orders: [],
  topups: [],
  settings: { storeName:"TERMINAL ARG", mpAlias:MP_ALIAS, ltcWallet:LTC_WALLET, discord:"https://discord.gg/ASTRALARG" }
};
function load() {
  try { return JSON.parse(fs.readFileSync(DATA, "utf8")); }
  catch { fs.writeFileSync(DATA, JSON.stringify(seed,null,2)); return structuredClone(seed); }
}
let db = load();
if (!Array.isArray(db.feedback)) { db.feedback = []; }
function save(){ fs.writeFileSync(DATA, JSON.stringify(db,null,2)); }
function safeUser(u){ return {id:u.id,username:u.username,email:u.email,balance:u.balance,createdAt:u.createdAt}; }
function auth(req,res,next){ if(!req.session.userId) return res.status(401).json({error:"Iniciá sesión para continuar."}); next(); }
function admin(req,res,next){ if(!req.session.isAdmin) return res.status(403).json({error:"Acceso denegado."}); next(); }
const storage = multer.diskStorage({
  destination: (_,__,cb)=>cb(null,UPLOADS),
  filename: (_,file,cb)=>cb(null,Date.now()+"-"+file.originalname.replace(/[^a-zA-Z0-9._-]/g,"_"))
});
const upload = multer({storage,limits:{fileSize:10*1024*1024}});

app.use(express.json({limit:"2mb"}));
app.use(express.urlencoded({extended:true}));
app.use(session({secret:process.env.SESSION_SECRET||"terminal-arg-dev-secret-change-me",resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"lax",maxAge:7*24*60*60*1000}}));
app.use("/uploads",express.static(UPLOADS));
app.use(express.static(path.join(ROOT,"public")));

app.get("/api/config",(req,res)=>res.json(db.settings));
let exchangeCache={rate:null,updatedAt:null,expiresAt:0};
function getArsUsdRate(){
  return new Promise((resolve,reject)=>{
    const request=https.get("https://open.er-api.com/v6/latest/ARS",{headers:{"User-Agent":"TerminalARG/1.0"}},response=>{
      let body="";response.setEncoding("utf8");response.on("data",chunk=>body+=chunk);
      response.on("end",()=>{try{const json=JSON.parse(body);const rate=Number(json?.rates?.USD);if(!response.statusCode||response.statusCode>=400||!Number.isFinite(rate)||rate<=0)throw Error("Cotización no disponible");resolve(rate)}catch(e){reject(e)}});
    });request.setTimeout(7000,()=>request.destroy(new Error("Timeout cotización")));request.on("error",reject);
  });
}
app.get("/api/exchange-rate",async(req,res)=>{
  if(exchangeCache.rate&&Date.now()<exchangeCache.expiresAt)return res.json({arsToUsd:exchangeCache.rate,updatedAt:exchangeCache.updatedAt,cached:true});
  try{const rate=await getArsUsdRate();exchangeCache={rate,updatedAt:new Date().toISOString(),expiresAt:Date.now()+30*60*1000};res.json({arsToUsd:rate,updatedAt:exchangeCache.updatedAt,cached:false});}
  catch(e){if(exchangeCache.rate)return res.json({arsToUsd:exchangeCache.rate,updatedAt:exchangeCache.updatedAt,cached:true,stale:true});res.status(503).json({error:"No se pudo obtener la cotización USD/ARS en este momento."});}
});
app.get("/api/products",(req,res)=>res.json(db.products.filter(p=>p.active)));
app.get("/api/feedback",(req,res)=>res.json((db.feedback||[]).slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt)).slice(0,30)));
app.post("/api/feedback",auth,(req,res)=>{
  const rating=Number(req.body.rating),comment=String(req.body.comment||"").trim();
  if(!Number.isInteger(rating)||rating<1||rating>5||comment.length<5||comment.length>500)return res.status(400).json({error:"Elegí una puntuación y escribí un comentario de 5 a 500 caracteres."});
  const user=db.users.find(x=>x.id===req.session.userId);if(!user)return res.status(401).json({error:"Iniciá sesión para publicar."});
  const item={id:cryptoId(),userId:user.id,username:user.username,rating,comment,createdAt:new Date().toISOString()};db.feedback.unshift(item);save();res.json({feedback:item});
});
app.get("/api/me",(req,res)=>{
  if(req.session.userId){const u=db.users.find(x=>x.id===req.session.userId); if(u)return res.json({user:safeUser(u)});}
  if(req.session.isAdmin)return res.json({admin:true,user:{username:ADMIN_USER,balance:0}});
  res.json({user:null});
});
app.post("/api/register",async(req,res)=>{
  const {username,email,password}=req.body||{};
  if(!username||!email||!password||password.length<6)return res.status(400).json({error:"Completá los campos. La contraseña debe tener al menos 6 caracteres."});
  if(db.users.some(u=>u.email.toLowerCase()===email.toLowerCase()||u.username.toLowerCase()===username.toLowerCase()))return res.status(409).json({error:"Ese usuario o email ya existe."});
  const u={id:cryptoId(),username:String(username).slice(0,32),email:String(email).slice(0,120),password:await bcrypt.hash(password,10),balance:0,createdAt:new Date().toISOString()};
  db.users.push(u);save();req.session.isAdmin=false;req.session.userId=u.id;res.json({user:safeUser(u)});
});
app.post("/api/login",async(req,res)=>{
  const {email,password}=req.body||{};
  if((String(email||"").toLowerCase()===String(ADMIN_USER).toLowerCase()||String(email||"").toLowerCase()===String(ADMIN_EMAIL).toLowerCase()) && password===ADMIN_PASSWORD){req.session.userId=null;req.session.isAdmin=true;return res.json({admin:true,user:{username:ADMIN_USER,email:ADMIN_EMAIL,balance:0}});}
  const u=db.users.find(x=>x.email.toLowerCase()===String(email||"").toLowerCase());
  if(!u||!await bcrypt.compare(password||"",u.password))return res.status(401).json({error:"Email o contraseña incorrectos."});
  req.session.isAdmin=false;req.session.userId=u.id;res.json({user:safeUser(u)});
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));

app.post("/api/orders",auth,(req,res)=>{
  const u=db.users.find(x=>x.id===req.session.userId); if(!u)return res.status(401).json({error:"Sesión inválida."});
  const {items,method,reference}=req.body||{};
  if(!Array.isArray(items)||!items.length||!["mp","ltc","balance"].includes(method))return res.status(400).json({error:"Pedido inválido."});
  let lines=[],total=0;
  for(const item of items){
    const p=db.products.find(x=>x.id===item.productId&&x.active);
    const v=p&&p.variants.find(x=>x.id===item.variantId);
    const qty=Math.max(1,Math.min(20,Number(item.quantity)||1));
    if(!p||!v||v.stock<qty)return res.status(400).json({error:"Stock insuficiente o producto no disponible: "+(p?.name||"producto")});
    lines.push({productId:p.id,productName:p.name,variantId:v.id,variantName:v.name,quantity:qty,unitPrice:v.price});
    total+=v.price*qty;
  }
  if(method==="balance"&&u.balance<total)return res.status(400).json({error:"No tenés saldo suficiente."});
  if(method==="balance")u.balance-=total;
  const order={id:"TA-"+Date.now().toString(36).toUpperCase(),userId:u.id,username:u.username,items:lines,total,method,reference:String(reference||"").slice(0,160),status:"pending",createdAt:new Date().toISOString(),delivery:[]};
  db.orders.unshift(order);save();res.json({order});
});
app.get("/api/my-orders",auth,(req,res)=>res.json(db.orders.filter(o=>o.userId===req.session.userId)));
app.post("/api/topups",auth,(req,res)=>{
  const {amount,method,reference}=req.body||{};const n=Number(amount);
  if(!Number.isFinite(n)||n<100||n>1000000||!["mp","ltc"].includes(method)||!reference)return res.status(400).json({error:"Revisá el monto, método y comprobante/referencia."});
  const u=db.users.find(x=>x.id===req.session.userId);
  const t={id:"REC-"+Date.now().toString(36).toUpperCase(),userId:u.id,username:u.username,amount:n,method,reference:String(reference).slice(0,160),status:"pending",createdAt:new Date().toISOString()};
  db.topups.unshift(t);save();res.json({topup:t});
});

// Admin API
app.get("/api/admin/overview",admin,(req,res)=>res.json({
  users:db.users.map(safeUser),products:db.products,orders:db.orders,topups:db.topups,settings:db.settings,
  stats:{sales:db.orders.filter(o=>o.status==="approved").reduce((a,o)=>a+o.total,0),pending:db.orders.filter(o=>o.status==="pending").length,users:db.users.length,products:db.products.length}
}));
app.post("/api/admin/products",admin,upload.single("image"),(req,res)=>{
  const {id,name,category,description,variants}=req.body;
  if(!name||!category)return res.status(400).json({error:"Nombre y categoría son obligatorios."});
  let parsed=[];try{parsed=JSON.parse(variants||"[]");}catch{return res.status(400).json({error:"Variantes inválidas."});}
  if(!parsed.length)return res.status(400).json({error:"Agregá al menos una variante."});
  const allowedColors=["red","blue","green","purple","gold","cyan","pink","white"];const oldProduct=db.products.find(p=>p.id===id);const accentColor=allowedColors.includes(req.body.accentColor)?req.body.accentColor:(oldProduct?.accentColor||"red");
  const product={id:id||cryptoId(),name,category,description:description||"",accentColor,image:req.file?"/uploads/"+req.file.filename:(req.body.image||""),variants:parsed.map(v=>({id:v.id||cryptoId(),name:String(v.name),price:Number(v.price)||0,stock:(Array.isArray(v.accounts)?v.accounts:[]).length,accounts:Array.isArray(v.accounts)?v.accounts:[]})),active:true};
  const old=db.products.findIndex(p=>p.id===id);
  if(old>=0){product.active=db.products[old].active;if(!req.file&&!req.body.image)product.image=db.products[old].image;db.products[old]=product;}else db.products.unshift(product);
  save();res.json({product});
});
app.delete("/api/admin/products/:id",admin,(req,res)=>{const p=db.products.find(x=>x.id===req.params.id);if(!p)return res.sendStatus(404);p.active=false;save();res.json({ok:true});});
app.post("/api/admin/orders/:id/approve",admin,(req,res)=>{
  const o=db.orders.find(x=>x.id===req.params.id);if(!o)return res.sendStatus(404);if(o.status!=="pending")return res.status(400).json({error:"El pedido ya fue procesado."});
  let deliveries=[];
  for(const line of o.items){const p=db.products.find(x=>x.id===line.productId),v=p&&p.variants.find(x=>x.id===line.variantId);if(!v||v.accounts.length<line.quantity)return res.status(400).json({error:"No hay cuentas suficientes para entregar "+line.productName+"."});}
  for(const line of o.items){const p=db.products.find(x=>x.id===line.productId),v=p.variants.find(x=>x.id===line.variantId);for(let i=0;i<line.quantity;i++)deliveries.push({product:line.productName,variant:line.variantName,account:v.accounts.shift()});v.stock=v.accounts.length;}
  o.delivery=deliveries;o.status="approved";o.approvedAt=new Date().toISOString();save();res.json({order:o});
});
app.post("/api/admin/orders/:id/reject",admin,(req,res)=>{const o=db.orders.find(x=>x.id===req.params.id);if(!o)return res.sendStatus(404);if(o.status!=="pending")return res.status(400).json({error:"El pedido ya fue procesado."});if(o.method==="balance"){const u=db.users.find(x=>x.id===o.userId);if(u)u.balance+=o.total;}o.status="rejected";save();res.json({order:o});});
app.post("/api/admin/topups/:id/approve",admin,(req,res)=>{const t=db.topups.find(x=>x.id===req.params.id);if(!t)return res.sendStatus(404);if(t.status!=="pending")return res.status(400).json({error:"Ya procesada."});const u=db.users.find(x=>x.id===t.userId);if(!u)return res.status(404).json({error:"Usuario inexistente."});u.balance+=t.amount;t.status="approved";save();res.json({topup:t});});
app.post("/api/admin/topups/:id/reject",admin,(req,res)=>{const t=db.topups.find(x=>x.id===req.params.id);if(!t)return res.sendStatus(404);t.status="rejected";save();res.json({topup:t});});
app.post("/api/admin/users/:id/balance",admin,(req,res)=>{const u=db.users.find(x=>x.id===req.params.id),n=Number(req.body.amount);if(!u||!Number.isFinite(n))return res.status(400).json({error:"Datos inválidos."});u.balance=Math.max(0,u.balance+n);save();res.json({user:safeUser(u)});});
app.post("/api/admin/settings",admin,(req,res)=>{for(const k of ["storeName","mpAlias","ltcWallet","discord"])if(typeof req.body[k]==="string")db.settings[k]=req.body[k];save();res.json({settings:db.settings});});

function cryptoId(){return require("crypto").randomBytes(8).toString("hex");}
app.get("*",(req,res)=>res.sendFile(path.join(ROOT,"public","index.html")));
// Devolver errores de carga como JSON para que el panel admin muestre el motivo real.
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "La imagen supera el límite de 10 MB. Elegí una imagen más liviana." });
    }
    return res.status(400).json({ error: "No se pudo subir la imagen: " + err.message });
  }
  console.error("Error del servidor:", err);
  res.status(500).json({ error: "Ocurrió un error al guardar el producto. Revisá la imagen e intentá nuevamente." });
});

app.listen(PORT,()=>console.log(`Terminal ARG listo en http://localhost:${PORT}`));
