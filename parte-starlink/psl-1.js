"use strict";
if(!Nube.requerir()) throw new Error("Hay que iniciar sesión");

const LS = "almara-partes-starlink-v1";
const EXTRAS_DEF = [
  {id:"cable45", nombre:"Cable hasta 45 m", precio:100},
  {id:"rep1", nombre:"1 repetidor wifi", precio:119},
  {id:"rep2", nombre:"2 repetidores wifi", precio:199},
  {id:"rep3", nombre:"3 repetidores wifi", precio:269},
  {id:"antenaAlta", nombre:"Antena a más de 3,5 m o en tejado", precio:199}
];

let db = {partes:[]}, vista = "lista", cur = null, fase = 1, firmaTarget = null;
const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
const esc = s => String(s??"").replace(/&/g,"&"+"amp;").replace(/</g,"&"+"lt;").replace(/>/g,"&"+"gt;").replace(/"/g,"&"+"quot;");
const hoy = () => new Date().toISOString().slice(0,10);
const ahora = () => {
  const d = new Date();
  return d.toISOString().slice(0,10) + "T" + String(d.getHours()).padStart(2,"0") + ":" + String(d.getMinutes()).padStart(2,"0");
};
const fES = f => { if(!f) return ""; const [a,m,d] = f.split("T")[0].split("-"); return d+"/"+m+"/"+a; };
const aviso = (t,ms) => { const a=$("aviso"); if(!t){a.style.display="none";return} a.textContent=t; a.style.display="block"; clearTimeout(aviso.t); aviso.t=setTimeout(()=>a.style.display="none",ms||2000); };

function cargar(){ try{ const s=localStorage.getItem(LS); if(s) db=JSON.parse(s); }catch(e){} if(!db.partes) db.partes=[]; }
function guardar(){ try{ localStorage.setItem(LS, JSON.stringify(db)); Nube.marcar("partesStarlink"); }catch(e){ aviso("No se ha podido guardar",3000); } }

const IDB = {p:null,
  abrir(){ return this.p||(this.p=new Promise((ok,ko)=>{ try{ const r=indexedDB.open("almara-partes-sl",1); r.onupgradeneeded=()=>r.result.createObjectStore("fotos"); r.onsuccess=()=>ok(r.result); r.onerror=()=>ko(r.error); }catch(e){ko(e)} })); },
  async op(m,fn){ const d=await this.abrir(); return new Promise((ok,ko)=>{ const t=d.transaction("fotos",m), r=fn(t.objectStore("fotos")); t.oncomplete=()=>ok(r&&r.result); t.onerror=()=>ko(t.error); }); },
  get(k){ return this.op("readonly",s=>s.get(k)); },
  set(k,v){ return this.op("readwrite",s=>s.put(v,k)); },
  del(k){ return this.op("readwrite",s=>s.delete(k)); }
};
const URLS = {};
async function urlFoto(id){ if(!id) return ""; if(URLS[id]) return URLS[id]; try{ let b=await IDB.get(id).catch(()=>null); if(!b){ b=await Nube.bajarFoto(id); if(b) await IDB.set(id,b).catch(()=>{}); } if(b) return URLS[id]=URL.createObjectURL(b); }catch(e){} return ""; }
async function comprimir(file){ const u=URL.createObjectURL(file), im=new Image(); await new Promise((ok,ko)=>{im.onload=ok;im.onerror=ko;im.src=u}); const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)), cv=document.createElement("canvas"); cv.width=Math.round(im.naturalWidth*k); cv.height=Math.round(im.naturalHeight*k); cv.getContext("2d").drawImage(im,0,0,cv.width,cv.height); URL.revokeObjectURL(u); return new Promise(ok=>cv.toBlob(ok,"image/jpeg",.82)); }

function dialogo(msg,valor,inp,canc){ return new Promise(ok=>{ const v=$("vDlg"), i=$("dIn"); $("dMsg").textContent=msg; i.style.display=inp?"block":"none"; i.value=valor||""; $("dNo").style.display=canc?"":"none"; v.classList.add("on"); if(inp) setTimeout(()=>i.focus(),60); const fin=r=>{v.classList.remove("on");ok(r)}; $("dOk").onclick=()=>fin(inp?i.value:true); $("dNo").onclick=()=>fin(inp?null:false); i.onkeydown=e=>{if(e.key==="Enter")fin(i.value)}; }); }
const confirmar = m => dialogo(m,"",false,true);

function nuevoParte(){
  const pf = Nube.perfil() || {};
  return {
    id: uid(), creado: new Date().toISOString(), actualizado: new Date().toISOString(), estado: "borrador", clienteId: null,
    tecnico: { nombre: pf.nombre || "", certificacion: "", fechaHora: ahora(), selfieId: null, lat: null, lng: null, precision: null },
    cliente: { orderId: "", cuentaStarlink: "", nombre: "", direccion: "", tel: "", email: "", fotosExterior: [] },
    sePuedeInstalar: null, motivoNo: "",
    evaluacion: { ubicacionOptima: "", testObstrucciones: null, fotoObstruccionesId: null, fotoZonaAntenaId: null, perforacion: null, perforacionDesc: "", fotoRouterLugarId: null, serviciosAdicionales: false, serviciosDesc: "", obstruccionesExplicadas: null, obstruccionesInevitables: null, firmaPre: null },
    instalacion: { soporte: null, fotoAntenaFinalId: null, fotoEntradaCableId: null, fotoRecorridoCableId: null, danosExistentes: false, danosFotoId: null, danosDesc: "", cableAseguradoCada: "", fotoRouterId: null, capturaAlineacionId: null, capturaSoftwareId: null, ssid: "", capturaVelocidadId: null },
    cierre: { checklist: { montaje:false, cable:false, router:false, limpia:false }, formacion: false, limpieza: false, danosAnotados: "", controlCalidad: false, comentariosCliente: "", extras: [], estadoInstalacion: null, fechaFin: "", firmaCliente: null, firmaTecnico: null }
  };
}

function progreso(p){
  let n=0, t=0; const add = (ok) => { t++; if(ok) n++; };
  add(p.tecnico.nombre); add(p.tecnico.selfieId); add(p.cliente.nombre); add(p.cliente.orderId); add(p.sePuedeInstalar!=null);
  add(p.evaluacion.fotoZonaAntenaId); add(p.evaluacion.firmaPre);
  add(p.instalacion.soporte); add(p.instalacion.fotoAntenaFinalId); add(p.instalacion.fotoRouterId);
  add(p.cierre.estadoInstalacion); add(p.cierre.firmaCliente); add(p.cierre.firmaTecnico);
  return t ? Math.round(n/t*100) : 0;
}

function irLista(){ vista="lista"; cur=null; pintar(); window.scrollTo(0,0); }
function irParte(p, f){ vista="parte"; cur=p; fase=f||1; pintar(); window.scrollTo(0,0); }

function pintar(){
  $("fab").style.display = vista==="lista" ? "" : "none";
  $("bAtras").textContent = vista==="lista" ? "⌂" : "‹";
  if(vista==="lista") pintarLista(); else pintarParte();
}

function pintarLista(){
  $("titulo").textContent = "Partes Starlink";
  const L = db.partes.slice().sort((a,b)=>(b.actualizado||"").localeCompare(a.actualizado||""));
  let h = "";
  if(!L.length){
    h = "<div class=\"vacio\">Todavía no hay partes Starlink.<br><br>Pulsa <b>＋ Nuevo parte</b> para empezar una instalación.</div>";
  } else {
    const grupos = {borrador:"Borradores", en_curso:"En curso", finalizado:"Finalizados"};
    for(const est of ["borrador","en_curso","finalizado"]){
      const g = L.filter(p=>p.estado===est);
      if(!g.length) continue;
      h += "<h3>"+grupos[est]+" · "+g.length+"</h3>";
      for(const p of g){
        const pct = progreso(p);
        const tag = est==="finalizado"?"v":est==="en_curso"?"a":"n";
        const label = est==="borrador"?"Borrador":est==="en_curso"?"En curso":"Finalizado";
        h += "<div class=\"card\" data-id=\""+p.id+"\" style=\"cursor:pointer\"><div class=\"top\"><div><b>"+esc(p.cliente.nombre||"Sin cliente")+"</b><small>"+esc(p.cliente.orderId||"")+" · "+fES(p.creado)+" · "+pct+"%</small></div><span class=\"tag "+tag+"\">"+label+"</span></div></div>";
      }
    }
  }
  $("main").innerHTML = h;
  $("main").querySelectorAll("[data-id]").forEach(el=>{
    el.onclick = ()=>{ const p=db.partes.find(x=>x.id===el.dataset.id); if(p) irParte(p); };
  });
}
