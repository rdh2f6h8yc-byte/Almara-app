"use strict";
const $=id=>document.getElementById(id);
const LOCAL="almara-local-ok";
const esc=s=>String(s??"").replace(/&/g,"&"+"amp;").replace(/</g,"&"+"lt;").replace(/>/g,"&"+"gt;").replace(/"/g,"&"+"quot;");
const hoy=()=>new Date().toISOString().slice(0,10);
const lee=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const volver=new URLSearchParams(location.search).get("volver");

function dentro(){
  return Nube.configurado() ? !!Nube.sesion() : localStorage.getItem(LOCAL)==="1";
}

function mostrar(){
  if(!dentro()){
    $("acceso").style.display="flex";
    $("inicio").style.display="none";
    if($("avisoConf"))$("avisoConf").hidden=Nube.configurado();
    return;
  }
  if(volver && volver.startsWith("/") && !volver.startsWith("//")){
    location.replace(volver);
    return;
  }
  $("acceso").style.display="none";
  $("inicio").style.display="block";
  try{ pintarInicio(); }catch(e){ console.error(e); }
  Nube.cargarPerfil().catch(()=>{}).then(()=>{
    try{ pintarInicio(); }catch(e){}
    return Nube.sincronizar();
  }).then(()=>{
    try{ pintarInicio(); estadoNube(); }catch(e){}
  }).catch(()=>{});
}

function estadoNube(){
  const e=Nube.estado();
  const el=$("nubeTxt");
  if(!el) return;
  el.innerHTML = Nube.configurado()
    ? "☁︎ " + esc(e.t||"Conectando…") + "<br><small>" + esc((Nube.sesion()||{user:{}}).user.email||"") + "</small>"
    : "Solo en este móvil";
}

function pintarInicio(){
  const h=new Date().getHours();
  const pf=Nube.perfil()||{};
  const adm=Nube.esAdmin();
  const vc=Nube.verComo();
  const saludo=$("saludo");
  if(saludo){
    saludo.textContent = vc
      ? ("Datos de " + vc.nombre)
      : ((h<13?"Buenos días":h<21?"Buenas tardes":"Buenas noches") + ", " + (pf.nombre||"Alin"));
  }
  ["tCon","tEst","tObr","tPros"].forEach(id=>{
    const el=$(id);
    if(el) el.hidden = !adm;
  });
  const be=$("bEquipo");
  if(be) be.hidden = !adm || !Nube.configurado();
  const cl=(lee("almara-clientes-v1")||{}).clientes||[];
  const nCli=$("nCli");
  if(nCli && cl.length) nCli.textContent = cl.length + " cliente" + (cl.length>1?"s":"");
  estadoNube();
}

$("verPass").onclick=function(){
  const p=$("pass");
  if(!p) return;
  p.type = p.type==="password" ? "text" : "password";
  this.textContent = p.type==="password" ? "Ver" : "Ocultar";
};

$("fAcceso").onsubmit=async function(e){
  e.preventDefault();
  e.stopPropagation();
  const err=$("error");
  const b=$("bEntrar");
  if(err) err.textContent="";
  if(!Nube.configurado()){
    localStorage.setItem(LOCAL,"1");
    mostrar();
    return false;
  }
  if(b){ b.disabled=true; b.textContent="Entrando…"; }
  try{
    await Nube.entrar($("email").value.trim(), $("pass").value);
    if($("pass"))$("pass").value="";
    mostrar();
  }catch(ex){
    const m=String(ex.message||ex);
    if(err){
      if(/invalid/i.test(m)) err.textContent="Correo o contraseña incorrectos";
      else if(/abort|fetch|network|Failed/i.test(m)) err.textContent="Sin conexión. Inténtalo de nuevo.";
      else err.textContent=m;
    }
  }
  if(b){ b.disabled=false; b.textContent="Entrar"; }
  return false;
};

$("bSalir").onclick=function(){
  Nube.salir();
  localStorage.removeItem(LOCAL);
  mostrar();
};

if($("bEquipo"))$("bEquipo").onclick=function(){ $("vEquipo").classList.add("on"); };
if($("bAvisos"))$("bAvisos").onclick=function(){ $("vAvisos").classList.add("on"); };
document.querySelectorAll("[data-cerrar]").forEach(function(btn){
  btn.onclick=function(){ btn.closest(".velo").classList.remove("on"); };
});

mostrar();
