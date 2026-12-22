"use strict";
const $=id=>document.getElementById(id);
const LOCAL="almara-local-ok";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&","<":"<",">":">",'"':"""}[c]));
const hoy=()=>new Date().toISOString().slice(0,10);
const dias=f=>Math.round((new Date(f+"T12:00:00")-new Date(hoy()+"T12:00:00"))/864e5);
const cuando=d=>d<0?`hace ${-d} día${d===-1?"":"s"}`:d===0?"hoy":d===1?"mañana":`en ${d} días`;
const lee=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const volver=new URLSearchParams(location.search).get("volver");
function dentro(){return Nube.configurado()?!!Nube.sesion():localStorage.getItem(LOCAL)==="1"}
function mostrar(){
  if(!dentro()){$("acceso").style.display="flex";$("inicio").style.display="none";$("avisoConf").hidden=Nube.configurado();return}
  if(volver&&volver.startsWith("/")&&!volver.startsWith("//")){location.replace(volver);return}
  $("acceso").style.display="none";$("inicio").style.display="block";pintarInicio();
  Nube.cargarPerfil().catch(()=>{}).then(()=>{pintarInicio();return Nube.sincronizar()}).then(async()=>{try{if(Nube.sesion()&&Nube.esAdmin()){const c=await Nube.api("contactos?select=*&order=creado.desc&limit=500");localStorage.setItem("almara-contactos-cache",JSON.stringify(c))}}catch(e){}pintarInicio();estadoNube()});
}
function estadoNube(){const e=Nube.estado();$("nubeTxt").innerHTML=Nube.configurado()?`<span style="color:${e.c||"#9FB4CF"}">☁︎</span> ${esc(e.t||"Conectando…")}<br><small>${esc((Nube.sesion()||{user:{}}).user.email||"")}</small>`:"Solo en este móvil"}
let CLI_INI=[];
function buscarIni(){const q=$("buscaIni").value.trim().toLowerCase(),r=$("resBusca");if(!q){r.hidden=true;r.innerHTML="";return}
  const sin=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,""),qq=sin(q);
  const L=CLI_INI.filter(c=>sin([c.nombre,c.contacto,c.tel,c.email,c.localidad,c.dir,c.nif].join(" ")).includes(qq)).slice(0,6);
  r.hidden=false;r.innerHTML=L.length?L.map(c=>`<a href="/clientes/?id=${encodeURIComponent(c.id)}"><span class="ic" style="background:#E3F0FC">👤</span><span class="tx"><b>${esc(c.nombre||"Sin nombre")}</b><small>${esc([c.localidad,c.tel].filter(Boolean).join(" · ")||"Ver ficha")}</small></span><span class="fl"></span></a>`).join("")
    :`<div class="vacio">Ningún cliente con «${esc($("buscaIni").value.trim())}».</div><a href="/clientes/?nuevo=1"><span class="ic" style="background:var(--azul);color:#fff">＋</span><span class="tx"><b>Crear cliente nuevo</b></span><span class="fl"></span></a>`}
let prosHecho=false;
function cargarPros(){if(prosHecho)return;prosHecho=true;
  fetch("/data/prospeccion.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{const L=(d&&d.empresas)||[];if(!L.length)return;
    const c=L.filter(e=>e.estado==="Contactado").length;
    $("nPros").textContent=L.length+" empresa"+(L.length>1?"s":"")+(c?" · "+c+" contactada"+(c>1?"s":""):"")}).catch(()=>{})}
function pintarInicio(){
  const h=new Date().getHours(),pf=Nube.perfil()||{},adm=Nube.esAdmin(),vc=Nube.verComo();
  $("saludo").textContent=vc?"Datos de "+vc.nombre:(h<13?"Buenos días":h<21?"Buenas tardes":"Buenas noches")+", "+(pf.nombre||"Alin");
  $("tCon").hidden=$("tEst").hidden=$("tObr").hidden=$("tPros").hidden=!adm;if(adm)cargarPros();$("bEquipo").hidden=!adm||!Nube.configurado();
  const cl=(lee("almara-clientes-v1")||{}).clientes||[],pl=(lee("almara-planos-v1")||{}).proy||[],pr=(lee("almara-pres-v1")||{}).lista||[];
  if(cl.length)$("nCli").textContent=cl.length+" cliente"+(cl.length>1?"s":"");
  CLI_INI=cl;$("cajaBusca").hidden=!cl.length;if(!cl.length){$("resBusca").hidden=true;$("buscaIni").value=""}
  if(pl.length)$("nPla").textContent=pl.length+" plano"+(pl.length>1?"s":"");
  if(pr.length)$("nPre").textContent=pr.length+" presupuesto"+(pr.length>1?"s":"");
  try{const mat=lee("almara-material-v1")||{};const n=(mat.items||[]).length;if(n)$("nMat").textContent=n+" artículo"+(n>1?"s":"");}catch(e){}
  estadoNube();
}
$("fAcceso").onsubmit=async e=>{
  e.preventDefault();$("error").textContent="";$("bEntrar").disabled=true;
  try{
    if(Nube.configurado()){await Nube.entrar($("email").value.trim(),$("pass").value);localStorage.removeItem(LOCAL)}
    else{localStorage.setItem(LOCAL,"1")}
    mostrar();
  }catch(err){$("error").textContent=err.message||"No se ha podido entrar"}
  finally{$("bEntrar").disabled=false}
};
$("verPass").onclick=()=>{const p=$("pass");p.type=p.type==="password"?"text":"password";$("verPass").textContent=p.type==="password"?"Ver":"Ocultar"};
$("bSalir").onclick=()=>{Nube.salir();localStorage.removeItem(LOCAL);mostrar()};
$("buscaIni")&&($("buscaIni").oninput=buscarIni);
$("bEquipo")&&($("bEquipo").onclick=()=>$("vEquipo").classList.add("on"));
$("bAvisos")&&($("bAvisos").onclick=()=>$("vAvisos").classList.add("on"));
document.querySelectorAll("[data-cerrar]").forEach(b=>b.onclick=()=>b.closest(".velo").classList.remove("on"));
mostrar();
if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
